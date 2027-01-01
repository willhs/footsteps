// The people grid for the page: what is kept, which worker is asked, and what waits for what. (Asking a worker: gridLane.ts.
// Which answer is still wanted on screen: the hook that asked, useYearGrid.ts, useUnitMorph.ts or usePresenceLayers.ts.)
//
// Two workers, because a whole year takes about a second to build and nothing interrupts it:
//   wholeYears  a year's snapshot (its cells, then its groups) and the whole map's groups for a pair of years
//   quick       a year's cells alone, and the groups in view. What is drawn first comes from here, so it never waits behind a
//               whole year (lib/guards/buildsBlockNobody.test.ts: the bug that came back most, docs/guides/common-mistakes.md)
import { recent } from '@/lib/loadOnce';
import type { GridData, YearGrid } from './gridData';
import { gridLane } from './gridLane';
import type { ViewMorph } from './gridWorker';
import type { MorphPoints } from './unitMorph';
import type { Region } from './unitRegion';

const wholeYears = gridLane();
const quick = gridLane();

// ---- what waits for what ----

/** Requests pass at once, or, while it is shut, when it opens and in the order they came. */
function gate() {
  let queue: (() => void)[] | null = null;
  return {
    shut: () => void (queue ??= []),
    open() {
      const held = queue;
      queue = null;
      held?.forEach((send) => send());
    },
    pass(send: () => void) {
      if (queue) queue.push(send);
      else send();
    },
  };
}

// The whole-year builds, and the whole world's settlement files behind them, wait while something smaller is on its way to the
// screen. What is waited for:
//   'firelight'  far out: the fires need a year's cells alone. Wanting groups ends the wait.
//   'view'       a link that opens on the groups: the view's own groups, built from the tiles under it. Wanting the
//                whole map's groups does not end it (the view asks for both), the view being built does.
const builds = gate();
let buildsWaitFor: 'firelight' | 'view' = 'firelight';
export function holdBuilds(until: Promise<void>, what: 'firelight' | 'view' = 'firelight') {
  builds.shut();
  buildsWaitFor = what;
  void until.then(builds.open);
}

// A link that opens on the groups has the people on screen come first. Their firelight needs a year's cells alone, about a sixth
// of what placing the groups needs (the older year, the settlement model's files, the site and water images), and on a slow line
// all of it shared the connection, so nobody showed until nearly everything was in (docs/research/0033).
const groups = gate();
/** Ask either worker for nothing that places groups until `people` settles. A year's cells alone are asked for at once. */
export function holdGroups(people: Promise<unknown>) {
  groups.shut();
  void people.then(groups.open, groups.open);
}

const afterHeldBuilds = (send: () => void) => builds.pass(() => groups.pass(send));

// ---- a year ----

/** The last years asked for, whole. Only years that are in count, so a fast sweep past more than these still asks once for each. */
const YEARS_KEPT = 5;
const kept = new Map<number, YearGrid>();
/** A year asked for whole and not in yet. `cells` comes first; `inHand` is it, once it has. */
type OnItsWay = { full: Promise<YearGrid>; cells: Promise<GridData>; inHand?: GridData };
const onItsWay = new Map<number, OnItsWay>();

function request(year: number): OnItsWay {
  const same = onItsWay.get(year);
  if (same) return same;
  wholeYears.start(); // its script downloads while a hold is still on
  let decoded!: (cells: GridData) => void;
  const early = new Promise<GridData>((resolve) => (decoded = resolve));
  const full = wholeYears.ask('snapshot', { year }, { via: afterHeldBuilds, onCells: decoded });
  full.then(
    (snapshot) => {
      onItsWay.delete(year);
      kept.set(year, snapshot);
      if (kept.size > YEARS_KEPT) kept.delete(kept.keys().next().value!);
    },
    () => onItsWay.delete(year), // asked again next time
  );
  const cells = Promise.race([early, full.then((snapshot) => snapshot.data)]);
  cells.catch(() => {}); // whoever asked hears it
  const asked: OnItsWay = { full, cells };
  void early.then((inHand) => (asked.inHand = inHand));
  onItsWay.set(year, asked);
  return asked;
}

