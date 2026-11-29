// A new visitor's hints: one quiet line each for the three things to try (scrub time, zoom in, click a person). Each goes
// once that thing has been done, and stays gone in this browser. Not a tour: nothing blocks, steps or points
// (docs/philosophy/vision.md "Not a textbook"; docs/ops/first-visit.md).

export type HintId = 'time' | 'zoom' | 'person';

export type Hint = { id: HintId; mouse: string; touch: string };

export const HINTS: readonly Hint[] = [
  { id: 'time', mouse: 'Drag the timeline to travel in time', touch: 'Slide the timeline to travel in time' },
  { id: 'zoom', mouse: 'Scroll to zoom in', touch: 'Pinch to zoom in' },
  { id: 'person', mouse: 'Click someone to meet them', touch: 'Tap someone to meet them' },
];

/** Where the used hints are remembered (localStorage). */
export const HINTS_KEY = 'footsteps.hints.v1';

/** Zoom levels in from the opening view that count as having zoomed in (more than a stray scroll). */
export const ZOOMED_IN_BY = 0.5;

/** What the visitor has the map doing, against how it opened. */
export type Doing = { time: number; openingTime: number; zoom: number; openingZoom: number; personOpen: boolean };

/** The things being done now. */
export function doneNow({ time, openingTime, zoom, openingZoom, personOpen }: Doing): HintId[] {
  const done: HintId[] = [];
  if (time !== openingTime) done.push('time');
  if (zoom >= openingZoom + ZOOMED_IN_BY) done.push('zoom');
  if (personOpen) done.push('person');
  return done;
}

/** The hints still worth showing. "Click someone" waits until there is someone on screen to click. */
export function hintsToShow(used: ReadonlySet<HintId>, someoneOnScreen: boolean): Hint[] {
  return HINTS.filter((h) => !used.has(h.id) && (h.id !== 'person' || someoneOnScreen));
}

/** The hints already used here. Nothing readable (private window, old shape) reads as none. */
export function readUsed(storage: Pick<Storage, 'getItem'>): Set<HintId> {
  try {
    const kept: unknown = JSON.parse(storage.getItem(HINTS_KEY) ?? '[]');
    return new Set(HINTS.map((h) => h.id).filter((id) => Array.isArray(kept) && kept.includes(id)));
  } catch {
    return new Set();
  }
}

export function writeUsed(storage: Pick<Storage, 'setItem'>, used: ReadonlySet<HintId>): void {
  try {
    storage.setItem(HINTS_KEY, JSON.stringify([...used]));
  } catch {} // storage full or blocked: the hints come back next visit
}
