// Households: the level below a camp or village (`?settlements=1` only). Research 0012 "2. Nested levels":
// Hamilton et al. 2007 (Proc R Soc B 274:2195, Table 1) read Binford's 339 hunter-gatherer societies and
// find a family of 4.48 people (95% CI 4.31-4.67). The sizes below are drawn around that mean. How many
// households a camp has is NOT in the data (research 0012: "would be invented"), so the number is just
// "the group's people, packed into households in order"; the layout is imagined.
//
// Everything here is a pure function of the group's seed, and the household sequence never looks at the
// group's size, so person i of a group keeps their household and place when the group grows or shrinks
// (peopleGen.ts relies on this for the year morph's steady/leaving/entering split).
import { rng } from '@/lib/rng';
import type { RiverBanks } from '@/lib/riverBanks';

/** Household size and the share of households of that size. Mean 4.51, inside Hamilton's CI. */
export const HOUSEHOLD_SIZES: readonly (readonly [number, number])[] = [
  [2, 0.04],
  [3, 0.18],
  [4, 0.3],
  [5, 0.26],
  [6, 0.15],
  [7, 0.07],
];

/** People per household, for counting a group's homes (the mean above, rounded). */
export const MEAN_HOUSEHOLD = 4.5;

/** Where a household stands, in metres east and north of the group's spot. */
export type Household = { index: number; size: number; x: number; y: number };

/** Metres between neighbouring households: a village's houses a little apart (imagined); a camp's shelters close together, a few metres
 * between neighbours round a shared open middle, as in !Kung camps (Yellen 1977, Archaeological Approaches to the Present) and Binford's
 * Nunamiut camps (1983). Before 2026-11-28 a camp's shelters were 40 m apart, a spread village rather than a camp. */
export const HOUSEHOLD_SPACING_M = { camp: 12, village: 60 } as const;
/** How far from its household centre a member stands, metres. */
export const HOUSEHOLD_RADIUS_M = 4;

const GOLDEN_ANGLE = 2.399963229728653;

export function householdSizeFor(u: number): number {
  let rest = u;
  for (const [size, p] of HOUSEHOLD_SIZES) {
    if (rest < p) return size;
    rest -= p;
  }
  return HOUSEHOLD_SIZES[HOUSEHOLD_SIZES.length - 1][0];
}

/** The group's households in order: household 0 at the spot, the rest on a sunflower spiral (equal
 * spacing, no overlap, any number of them) with a small jitter. Sizes and places depend on the
 * group's seed and the household's index only. */
export function* householdsOf(seed: number, spacing: number): Generator<Household> {
  const sizes = rng(seed ^ 0x5bd1e995);
  const phase = rng(seed ^ 0x27d4eb2f)() * Math.PI * 2;
  for (let index = 0; ; index++) {
    const jitter = rng(seed + index * 7919 + 13);
    // A sunflower spiral r = c * sqrt(n) packs neighbours about 1.9 c apart.
    const radius = (spacing / 1.9) * Math.sqrt(index);
    const angle = phase + index * GOLDEN_ANGLE;
    yield {
      index,
      size: householdSizeFor(sizes()),
      x: Math.cos(angle) * radius + (jitter() - 0.5) * spacing * 0.3,
      y: Math.sin(angle) * radius + (jitter() - 0.5) * spacing * 0.3,
    };
  }
}

const M_PER_DEG = 111_320;
/** Metres in a degree of longitude and of latitude at `lat`. */
export const metresPerDegree = (lat: number): [number, number] =>[M_PER_DEG * Math.max(0.2, Math.cos((lat * Math.PI) / 180)), M_PER_DEG];

/** Whether a point of the ground is sea, past water or ice. Each asker says how it knows the height there (shelterFeature.ts by its
 * tile, people and smoke by the drawn tiles, lib/demTiles.ts `wetAt`). */
export type Wet = (lon: number, lat: number) => boolean;

/** Whether something stands. A household is dry or not as a whole, by `home` (where its dwelling stands): its hearth, smoke and people
 * go with it, and each of them stands only where its own `spot` is dry too. With no household, the spot alone. */
export const stands = (wet: Wet, spot: readonly [number, number], home: readonly [number, number] = spot): boolean =>
  !wet(spot[0], spot[1]) && (home === spot || !wet(home[0], home[1]));

/** A point `x` metres east and `y` north of a spot, as lon/lat (longitude scaled by latitude), as people stand round it. */
export function offsetByMetres(lon: number, lat: number, x: number, y: number): [number, number] {
  const [mPerDegLon, mPerDegLat] = metresPerDegree(lat);
  return [lon + x / mPerDegLon, lat + y / mPerDegLat];
}

/** In a camp (a forager band or a herders' camp) each family's shelter faces the camp's middle and the family's hearth burns a few steps
 * out in front of the door, where the family sits, cooks and works: a ring of hearths round a shared open space (Yellen 1977; Binford
 * 1983, In Pursuit of the Past, hearth-centred site plans). Metres from a household's middle (its shelter) to its hearth. */
export const HEARTH_FROM_HOME_M = 4.6;
/** How far from their hearth a camp household's people sit or stand, metres. */
export const ROUND_THE_HEARTH_M = 2.6;
/** A household this close to the group's spot has no middle to face: it faces a seeded direction. */
const FACES_MIDDLE_FROM_M = 3;

/** The direction a camp household's shelter door faces (radians anticlockwise from east): towards the camp's middle. */
export function facingOf(home: Household, seed: number): number {
  if (Math.hypot(home.x, home.y) >= FACES_MIDDLE_FROM_M) return Math.atan2(-home.y, -home.x);
  return rng(seed + home.index * 104729 + 7)() * Math.PI * 2;
}

/** Where a camp household's hearth is, metres east and north of the group's spot. */
export function hearthOf(home: Household, seed: number): [number, number] {
  const a = facingOf(home, seed);
  return [home.x + Math.cos(a) * HEARTH_FROM_HOME_M, home.y + Math.sin(a) * HEARTH_FROM_HOME_M];
}

/** How far anything of a household's stands from its middle, metres: its roof, its hearth and its people round that. */
export const HOUSEHOLD_REACH_M = HEARTH_FROM_HOME_M + ROUND_THE_HEARTH_M;

/** A household of the group at (lon, lat) where it stands: its own spot, or, where that would put any of it in a drawn river, moved
 * to the bank with everything that is its own (roof, hearth and people all stand off this one spot). */
export function ashoreHousehold(lon: number, lat: number, home: Household, banks: RiverBanks): Household {
  const [homeLon, homeLat] = offsetByMetres(lon, lat, home.x, home.y);
  const [toLon, toLat] = banks.ashore(homeLon, homeLat, HOUSEHOLD_REACH_M);
  if (toLon === homeLon && toLat === homeLat) return home;
  const [mPerDegLon, mPerDegLat] = metresPerDegree(lat);
  return { ...home, x: home.x + (toLon - homeLon) * mPerDegLon, y: home.y + (toLat - homeLat) * mPerDegLat };
}
