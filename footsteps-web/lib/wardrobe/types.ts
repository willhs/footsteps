// The shapes of the wardrobe table (table.ts): an outfit, a row and its sources.
import type { WayWord } from '../waysOfLife';

export type Top = 'none' | 'vest' | 'short' | 'long';
export type Bottom = 'none' | 'loin' | 'short' | 'knee' | 'long' | 'strings' | 'trousers';
export type Over = 'none' | 'cape' | 'cloak' | 'drape';
export type Head = 'none' | 'hood' | 'cap' | 'headcloth';
export const MATERIALS = ['fur', 'hide', 'bark', 'fibre', 'linen', 'wool', 'cotton', 'silk', 'felt'] as const;
export type Material = (typeof MATERIALS)[number];
/** How the hair is worn; the viewer maps each onto a hair mesh plus, for braids and topknots, a small extra shape. */
export type HairDo = 'loose' | 'tied' | 'braids' | 'cropped' | 'topknot' | 'covered';
export type Ornament = 'shell-beads' | 'beads' | 'headband' | 'pin' | 'torc' | 'earrings';

export type Outfit = {
  top: Top;
  bottom: Bottom;
  over: Over;
  head: Head;
  material: Material;
  /** The caption: what it is, in plain words. */
  label: string;
};

export type Piece = Partial<Omit<Outfit, 'label' | 'material'>> & { material: Material; label: string; sex?: 'f' | 'm' };

export type Region =
  | 'arctic'
  | 'nile'
  | 'near-east'
  | 'mediterranean'
  | 'steppe'
  | 'europe'
  | 'south-asia'
  | 'east-asia'
  | 'mesoamerica'
  | 'andes'
  | 'americas'
  | 'africa'
  | 'oceania'
  | 'other';
export type Climate = 'cold' | 'mild' | 'hot';
/** How the person lives. 'town' is a town or city's people (UnitKind.Glow): they take a town row where the table has one
 * for the place and era, and otherwise the farmers' row there (`rowFor`). */
export type Way = WayWord;

export type Status = 'checked' | 'unverified';
export type Source = { cite: string; doi?: string; status: Status; note?: string };

export type WardrobeRow = {
  id: string;
  /** Years (negative BCE), from inclusive to exclusive. What they rest on is `era`. */
  from: number;
  to: number;
  /**
   * What `from` and `to` rest on. `checked` only when the bound that carries a claim (a first date) is read in one of
   * the row's checked sources; ends that are the table's, the app's or a conventional turning point are said so in the
   * basis and do not stop it being checked. Everything else is `unverified`, and the basis says whose guess it is.
   */
  era: { status: Status; basis: string };
  region?: Region[];
  climate?: Climate[];
  way?: Way[];
  /** Only for other kinds of human (Neanderthals and others). */
  otherHuman?: true;
  outfits: Piece[];
  hair?: { f?: HairDo[]; m?: HairDo[] };
  ornaments?: Ornament[];
  /** Chance of ochre paint on the face when the atlas says nothing. */
  paint?: number;
  /** Cloth colours for this row ([garment, garment…, trim]); otherwise the era's (lib/avatar.ts). */
  palette?: string[];
  sources: Source[];
};

export const P = (material: Material, label: string, s: Partial<Omit<Piece, 'material' | 'label'>> = {}): Piece => ({ material, label, ...s });
