// How many far-out fires a year and a cell get. The map draws the fires far out (layers/FireLayer.ts) and the grid worker marks the
// groups they lead to (hooks/unitMorph.ts), so both ask here. No deck.gl: the worker reads it.
import { rng } from './rng';

/** Marks across the whole world at FULL_PEOPLE (about 1900). */
export const FIRE_BUDGET = 150_000;
/** World total at which the full budget is used. */
export const FULL_PEOPLE = 1.6e9;
/** The most fires one cell gets. */
export const MAX_FIRES_PER_CELL = 12;

/** Marks for a world of `total` people: square-root scaled, so a thinly peopled past
 * looks thin (1 M people: ~3,800 marks of ~260 people each) while every year keeps
 * enough marks to show where people were. One fire per person at most. */
export function fireBudget(total: number) {
  return Math.max(1, Math.round(Math.min(total, FIRE_BUDGET * Math.sqrt(Math.min(1, total / FULL_PEOPLE)))));
}

/** People one fire stands for in a world of `total` (far out, before the zoom thins them). */
export const peoplePerFire = (total: number) => Math.max(1, total / fireBudget(total));

/** One draw per cell, the same every year: whether the people over from whole marks get one more. The fires and the groups
 * (`groupsIn`, layers/settlementUnits.ts) round with the same draw. A fire stands for more people than a group holds, so wherever the
 * draw lights a fire it also places a group: a fire always has a group to zoom in on. With a draw each (before 2026-12-27) most ice
 * age fires stood in cells with nobody in them. */
export const cellDraw = (cellId: number) => rng(cellId * 3266489917 + 5)();

/** How many fires a cell of `people` gets when each stands for `perFire`. */
export function firesIn(cellId: number, people: number, perFire: number): number {
  const fires = people / perFire;
  const whole = Math.floor(fires);
  return Math.min(MAX_FIRES_PER_CELL, whole + (cellDraw(cellId) < fires - whole ? 1 : 0));
}
