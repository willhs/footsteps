// Where a data year's head counts come from, and what to call it. One table, so a card cannot say "HYDE" about a year
// HYDE does not reach (docs/ops/grid-images.md "After 1900").
import { GHS_POP_FROM, TARGET_YEARS } from './constants';

/** The pre-HYDE model; HYDE 3.5; the rough HYDE 1900 → GHS-POP 1975 blend; GHS-POP itself. */
export type CountSource = 'model' | 'hyde' | 'blend' | 'ghs';

const HYDE_FIRST = TARGET_YEARS[0];
const HYDE_LAST = TARGET_YEARS[TARGET_YEARS.length - 1];

/** `year` is the data year whose image the counts are read from (or the slider year, with the same boundaries as the readout). */
export function countSourceAt(year: number): CountSource {
  if (year < HYDE_FIRST) return 'model';
  if (year <= HYDE_LAST) return 'hyde';
  return year < GHS_POP_FROM ? 'blend' : 'ghs';
}

type Wording = {
  /** "Head count: …" on a person's card. */
  headCount: string;
  /** The opening of the cell's counting note. */
  counts: string;
  /** Where the way of life is read from. */
  wayOfLife: string;
};

/** Land use stops with HYDE: later years are classed by its last map. */
const LAND_USE_AFTER_HYDE = `Way of life is read from HYDE cropland and grazing in ${HYDE_LAST}, its last year, not recorded for any one group.`;

export const COUNT_SOURCE: Record<Exclude<CountSource, 'model'>, Wording> = {
  hyde: {
    headCount: 'a HYDE estimate',
    counts: 'Counts are decoded HYDE estimates.',
    wayOfLife: 'Way of life is read from HYDE cropland and grazing in the cell, not recorded for any one group.',
  },
  blend: {
    headCount: 'a rough blend of HYDE (1900) and GHS-POP (1975)',
    counts: 'Counts are a rough blend of HYDE (1900) and GHS-POP (1975), scaled to UN totals.',
    wayOfLife: LAND_USE_AFTER_HYDE,
  },
  ghs: {
    headCount: 'a GHS-POP estimate',
    counts: 'Counts are decoded GHS-POP estimates.',
    wayOfLife: LAND_USE_AFTER_HYDE,
  },
};
