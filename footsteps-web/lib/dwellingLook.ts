// Preview options for making dwellings read at village zoom (`?dwellings=big,roofs,yard`, any mix; none by default).
// At zoom 16 a 7 m house is ~8 px of dark roof on dark ground. These are for Will to judge on screen; the winner becomes the default
// and this module goes (docs/ops/settlements.md "Dwellings at village zoom").

export type DwellingLook = {
  /** Never draw a dwelling smaller than BIG_MIN_PX across. */
  big: boolean;
  /** Paler roofs. */
  roofs: boolean;
  /** A pale patch of trodden earth under each dwelling (imagined). */
  yard: boolean;
};

export const PLAIN_LOOK: DwellingLook = Object.freeze({ big: false, roofs: false, yard: false });

export function parseDwellingLook(raw: string | null): DwellingLook {
  const asked = new Set((raw ?? '').split(','));
  return { big: asked.has('big'), roofs: asked.has('roofs'), yard: asked.has('yard') };
}

/** The smallest a dwelling is drawn, pixels across: today, and with `big`. Both are drawing choices; 12 px is about where a gable's
 * two roof faces and ridge can be told apart. */
export const SHELTER_MIN_PX = 6;
export const BIG_MIN_PX = 12;
/** The width in metres the minimum is measured against: a middling dwelling (shelters.ts `SHAPE_SIZE` runs 3.2-7.5 m). */
const NOMINAL_DWELLING_M = 5;

/** How many times its real size a dwelling is drawn at `mpp` metres per pixel (1 close in, where it is already big enough). */
export function dwellingGrow(mpp: number, look: DwellingLook): number {
  return Math.max(1, ((look.big ? BIG_MIN_PX : SHELTER_MIN_PX) * mpp) / NOMINAL_DWELLING_M);
}

/** Pale straw the roofs are mixed towards, and by how much: keeps one material distinct from another (a drawing choice). */
const PALE_RGB = [244, 230, 196] as const;
const PALE_SHARE = 0.55;

export function roofColour(rgb: [number, number, number], look: DwellingLook): [number, number, number] {
  if (!look.roofs) return rgb;
  return [0, 1, 2].map((i) => rgb[i] + (PALE_RGB[i] - rgb[i]) * PALE_SHARE) as [number, number, number];
}

/** The trodden patch: its radius in half-widths of the dwelling, and its colour (dry bare earth, part see-through). Drawing choices. */
export const YARD_RADIUS = 1.8;
export const YARD_RGBA: [number, number, number, number] = [201, 176, 128, 190];
