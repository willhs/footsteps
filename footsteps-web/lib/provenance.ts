// Where a year's people come from, and what kind of claim that is: measured, modelled or imagined
// (docs/philosophy/vision.md "Measured, modelled, imagined"). `yearSource` is the one place that compares a year with the
// data's edges; every badge, label and note about a year's people reads from it (or from `provenance`), never from a year
// test of its own, so no screen can call a year HYDE's that HYDE does not reach (docs/ops/grid-images.md "After 1900").
//
// Imports constants only: lib/time.ts and lib/adjustedSpread.ts import this file.
import { GHS_POP_FROM, HYDE_YEARS } from './constants';

/** The three kinds of claim on screen. People are measured or modelled; imagined is for what is drawn to look plausible
 * (a person's day, a portrait, where a group sits). */
export type Tier = 'measured' | 'modelled' | 'imagined';
export const TIERS: readonly Tier[] = ['measured', 'modelled', 'imagined'];
/** A tier as a heading (the About page's table). */
export const TIER_LABEL = { measured: 'Measured', modelled: 'Modelled', imagined: 'Imagined' } as const satisfies Record<Tier, string>;

/**
 * Whose head counts a year shows:
 * - `model`: Footsteps' pre-HYDE forager model (footstep-generator/prehistory_population.py), 100,000–11,000 BCE. Its images
 *   from 14,000 BCE are blended toward HYDE's (docs/ops/prehistory-population.md); they are still the model's and say so.
 * - `hyde`: HYDE 3.5, 10,000 BCE–1900 CE.
 * - `adjusted`: HYDE's people moved by past climate (lib/adjustedSpread.ts), 10,000–4,000 BCE, when that image is drawn.
 * - `blend`: the rough per-cell blend of HYDE 1900 and GHS-POP 1975, 1950–1970 (and slider years between 1900 and 1980).
 * - `ghs`: GHS-POP (JRC), 1980–2025.
 */
export type Source = 'model' | 'hyde' | 'adjusted' | 'blend' | 'ghs';

/** HYDE's first year: before it the people are the model's. */
export const HYDE_MIN = HYDE_YEARS[0];
/** HYDE's last year: after it the counts are the modern blend, then GHS-POP. */
export const HYDE_LAST = HYDE_YEARS[HYDE_YEARS.length - 1];
/** Years with an adjusted-spread image: footstep-generator/hyde_climate_spread.py's default YEARS. Every other year reads HYDE's image. */
export const ADJUSTED_SPREAD_YEARS: readonly number[] = [-10000, -9000, -8000, -7000, -6000, -5000, -4000];
/** What every screen showing the adjusted spread says in place of "measured". */
export const ADJUSTED_SPREAD_LABEL = 'Adjusted spread (modelled on HYDE)';

export type SourceOptions = {
  /** The adjusted-spread flag is on (`?spread=0` turns it off): a year with an adjusted image reads it. For what to load. */
  spread?: boolean;
  /** The grid on screen came from the adjusted image (GridData.adjusted). For what to say: the words follow what is drawn, even a
   * grid still on screen from the year before, so this wins over the year. */
  adjusted?: boolean;
};

/** Whose people a year shows. `year` is a data year, or a slider year (with the same edges as the readout). */
export function yearSource(year: number, { spread = false, adjusted = false }: SourceOptions = {}): Source {
  if (adjusted) return 'adjusted';
  if (year < HYDE_MIN) return 'model';
  if (spread && ADJUSTED_SPREAD_YEARS.includes(year)) return 'adjusted';
  if (year <= HYDE_LAST) return 'hyde';
  return year < GHS_POP_FROM ? 'blend' : 'ghs';
}

/** The tier of each source's head counts. The rough modern blend is still read from published datasets, so it is measured. */
export const SOURCE_TIER: Record<Source, Exclude<Tier, 'imagined'>> = {
  model: 'modelled',
  hyde: 'measured',
  adjusted: 'modelled',
  blend: 'measured',
  ghs: 'measured',
};

/** The tier of a year's people: `yearSource`'s, as a kind of claim. */
export const tierAt = (year: number, options?: SourceOptions) => SOURCE_TIER[yearSource(year, options)];

