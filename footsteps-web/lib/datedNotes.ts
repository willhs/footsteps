// What "How we know this" says about the year on screen: ice sheets, past lakes, and people moved by climate. The one owner of when each
// is said. The rule: a note speaks of what is drawn and in view, never of a flag alone. It was broken four times when the map asked each
// condition itself (off screen, 94287995 and fd11f8cd; from a grid not loaded, 868b36ec; when nothing changed, 72546d44).
import { spreadNote } from './adjustedSpread';
import { iceNote } from './iceSheets';
import { pastWaterNote, type Unresolved } from './pastWater';

export type DatedNote = { id: 'spread' | 'pastwater' | 'ice'; label: string; title: string };

export function datedNotes({ year, on, mode, grid, unresolved, inView }: {
  /** The data year on screen. */
  year: number;
  /** The looks switched on: what is off is not drawn, so not spoken of. */
  on: { spread: boolean; pastwater: boolean; ice: boolean };
  mode: 'grid' | 'units';
  /** The people on screen, null while they load. `adjusted`: they came from the climate-adjusted image. */
  grid: { adjusted?: boolean } | null;
  /** Groups that found no dry ground, once the settlement model has run. */
  unresolved: Unresolved | undefined;
  /** What shows on screen (hooks/useScenariosInView.ts). */
  inView: { water: number[]; ice: boolean };
}): DatedNote[] {
  const notes = {
    spread: on.spread ? spreadNote(year, grid ? grid.adjusted === true : undefined) : null,
    pastwater: on.pastwater ? pastWaterNote(year, mode, unresolved, inView.water) : null,
    ice: on.ice && inView.ice ? iceNote(year, mode, unresolved) : null,
  };
  return (['spread', 'pastwater', 'ice'] as const).flatMap((id) => (notes[id] ? [{ id, ...notes[id] }] : []));
}
