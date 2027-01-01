// What the 3D person wears (`?avatar=3d`, docs/ops/avatar.md): IMAGINED from era, region, climate (latitude as a
// stand-in, as lib/footwear.ts does), way of life and sex, from the cited table below, with the anthropology atlas record
// for the place and era over it where the atlas has a real source. An illustration of the kind of clothing, not a record
// of what one person wore. Deterministic per person.
//
// This folder owns clothing. What people wore, by place and time: the rows (rowsAnywhere.ts, rowsByRegion.ts, joined
// below), their sources.ts, figures.ts and regions.ts. Choosing: choose.ts, atlas.ts. Which meshes draw it: pieces.ts.
//
// An outfit is pieces by slot (top, bottom, over, head) in one material. Each piece is a mesh the build makes once
// (footstep-generator/avatar/build.mjs `PIECES`), so a dozen pieces dress every row; a new culture is a new row, not a
// new mesh.
//
// SOURCES (`SRC` in sources.ts) and NUMBERS (`FIGURES`, `PAINT`, `SCORE` in figures.ts, and each row's `era`). Re-read on 2026-12-10 against
// OpenAlex, Crossref and PubMed records and, where the paper is open, its text (Collard 2016, Bouzouggar 2007, the
// Egtved and Iceman papers and the Tarkhan Dress gallery article were read through; the rest by title and abstract).
// "checked" means the work resolves by its DOI and what was read (the abstract, or the text where the note says so)
// states the claim the row rests on, including any figure in the cite. "unverified" means the source exists but the
// specific claim, or a number in it, was not found in what could be read (a paywall, or a book); the note says which.
// A number with no source at all is a modelling choice: it is named, marked unverified and says so in its basis.
// Colours in `palette` and the mesh choices are illustration, not claims, and are not sourced.
import { ANY_YEAR } from './figures';
import { ANYWHERE_ROWS } from './rowsAnywhere';
import { REGION_ROWS } from './rowsByRegion';
import { SRC } from './sources';
import { P, type WardrobeRow } from './types';

// ---- the table -----------------------------------------------------------------------------------------------------
// The order counts: `rowFor` keeps the first of two equally good rows.
export const WARDROBE: WardrobeRow[] = [...ANYWHERE_ROWS, ...REGION_ROWS];

export const LAST_RESORT: WardrobeRow = {
  id: 'last-resort',
  ...ANY_YEAR,
  era: { status: 'unverified', basis: "The table's own bounds: the row that answers when no other does." },
  outfits: [P('hide', 'Hide tunic', { top: 'short', bottom: 'knee' })],
  sources: [SRC.general],
};
