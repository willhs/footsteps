// What grows on the land round a group, and the colour of everything on it: every colour of the land patches is here.
// Where land goes is fields.ts's, and its shape fieldShapes.ts's.
import type { AreaKind, Rgb } from './fieldShapes';
import { hash3, hash32, hi16, lo16 } from '@/lib/rng';

/** What a patch of land is used for, and its colour. */
export type Use = { kind: AreaKind; rgb: Rgb };

/** Staples of shifting (swidden) cultivation: where one of these leads a tropical place's crops, a village's land is scattered
 * clearings cut from the forest and left to regrow, not blocks of strip fields (Conklin 1957, Hanunóo Agriculture, FAO). */
const SWIDDEN_STAPLES = new Set(['cassava', 'yam', 'taro', 'banana', 'sweet_potato']);
/** Latitude (either side) within which a root-crop staple means swidden. */
const SWIDDEN_MAX_LAT = 23.5;
/** Crops that mean permanent fields even where a root crop leads the 5° list: wet rice (paddies: Java's sawah, Luzon) and, in the
 * tropics, the potato, which grows only in the highlands (the Andes' terraces and potato fields, not the Amazon's clearings in the same
 * 5° cell). The 5° crop list cannot see elevation, so this is a stand-in. */
const PERMANENT_FIELDS = ['rice', 'potato'];
export function isSwidden(crops: readonly string[], lat: number): boolean {
  return Math.abs(lat) <= SWIDDEN_MAX_LAT && crops.length > 0 && SWIDDEN_STAPLES.has(crops[0]) && !PERMANENT_FIELDS.some((c) => crops.includes(c));
}

/** Shares of a village's strips that rest, and that are grazed (resting too where no grazing animal had arrived). */
export const FALLOW_SHARE = 0.2;
const PASTURE_SHARE = 0.1;
/** Share of swidden clearings that are last years', going back to bush. */
const SWIDDEN_FALLOW_SHARE = 0.33;

// --- Colours -------------------------------------------------------------------------------------------------------

/** A crop's colour in its growing season. */
const CEREAL: Rgb = [212, 178, 92];
const MILLET: Rgb = [188, 154, 86];
const PADDY: Rgb = [112, 176, 74];
const MAIZE: Rgb = [86, 136, 52];
const PULSE: Rgb = [128, 156, 64];
const ROOT: Rgb = [72, 118, 56];
const TALL: Rgb = [64, 124, 54];
export const CROP_LOOK: Record<string, Rgb> = {
  wheat: CEREAL,
  barley: [222, 196, 116],
  ne_pulses: PULSE,
  rice: PADDY,
  african_rice: PADDY,
  millets_ne_asia: MILLET,
  sorghum: [176, 128, 78],
  pearl_millet: MILLET,
  maize: MAIZE,
  potato: ROOT,
  cassava: ROOT,
  sweet_potato: ROOT,
  yam: ROOT,
  taro: [70, 128, 76],
  squash: [112, 144, 60],
  common_bean: PULSE,
  soybean: PULSE,
  banana: TALL,
  sugarcane: TALL,
};
const GENERIC: Rgb = [160, 156, 84];
export const LOOKS: Record<Exclude<AreaKind, 'field'> | 'path', Rgb> = {
  fallow: [156, 136, 98],
  pasture: [118, 152, 78],
  garden: [78, 126, 58],
  corral: [112, 92, 70],
  grazed: [206, 198, 140],
  clearing: [124, 102, 76],
  path: [172, 148, 110],
  // A town's market square: the same worn ground as its lanes, so the lanes run on into it.
  market: [172, 148, 110],
};

const shade = (rgb: Rgb, k: number): Rgb => [Math.min(255, rgb[0] * k), Math.min(255, rgb[1] * k), Math.min(255, rgb[2] * k)];
/** Patches of one use differ a little in shade, by `u` in [0, 1). */
const varied = (rgb: Rgb, u: number) => shade(rgb, 0.92 + 0.16 * u);
export const gardenRgb = (u: number) => shade(LOOKS.garden, 0.9 + 0.2 * u);
/** The colour of one of the crops around, by `u` in [0, 1). The first listed are the region's staples: favour them. */
const cropRgb = (crops: readonly string[], u: number) => CROP_LOOK[crops[Math.floor(u ** 1.7 * crops.length)]] ?? GENERIC;

// --- Uses ----------------------------------------------------------------------------------------------------------

/** A strip of a field block: fallow, pasture or a field of one of the crops around. */
export function stripUse(seed: number, strip: number, crops: readonly string[], pastured: boolean): Use {
  const h = hash32(seed, strip, 14);
  const roll = lo16(h);
  if (roll >= FALLOW_SHARE + PASTURE_SHARE) return { kind: 'field', rgb: varied(cropRgb(crops, hash3(seed, strip, 16)), hi16(h)) };
  const kind = roll >= FALLOW_SHARE && pastured ? 'pasture' : 'fallow';
  return { kind, rgb: varied(LOOKS[kind], hi16(h)) };
}

/** A swidden clearing: going back to bush, or planted with the staples. */
export function clearingUse(seed: number, k: number, crops: readonly string[]): Use {
  const fallow = hash3(seed, k, 84) < SWIDDEN_FALLOW_SHARE;
  const rgb = fallow ? LOOKS.fallow : cropRgb(crops, hash3(seed, k, 85));
  return { kind: fallow ? 'fallow' : 'field', rgb: varied(rgb, hash3(seed, k, 87)) };
}
