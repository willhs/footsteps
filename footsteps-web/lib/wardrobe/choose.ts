// Which outfit a person wears: the table's best row for them (table.ts), then the anthropology atlas over it (atlas.ts).
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import { atlasOver } from './atlas';
import { FIGURES, SCORE } from './figures';
import { climateOf, regionOf } from './regions';
import { LAST_RESORT, WARDROBE } from './table';
import type { HairDo, Ornament, Outfit, Piece, WardrobeRow, Way } from './types';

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

/** What a person wears, with the row it came from. Same query, same record: same dress. */
export function wardrobeFor(q: WardrobeQuery, rec: AtlasRecord | null = null): Dress {
  const row = rowFor(q);
  const sex = q.female ? 'f' : 'm';
  const mine = row.outfits.filter((o) => !o.sex || o.sex === sex);
  const pool = mine.length ? mine : row.outfits;
  let outfit = full(pool[Math.floor(q.roll * pool.length) % pool.length]);
  outfit = atlasOver(outfit, row, rec);
  // Small children in the warmth wore little (a general reading: SRC.general).
  if (q.age < FIGURES.smallChildAge.value && climateOf(q.lat, q.year) !== 'cold' && !q.otherHuman)
    outfit = { ...outfit, top: 'none', bottom: 'loin', over: 'none', head: 'none', label: 'Little or nothing (a small child)' };
  return {
    outfit,
    row,
    hair: row.hair?.[sex] ?? ['loose'],
    ornaments: row.ornaments ?? [],
    paint: row.paint ?? 0,
    palette: row.palette ?? null,
  };
}
