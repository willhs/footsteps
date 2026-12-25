import { type GridData, type YearGrid } from './gridData';
import { type GridReply, type ViewMorph } from './gridWorker';
import { createGridWorker } from './gridWorkerClient';
import type { MorphPoints } from './unitMorph';
import type { Region } from './unitRegion';

// Only settled snapshots count against the LRU. In-flight requests are always
// deduplicated, including during a fast sweep beyond the five cached years.
const cache = new Map<number, YearGrid>();
const pending = new Map<
  number,
  {
    promise: Promise<YearGrid>;
    resolve: (snapshot: YearGrid) => void;
    reject: (error: Error) => void;
  }
>();
const CACHE_YEARS = 5;
let worker: Worker | null = null;
const morphs = new Map<
  string,
  { resolve: (data: MorphPoints) => void; reject: (error: Error) => void }
>();
const views = new Map<
  string,
  { resolve: (view: ViewMorph) => void; reject: (error: Error) => void }
>();
let morphId = 0;
// A year's decoded grid arrives before its units (the settlement model, which waits on the site and water images):
// the far-out firelight needs only the grid, so it draws as soon as it is in. Held until the year's full snapshot lands.
const early = new Map<number, GridData>();
const dataWaiters = new Map<number, ((data: GridData) => void)[]>();
function settleData(year: number, data: GridData) {
  const waiters = dataWaiters.get(year);
  dataWaiters.delete(year);
  waiters?.forEach((resolve) => resolve(data));
}

// The whole-year builds, and the whole world's settlement files behind them, wait while something smaller is on its way to
// the screen: years asked for meanwhile queue here. Null: not held. What is waited for:
//   'firelight'  far out: the fires need a year's grid alone (the view worker reads it). Wanting groups ends the wait.
//   'view'       a link that opens on the groups: the view's own groups, built from the tiles under it. Wanting the
//                whole map's groups does not end it (the view asks for both), the view being built does.
let held: { years: number[]; for: 'firelight' | 'view' } | null = null;
export function holdBuilds(until: Promise<void>, what: 'firelight' | 'view' = 'firelight') {
  held = { years: held?.years ?? [], for: what };
  void until.then(releaseBuilds);
}
/** Start the held builds now. */
function releaseBuilds() {
  const years = held?.years;
  held = null;
  years?.forEach((year) => post(startWorker, { year }));
}

// A link that opens on the groups has the people on screen come first. Their firelight needs a year's grid alone, about a sixth
// of what placing the groups needs (the older year, the settlement model's files, the site and water images), and on a slow line
// all of it shared the connection, so nobody showed until nearly everything was in (docs/research/0033).
let heldRequests: (() => void)[] | null = null;
/** Ask either worker for nothing that places groups until `people` settles. Grid-only reads go at once. */
export function holdGroups(people: Promise<unknown>) {
  heldRequests ??= [];
  const open = () => {
    const held = heldRequests;
    heldRequests = null;
    held?.forEach((send) => send());
  };
  void people.then(open, open);
}
/** A request that places groups: now, or once the people are in. */
function post(start: () => Worker, request: object) {
  const send = () => start().postMessage(request);
  if (heldRequests) heldRequests.push(send);
  else send();
}

/** The year's decoded grid (people per cell, way of life), without waiting for its units. Asked of both workers: the build
 * worker reads it on the way to the year's units, but may be in the middle of another year's (about a second, uninterruptible),
 * so the view worker's copy usually comes first while scrubbing. */
export function loadGridData(year: number): Promise<GridData> {
  const ready = cache.get(year)?.data ?? early.get(year);
  if (ready) return Promise.resolve(ready);
  const full = loadGrid(year); // starts (or joins) the year's request
  return new Promise((resolve, reject) => {
    dataWaiters.set(year, [...(dataWaiters.get(year) ?? []), resolve]);
    full.then((snapshot) => settleData(year, snapshot.data), reject);
    readGridAlone(year).then(
      (data) => {
        if (pending.has(year) && !early.has(year)) early.set(year, data);
        settleData(year, data);
      },
      releaseBuilds, // the build worker's answer still comes, or fails the request
    );
  });
}

