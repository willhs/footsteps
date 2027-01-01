// Which outfit a person wears: the table's best row for them (table.ts), then the anthropology atlas over it (atlas.ts).
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import { canHave } from '../roleFacts';
import { atlasOver, materialsNamed } from './atlas';
import { FIGURES, SCORE } from './figures';
import { climateOf, regionOf } from './regions';
import { LAST_RESORT, WARDROBE } from './table';
import { P, type Climate, type HairDo, type Material, type Ornament, type Outfit, type Piece, type WardrobeRow, type Way } from './types';

export type WardrobeQuery = {
  year: number;
  lat: number;
  lon: number;
  way: Way;
  female: boolean;
  age: number;
  otherHuman: boolean;
  /** A stable per-person number in [0, 1). */
  roll: number;
};

/** Whether a row's way of life fits: town people also fit the farmers' rows (`SCORE.townAsFarmer`, under a town row's). */
const wayFits = (r: WardrobeRow, way: Way) => !r.way || r.way.includes(way) || (way === 'town' && r.way.includes('farmer'));
const score = (r: WardrobeRow, way: Way) =>
  (r.otherHuman ? SCORE.otherHuman : 0) +
  (r.region ? SCORE.region : 0) +
  (r.climate ? SCORE.climate : 0) +
  (r.way ? (way !== 'town' ? SCORE.way : r.way.includes('town') ? SCORE.town : SCORE.townAsFarmer) : 0);

/** The table's row for a person: the most specific match, the narrower era on a tie. Always one (the last resort rows cover all). */
export function rowFor(q: Omit<WardrobeQuery, 'roll' | 'female' | 'age'>): WardrobeRow {
  const region = regionOf(q.lat, q.lon);
  const climate = climateOf(q.lat, q.year);
  let best: WardrobeRow | null = null;
  for (const r of WARDROBE) {
    if (q.year < r.from || q.year >= r.to) continue;
    if (!!r.otherHuman !== q.otherHuman) continue;
    if (r.region && !r.region.includes(region)) continue;
    if (r.climate && !r.climate.includes(climate)) continue;
    if (!wayFits(r, q.way)) continue;
    const a = score(r, q.way);
    const b = best ? score(best, q.way) : -1;
    if (!best || a > b || (a === b && r.to - r.from < best.to - best.from)) best = r;
  }
  return best ?? LAST_RESORT;
}

const full = (p: Piece): Outfit => ({ top: 'none', bottom: 'none', over: 'none', head: 'none', ...p, label: p.label, material: p.material });

export type Dress = {
  outfit: Outfit;
  row: WardrobeRow;
  hair: HairDo[];
  ornaments: Ornament[];
  paint: number;
  /** Cloth colours for this row, or null for the era's. */
  palette: string[] | null;
};

/** What anyone could make anywhere, where a row has nothing that had reached them. */
const ANYWHERE: Record<Climate, Piece> = {
  hot: P('fibre', 'Woven plant-fibre tunic', { top: 'short', bottom: 'knee' }),
  mild: P('hide', 'Hide tunic', { top: 'short', bottom: 'knee' }),
  cold: P('hide', 'Hide coat and leggings', { top: 'long', bottom: 'trousers' }),
};

/** New Zealand and the far Pacific, east of Australia or beyond 125° W: islands with no large land animal to take a hide from,
 * where people dressed in plant fibre (a general reading, not from a source opened here). */
const noHides = (lat: number, lon: number) => (lat < 30 && (lon >= 155 || lon < -125)) || (lat < -20 && lon < -100);
/** What stands in there, outside the hot belt. */
const FIBRE_CLOAK = P('fibre', 'Woven plant-fibre tunic and cloak', { top: 'short', bottom: 'knee', over: 'cloak' });

/** Flax or hemp with no linen named: a plant that may be the place's own (New Zealand flax is not Old World flax), so it is
 * not held to linen's date. */
const namesLocalFibre = (words: string) => /flax|hemp/i.test(words) && !/linen/i.test(words);

/** Whether what an outfit is made of, and every material it is named for, had reached them (lib/roleFacts.ts). */
function couldWear(outfit: Piece | Outfit, q: WardrobeQuery, localFibre = false): boolean {
  const has = (m: Material) => (m === 'linen' && localFibre) || canHave(m, q.lon, q.lat, q.year);
  return has(outfit.material) && materialsNamed(outfit.label).every(has);
}

/** In place of an outfit they could not wear: one of the same row's that they could make, or else what anyone could. The same
 * for the same person every time. */
function standIn(pool: readonly Piece[], q: WardrobeQuery): Outfit {
  const island = noHides(q.lat, q.lon);
  const climate = climateOf(q.lat, q.year);
  const others = pool.filter((p) => couldWear(p, q) && !(island && p.material === 'hide'));
  // The part of the roll that did not go into picking the first outfit, so the others are picked evenly.
  const again = (q.roll * pool.length) % 1;
  const anyone = island && climate !== 'hot' ? FIBRE_CLOAK : ANYWHERE[climate];
  return full(others.length ? others[Math.floor(again * others.length)] : anyone);
}

/** Small children in the warmth wore little (a general reading: SRC.general). */
function asWorn(outfit: Outfit, q: WardrobeQuery): Outfit {
  const little = q.age < FIGURES.smallChildAge.value && climateOf(q.lat, q.year) !== 'cold' && !q.otherHuman;
  return little ? { ...outfit, top: 'none', bottom: 'loin', over: 'none', head: 'none', label: 'Little or nothing (a small child)' } : outfit;
}

/** What a person wears, with the row it came from. Same query, same record: same dress. */
export function wardrobeFor(q: WardrobeQuery, rec: AtlasRecord | null = null): Dress {
  const row = rowFor(q);
  const sex = q.female ? 'f' : 'm';
  const mine = row.outfits.filter((o) => !o.sex || o.sex === sex);
  const pool = mine.length ? mine : row.outfits;
  const picked = full(pool[Math.floor(q.roll * pool.length) % pool.length]);
  const over = atlasOver(picked, row, rec);
  // Clothing the atlas has from a real source is evidence of its own; the dates hold the table and the atlas's model.
  const sourced = over !== picked && rec?.fields.clothing?.source !== 'model';
  const drawn = asWorn(over, q);
  // The atlas's own words for what it put on them; the table's "linen" is always the Old World cloth.
  const localFibre = over !== picked && namesLocalFibre([over.label, ...(rec?.fields.clothing?.value?.materials ?? [])].join(' '));
  const outfit = sourced || couldWear(drawn, q, localFibre) ? drawn : asWorn(standIn(pool, q), q);
  return {
    outfit,
    row,
    hair: row.hair?.[sex] ?? ['loose'],
    ornaments: row.ornaments ?? [],
    paint: row.paint ?? 0,
    palette: row.palette ?? null,
  };
}
