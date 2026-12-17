// The words of the About page (app/about). The kinds table is docs/philosophy/vision.md's, copied; lib/datasets.test.ts
// fails when the two differ.
import { TIERS, TIER_LABEL, type Tier } from './provenance';

/** What this is, in five short lines. */
export const ABOUT_LINES: readonly string[] = [
  'A globe of where people lived, and how, from 100,000 BCE to today.',
  'Move along the timeline to see everyone alive then, where they were.',
  'Zoom in from the whole planet to a single camp, and click someone to meet them.',
  'Most of it is a well-grounded guess, not a record. The table says which parts are which.',
  'A personal project for exploring, not a research tool: cite the sources below, not this map.',
];

/** One row per tier (lib/provenance.ts), in its order. */
export type Kind = { tier: Tier; kind: (typeof TIER_LABEL)[Tier]; examples: string; looks: string };

const ROWS: Record<Tier, Pick<Kind, 'examples' | 'looks'>> = {
  measured: { examples: 'HYDE head counts per cell, land use', looks: 'The glow and density of people on the map' },
  modelled: { examples: 'Unit type (band, village, city), positions within a cell, way of life', looks: 'Drawn on the map like measured data; explained in the legend' },
  imagined: { examples: 'AI-written days, portraits', looks: 'Always labelled "speculative" where it appears' },
};

export const KINDS: readonly Kind[] = TIERS.map((tier) => ({ tier, kind: TIER_LABEL[tier], ...ROWS[tier] }));

/** What "measured" leaves out, said under the table. */
export const KINDS_NOTE =
  '“Measured” means read from a published population dataset, and those are estimates too, more so the further back. Before 10,000 BCE all the people are modelled; from 1980 the counts are GHS-POP’s.';

/** Said under the sources: the changes are not the authors'. */
export const SOURCES_NOTE =
  'The data is resampled, combined and modelled for this map. Those changes are Footsteps’ own, and the authors have not endorsed them.';