// Grid-only requests, answered by the view worker: one per year at a time, nothing cached here (the caller keeps what it makes).
const gridOnly = new Map<number, Promise<GridData>>();
const grids = new Map<string, { resolve: (data: GridData) => void; reject: (error: Error) => void }>();
let gridId = 0;
function readGridAlone(year: number): Promise<GridData> {
  const asked = gridOnly.get(year);
  if (asked) return asked;
  const id = `grid-${++gridId}`;
  const promise = new Promise<GridData>((resolve, reject) => {
    grids.set(id, { resolve, reject });
    startViewWorker().postMessage({ id, year, gridOnly: true });
  }).finally(() => gridOnly.delete(year));
  gridOnly.set(year, promise);
  return promise;
}

/** The year's decoded grid for a caller that never needs its units (the firelight's warm-up). From the view worker, which
 * builds no whole years, so the warm-up never waits behind one (it did: up to 1.4 s a year while scrubbing on 2026-12-09). */
export function loadGridOnly(year: number): Promise<GridData> {
  const ready = cache.get(year)?.data ?? early.get(year);
  if (ready) return Promise.resolve(ready);
  return readGridAlone(year);
}

/** Unit morphs kept (pair, region): the pair on screen, the one just left (a scrub back) and the next one ahead
 * (prefetchUnitMorph), with one spare. Each is one region's groups, a few MB at most. */
const MORPH_CACHE_PAIRS = 4;
const morphCache = new Map<string, Promise<MorphPoints>>();
const morphKey = (fromYear: number, toYear: number, region: Region) =>
  `${fromYear}:${toYear}:${region.west},${region.south},${region.east},${region.north}`;

export function loadUnitMorph(
  fromYear: number,
  toYear: number,
  region: Region,
): Promise<MorphPoints> {
  const key = morphKey(fromYear, toYear, region);
  const held = morphCache.get(key);
  if (held) {
    morphCache.delete(key);
    morphCache.set(key, held);
    return held;
  }
  const made = buildUnitMorph(fromYear, toYear, region);
  morphCache.set(key, made);
  made.then(
    () => {
      if (morphCache.get(key) === made) morphsLanded.add(key);
    },
    () => morphCache.delete(key),
  );
  while (morphCache.size > MORPH_CACHE_PAIRS) {
    const oldest = morphCache.keys().next().value!;
    morphCache.delete(oldest);
    morphsLanded.delete(oldest);
  }
  return made;
}

/** Start building a pair's morph before the time reaches it, so crossing a data year does not wait (scrubbing froze and then
 * jumped there: on 2026-12-06 a five-second scrub at zoom 6 on prod waited on the next pair for about 60 % of it). */
export function prefetchUnitMorph(fromYear: number, toYear: number, region: Region): void {
  loadUnitMorph(fromYear, toYear, region).catch((error) => console.warn('[grid] morph prefetch failed', fromYear, toYear, error));
}

async function buildUnitMorph(
  fromYear: number,
  toYear: number,
  region: Region,
): Promise<MorphPoints> {
  if (held?.for === 'firelight') releaseBuilds(); // someone wants groups
  // Establish the worker and its endpoint data through the ordinary loader.
  await loadGrid(toYear);
  const id = `morph-${++morphId}`;
  return new Promise((resolve, reject) => {
    morphs.set(id, { resolve, reject });
    worker!.postMessage({ id, fromYear, toYear, region });
  });
}

/** View morphs kept, as the whole-map morphs above: the pair on screen, the one just left and the next one ahead. */
const VIEW_CACHE_PAIRS = 4;
const viewCache = new Map<string, Promise<ViewMorph>>();
/** Pairs whose whole-map morph has landed: nothing for a view morph to get ahead of. */
const morphsLanded = new Set<string>();

/** The groups round `region` alone, without waiting for either year's whole map (about a second a year to build): drawn until
 * the ordinary morph is in. Built in a worker of their own, so a whole year being built never holds them up. Null when there is
 * nothing to get ahead of: the pair's whole-map morph is in, or the region is the whole world. */
