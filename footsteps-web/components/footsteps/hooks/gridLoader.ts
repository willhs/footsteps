import { type GridData, type YearGrid } from './gridData';
import { type GridReply, type ViewMorph } from './gridWorker';
import { createGridWorker } from './gridWorkerClient';
import type { MorphPoints } from './unitMorph';
import type { Region } from './unitRegion';
import type { Season } from '@/lib/seasons';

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

/** The year's decoded grid (people per cell, way of life), without waiting for its units. */
export function loadGridData(year: number): Promise<GridData> {
  const ready = cache.get(year)?.data ?? early.get(year);
  if (ready) return Promise.resolve(ready);
  const full = loadGrid(year); // starts (or joins) the year's request
  return new Promise((resolve, reject) => {
    dataWaiters.set(year, [...(dataWaiters.get(year) ?? []), resolve]);
    full.then((snapshot) => settleData(year, snapshot.data), reject);
  });
}

// Grid-only requests (the background warm-up): one per year at a time, nothing cached here (the caller keeps what it makes).
const gridOnly = new Map<number, Promise<GridData>>();
const grids = new Map<string, { resolve: (data: GridData) => void; reject: (error: Error) => void }>();
let gridId = 0;

/** The year's decoded grid for a caller that never needs its units (the firelight's warm-up). Takes the grid from a full
 * request already held or under way; otherwise the worker reads the cells alone and builds nothing. */
export function loadGridOnly(year: number): Promise<GridData> {
  const ready = cache.get(year)?.data ?? early.get(year);
  if (ready) return Promise.resolve(ready);
  if (pending.has(year)) return loadGridData(year);
  const asked = gridOnly.get(year);
  if (asked) return asked;
  const id = `grid-${++gridId}`;
  const promise = new Promise<GridData>((resolve, reject) => {
    grids.set(id, { resolve, reject });
    startWorker().postMessage({ id, year, gridOnly: true });
  }).finally(() => gridOnly.delete(year));
  gridOnly.set(year, promise);
  return promise;
}

/** Unit morphs kept (pair, region, season): the pair on screen, the one just left (a scrub back) and the next one ahead
 * (prefetchUnitMorph), with one spare. Each is one region's groups, a few MB at most. */
const MORPH_CACHE_PAIRS = 4;
const morphCache = new Map<string, Promise<MorphPoints>>();
const morphKey = (fromYear: number, toYear: number, region: Region, season: Season) =>
  `${fromYear}:${toYear}:${region.west},${region.south},${region.east},${region.north}:${season}`;

export function loadUnitMorph(
  fromYear: number,
  toYear: number,
  region: Region,
  season: Season = 'off',
): Promise<MorphPoints> {
  const key = morphKey(fromYear, toYear, region, season);
  const held = morphCache.get(key);
  if (held) {
    morphCache.delete(key);
    morphCache.set(key, held);
    return held;
  }
  const made = buildUnitMorph(fromYear, toYear, region, season);
  morphCache.set(key, made);
  made.catch(() => morphCache.delete(key));
  while (morphCache.size > MORPH_CACHE_PAIRS) morphCache.delete(morphCache.keys().next().value!);
  return made;
}

/** Start building a pair's morph before the time reaches it, so crossing a data year does not wait (scrubbing froze and then
 * jumped there: on 2026-12-06 a five-second scrub at zoom 6 on prod waited on the next pair for about 60 % of it). */
export function prefetchUnitMorph(fromYear: number, toYear: number, region: Region, season: Season = 'off'): void {
  loadUnitMorph(fromYear, toYear, region, season).catch((error) => console.warn('[grid] morph prefetch failed', fromYear, toYear, error));
}

async function buildUnitMorph(
  fromYear: number,
  toYear: number,
  region: Region,
  season: Season,
): Promise<MorphPoints> {
  // Establish the worker and its endpoint data through the ordinary loader.
  await loadGrid(toYear);
  const id = `morph-${++morphId}`;
  return new Promise((resolve, reject) => {
    morphs.set(id, { resolve, reject });
    worker!.postMessage({ id, fromYear, toYear, region, season });
  });
}

/** The groups round `region` alone, without waiting for either year's whole map (seconds of building): drawn until the
 * ordinary morph is in. Null when there is nothing to get ahead of: both years are held, or the region is the whole world. */
export function loadViewMorph(
  fromYear: number,
  toYear: number,
  region: Region,
  season: Season = 'off',
): Promise<ViewMorph> | null {
  if (region.east - region.west >= 360 || (cache.has(fromYear) && cache.has(toYear))) return null;
  const id = `view-${++morphId}`;
  return new Promise((resolve, reject) => {
    const grid = startWorker();
    views.set(id, { resolve, reject });
    grid.postMessage({ id, fromYear, toYear, region, season, view: true });
  });
}

function startWorker(): Worker {
  if (!worker) {
    worker = createGridWorker();
    worker.onmessage = ({ data }: MessageEvent<GridReply>) => {
      if ('id' in data) {
        const grid = grids.get(data.id);
        if (grid) {
          grids.delete(data.id);
          if ('error' in data) grid.reject(new Error(data.error));
          else if ('grid' in data) grid.resolve(data.grid);
          return;
        }
        const morph = morphs.get(data.id);
        const view = views.get(data.id);
        morphs.delete(data.id);
        views.delete(data.id);
        if ('error' in data) (morph ?? view)?.reject(new Error(data.error));
        else if ('view' in data) view?.resolve(data.view);
        else if ('grid' in data) return;
        else morph?.resolve(data.morph);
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
      for (const request of [...morphs.values(), ...views.values(), ...grids.values()]) request.reject(error);
      morphs.clear();
      views.clear();
      grids.clear();
      worker?.terminate();
      worker = null;
    };
  }
  return worker;
}

export function loadGrid(year: number): Promise<YearGrid> {
  const inFlight = pending.get(year);
  if (inFlight) return inFlight.promise;
  const grid = startWorker();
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
  grid.postMessage({ year });
  return promise;
}