/** The pre-HYDE model has no land use; every later year has HYDE's (after 1900, its last map). */
export const hasLandUse = (year: number) => yearSource(year) !== 'model';

export type Provenance = {
  tier: Exclude<Tier, 'imagined'>;
  source: Source;
  /** The source in a few words (the estimate panel's citation, the counter's badge for the adjusted spread). */
  label: string;
  /** How far to trust one cell's count, in a sentence or two (the grounding panel). */
  note: string;
  /** "Head count: …" on a person's card. */
  headCount: string;
  /** The opening of the cell's counting note. */
  counts: string;
  /** Where the way of life is read from. */
  wayOfLife: string;
};

/** Land use stops with HYDE: later years are classed by its last map. */
const LAND_USE_AFTER_HYDE = `Way of life is read from HYDE cropland and grazing in ${HYDE_LAST}, its last year, not recorded for any one group.`;
const HYDE_LAND_USE = 'Way of life is read from HYDE cropland and grazing in the cell, not recorded for any one group.';

/** HYDE's own trust in a cell grows with its sources. */
function hydeNote(year: number): string {
  if (year < 1) return 'Before 1 CE, HYDE population values are modelled from sparse evidence; local counts are especially uncertain.';
  if (year < 1800) return 'Historical HYDE population estimates are modelled; local counts are uncertain, not a census of this cell.';
  return 'HYDE estimates use more recent demographic evidence, but local counts remain modelled estimates.';
}

type Words = Omit<Provenance, 'tier' | 'source' | 'note'> & { note: string | ((year: number) => string) };

const WORDS: Record<Source, Words> = {
  model: {
    label: 'Footsteps’ forager model',
    note:
      'Modelled, not measured: this count is a model output (plant productivity, climate and when people arrived, scaled to a published world total). No one has seen people here.',
    headCount: 'modelled',
    counts: "Counts are the model's, not observations.",
    wayOfLife: 'The model has no land use, so everyone is drawn as a forager.',
  },
  hyde: {
    label: 'HYDE 3.5',
    note: hydeNote,
    headCount: 'a HYDE estimate',
    counts: 'Counts are decoded HYDE estimates.',
    wayOfLife: HYDE_LAND_USE,
  },
  adjusted: {
    label: ADJUSTED_SPREAD_LABEL,
    note:
      `${ADJUSTED_SPREAD_LABEL}: HYDE's people for this year moved within a continent-scale region toward where the climate then let people live, keeping the region's total. `
      + "Moved people are spread evenly over ~55 km blocks; this cell's count is a model output, not HYDE's estimate.",
    headCount: 'the adjusted spread (modelled on HYDE)',
    counts:
      "Head counts are HYDE's, moved within continent-scale regions toward where the climate then let people live (the Green Sahara, the dry shelves), each region keeping HYDE's total; moved people sit in ~55 km blocks.",
    wayOfLife: HYDE_LAND_USE,
  },
  blend: {
    label: 'HYDE ↔ GHS-POP',
    note: 'A rough blend: this count mixes HYDE 3.5 for 1900 with GHS-POP for 1975, scaled to UN totals. The totals are right; where people lived is only rough.',
    headCount: 'a rough blend of HYDE (1900) and GHS-POP (1975)',
    counts: 'Counts are a rough blend of HYDE (1900) and GHS-POP (1975), scaled to UN totals.',
    wayOfLife: LAND_USE_AFTER_HYDE,
  },
  ghs: {
    label: 'GHS-POP',
    note: 'GHS-POP (JRC): census counts shared over the ground by built-up area, scaled to UN totals. An estimate, not a census of this cell.',
    headCount: 'a GHS-POP estimate',
    counts: 'Counts are decoded GHS-POP estimates.',
    wayOfLife: LAND_USE_AFTER_HYDE,
  },
};

/** Everything a badge or note says about a year's people: their source, its tier and its words. */
export function provenance(year: number, options?: SourceOptions): Provenance {
  const source = yearSource(year, options);
  const { note, ...words } = WORDS[source];
  return { tier: SOURCE_TIER[source], source, ...words, note: typeof note === 'function' ? note(year) : note };
}