/** The year whole: its cells, its groups' count, its cities and Grid mode's dots. */
export function loadGrid(year: number): Promise<YearGrid> {
  const held = kept.get(year);
  if (!held) return request(year).full;
  kept.delete(year); // most recently asked for goes last
  kept.set(year, held);
  return Promise.resolve(held);
}

const cellsInHand = (year: number) => kept.get(year)?.data ?? onItsWay.get(year)?.inHand;
const askCells = (year: number) => quick.ask('grid', { id: `grid-${year}`, year, gridOnly: true });

/** The year's cells (people and way of life) without waiting for its groups, for a year whose groups are wanted too. Asked of both
 * workers: the whole-year worker reads them on the way, but may be in the middle of another year. */
export function loadGridData(year: number): Promise<GridData> {
  const ready = cellsInHand(year);
  if (ready) return Promise.resolve(ready);
  const asked = request(year);
  const alone = askCells(year);
  alone.then((cells) => void (asked.inHand ??= cells), builds.open); // failed: the whole-year worker's copy still comes, or its failure
  return Promise.race([asked.cells, alone.catch(() => asked.cells)]);
}

/** The year's cells for a caller that never needs its groups (the firelight's warm-up). Not kept here: the caller keeps what it makes. */
export function loadGridOnly(year: number): Promise<GridData> {
  const ready = cellsInHand(year);
  return ready ? Promise.resolve(ready) : askCells(year);
}

// ---- a pair of years, over a region ----

/** Pairs kept: the one on screen, the one just left (a scrub back) and the next one ahead, with one spare. Each is one region's
 * groups, a few MB at most. */
const PAIRS_KEPT = 4;
/** What has been asked for of a pair: the groups in view, the whole map's, and whether those are in. A failure is not kept. */
const pairs = recent<string, { view?: Promise<ViewMorph>; whole?: Promise<MorphPoints>; wholeIn?: true }>(PAIRS_KEPT);
const pairKey = (fromYear: number, toYear: number, region: Region) =>
  `${fromYear}:${toYear}:${region.west},${region.south},${region.east},${region.north}`;

/** The pair's groups over `region`, from both years whole. */
export function loadUnitMorph(fromYear: number, toYear: number, region: Region): Promise<MorphPoints> {
  const key = pairKey(fromYear, toYear, region);
  const pair = pairs.get(key, () => ({}));
  if (pair.whole) return pair.whole;
  if (buildsWaitFor === 'firelight') builds.open(); // someone wants groups
  const whole = loadGrid(toYear).then(() => wholeYears.ask('morph', { id: `morph-${key}`, fromYear, toYear, region }));
  pair.whole = whole;
  whole.then(
    () => void (pair.wholeIn = true),
    () => void (pair.whole = undefined),
  );
  return whole;
}

/** Start building a pair's morph before the time reaches it, so crossing a data year does not wait (scrubbing froze and then
 * jumped there: on 2026-12-06 a five-second scrub at zoom 6 on prod waited on the next pair for about 60 % of it). */
export function prefetchUnitMorph(fromYear: number, toYear: number, region: Region): void {
  loadUnitMorph(fromYear, toYear, region).catch((error) => console.warn('[grid] morph prefetch failed', fromYear, toYear, error));
}

/** The groups round `region` alone, without waiting for either year whole: drawn until `loadUnitMorph`'s are in. Null when there is
 * nothing to get ahead of: those are in, or the region is the whole world. */
export function loadViewMorph(fromYear: number, toYear: number, region: Region): Promise<ViewMorph> | null {
  const key = pairKey(fromYear, toYear, region);
  const pair = region.east - region.west < 360 ? pairs.get(key, () => ({})) : null;
  if (!pair || pair.wholeIn) {
    builds.open(); // no view to wait for
    return null;
  }
  if (pair.view) return pair.view;
  const view = quick.ask('view', { id: `view-${key}`, fromYear, toYear, region, view: true }, { via: groups.pass });
  pair.view = view;
  view.then(builds.open, () => {
    pair.view = undefined;
    builds.open();
  });
  return view;
}

/** Start the next pair's view morph before the scrub reaches it: a pair's view is the first thing drawn for it. */
export function prefetchViewMorph(fromYear: number, toYear: number, region: Region): void {
  loadViewMorph(fromYear, toYear, region)?.catch((error) =>
    console.warn('[grid] view prefetch failed', fromYear, toYear, error),
  );
}