export function loadViewMorph(
  fromYear: number,
  toYear: number,
  region: Region,
): Promise<ViewMorph> | null {
  const key = morphKey(fromYear, toYear, region);
  if (region.east - region.west >= 360 || morphsLanded.has(key)) {
    releaseBuilds(); // no view to wait for
    return null;
  }
  const cached = viewCache.get(key);
  if (cached) {
    viewCache.delete(key);
    viewCache.set(key, cached);
    return cached;
  }
  const id = `view-${++morphId}`;
  const made = new Promise<ViewMorph>((resolve, reject) => {
    views.set(id, { resolve, reject });
    post(startViewWorker, { id, fromYear, toYear, region, view: true });
  });
  viewCache.set(key, made);
  made.then(releaseBuilds, () => {
    viewCache.delete(key);
    releaseBuilds();
  });
  while (viewCache.size > VIEW_CACHE_PAIRS) viewCache.delete(viewCache.keys().next().value!);
  return made;
}

/** Start the next pair's view morph before the scrub reaches it: a pair's view is the first thing drawn for it. */
export function prefetchViewMorph(fromYear: number, toYear: number, region: Region): void {
  loadViewMorph(fromYear, toYear, region)?.catch((error) =>
    console.warn('[grid] view prefetch failed', fromYear, toYear, error),
  );
}

// The view morphs' own worker: it only reads years and builds the cells in view, never a whole map.
let viewWorker: Worker | null = null;
function startViewWorker(): Worker {
  if (!viewWorker) {
    viewWorker = createGridWorker();
    viewWorker.onmessage = ({ data }: MessageEvent<GridReply>) => {
      if (!('id' in data)) return;
      const view = views.get(data.id);
      const grid = grids.get(data.id);
      views.delete(data.id);
      grids.delete(data.id);
      if ('error' in data) (view ?? grid)?.reject(new Error(data.error));
      else if ('view' in data) view?.resolve(data.view);
      else if ('grid' in data) grid?.resolve(data.grid);
    };
    viewWorker.onerror = (event) => {
      const error = new Error(event.message);
      for (const request of [...views.values(), ...grids.values()]) request.reject(error);
      views.clear();
      grids.clear();
      viewCache.clear();
      viewWorker?.terminate();
      viewWorker = null;
    };
  }
  return viewWorker;
}

function startWorker(): Worker {
  if (!worker) {
    worker = createGridWorker();
    worker.onmessage = ({ data }: MessageEvent<GridReply>) => {
      if ('id' in data) {
        const morph = morphs.get(data.id);
        morphs.delete(data.id);
        if ('error' in data) morph?.reject(new Error(data.error));
        else if ('morph' in data) morph?.resolve(data.morph);
        return;
      }
      if ('data' in data) {
        if (!pending.has(data.year)) return;
        early.set(data.year, data.data);
        settleData(data.year, data.data);
        return;
      }
      early.delete(data.year);
      const request = pending.get(data.year);
      if (!request) return;
      pending.delete(data.year);
      if ('error' in data) {
        dataWaiters.delete(data.year);
        request.reject(new Error(data.error));
        return;
      }
      settleData(data.year, data.snapshot.data);
      cache.set(data.year, data.snapshot);
      if (cache.size > CACHE_YEARS) cache.delete(cache.keys().next().value!);
      request.resolve(data.snapshot);
    };
    worker.onerror = (event) => {
      const error = new Error(event.message);
      for (const request of pending.values()) request.reject(error);
      pending.clear();
      early.clear();
      dataWaiters.clear();
      for (const request of morphs.values()) request.reject(error);
      morphs.clear();
      worker?.terminate();
      worker = null;
    };
  }
  return worker;
}

export function loadGrid(year: number): Promise<YearGrid> {
  const inFlight = pending.get(year);
  if (inFlight) return inFlight.promise;
  startWorker(); // its script downloads while a hold is still on
  const cached = cache.get(year);
  if (cached) {
    cache.delete(year);
    cache.set(year, cached);
    return Promise.resolve(cached);
  }
  let resolve!: (snapshot: YearGrid) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<YearGrid>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  pending.set(year, { promise, resolve, reject });
  if (held) held.years.push(year);
  else post(startWorker, { year });
  return promise;
}
