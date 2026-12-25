// First-load signals for scripts/first-load.mjs (docs/ops/first-load.md): User Timing marks, set once per page load.
// `first-globe`: the first deck.gl frame drawn with the Earth (era images, or the plain sea with terrain off).
// `first-people`: the first frame drawn with the year's people layers (firelight, grid or units).
export const FIRST_GLOBE = 'footsteps:first-globe';
export const FIRST_PEOPLE = 'footsteps:first-people';
/** `first-groups`: the first frame with the groups (bands, villages, camps) of the view on the map, close enough in to show them. */
export const FIRST_GROUPS = 'footsteps:first-groups';
export type FirstLoadMark = typeof FIRST_GLOBE | typeof FIRST_PEOPLE | typeof FIRST_GROUPS;

const done = new Set<FirstLoadMark>();

/** Work held for the first view starts after this long even if it was never drawn (a slow line, a view with nobody in it). */
export const FIRST_VIEW_WAIT_MS = 15_000;
/** The mark that says this page's first view is on screen: the people, or for a link that opens close in, the groups. */
let firstView: FirstLoadMark = FIRST_PEOPLE;
let viewDrawn: () => void = () => {};
const drawnView = new Promise<void>((resolve) => (viewDrawn = resolve));

/** Sets the mark the first time only; true when it was set now. */
export function markOnce(name: FirstLoadMark): boolean {
  if (done.has(name) || typeof performance === 'undefined' || typeof performance.mark !== 'function') return false;
  done.add(name);
  performance.mark(name);
  if (name === firstView) viewDrawn();
  return true;
}

/** A link that opens on the groups is not drawn until they are (app/page.tsx, before anything is asked for). */
export function opensOnFirstGroups() {
  firstView = FIRST_GROUPS;
}

/** Resolves once the first view is drawn: for what is not on screen yet, so it does not share the line with what is. */
export function afterFirstView(): Promise<void> {
  if (done.has(firstView)) return Promise.resolve();
  return Promise.race([drawnView, new Promise<void>((resolve) => setTimeout(resolve, FIRST_VIEW_WAIT_MS))]);
}

/** True once the mark is set. */
export const marked = (name: FirstLoadMark) => done.has(name);
