// What is at a spot of the Earth in a year: sea, lake, ice or land. One module owns the year's sea level (lib/climate.ts), its past water
// (lib/pastWater.ts) and its ice sheet (lib/iceSheets.ts), and every close-up consumer asks it instead of combining the three itself, so the
// ground, the trees, the rivers, the fields, the dwellings, the hearths and their smoke cannot disagree about where water and ice are.
//
// The interface (`WorldAt`, one object per year and set of loaded layers):
//   key         changes whenever any answer below could change: the one cache key for everything built from the world
//   seaLevel    the year's sea level (m, relative to today), rounded once to SEA_LEVEL_STEP for the whole close-up
//   at(lon, lat, h)   point query: the surface at a point whose ground (DEM) height is `h` m, `{ kind, level }`, `level` the water's
//                     surface (m) for sea and lake, null for ice and land
//   wet(lon, lat, h)  the same as `at(...).kind !== 'land'`, without allocating (hot loops: trees, field vertices)
//   iced(lon, lat)    under the ice sheet
//   tile(heights, bbox, step)  per-vertex wet mask of a 256 × 256 Terrarium tile, the surface the ground mesh draws (TileSurface)
//   dress(ground)     the ground with the ice sheet's biome (Krapp's 28) under the ice: colour, shader cover and plants follow it
// Precedence at a point: ice, then past water, then the sea, then land. Ice wins because the sheets are grounded: under the ice there is no
// sea or lake to draw (the mesh lays the ice flat at sea level where its bed is below the sea).
//
// Two sea rules, on purpose: a POINT is sea at or below the year's level (`h <= seaLevel`: a thing standing there would be in the water),
// while a TILE draws only open water (`tileWater`: connected patches that reach the tile edge or are large), so a polder or a DEM speck
// below the sea is drawn as land. Both come from here.
//
// Build one with `worldAt(year, { pastWater, ice })` from the loaded layers (useCloseUpGround.ts), or `worldFrom` from resolved parts (tests,
// plug-ins). The site ranker reads rasters, not points: `exclusionsAt` and `rasterWorldAt` are its adapter (layers/siteRanking.ts `sitesAt`),
// and keep its numbers exactly as they were (the unrounded sea level, the same id list).
import { seaLevelAt } from './climate';
import { iceIds, iceShareAt, type IceMask } from './iceSheets';
import { lakePlaneFor, NO_EPOCHS, pastWaterEpochs, type Epochs, type LakePlane, type PastWaterLayers } from './pastWater';
import { NO_RIVERS, type RiverBanks } from './riverBanks';
import type { Bbox, Ground } from './close3d';

export type SurfaceKind = 'sea' | 'lake' | 'ice' | 'land';
/** What is at a point: its kind, and for sea and lake the level (m, DEM datum) their water stands at; null for ice and land. */
export type Surface = { kind: SurfaceKind; level: number | null };

/** `TileSurface.kind` per vertex. */
export const LAND = 0;
export const SEA = 1;
export const LAKE = 2;
export const ICE = 3;
/** A tile's vertex grid (`n` × `n`, `step` Terrarium pixels apart, row by row from the north-west): what the ground mesh draws there. `kind`:
 * LAND, SEA (open water, tileWater), LAKE (past water, its level per vertex) or ICE. `level`: the water's surface (m) at SEA and LAKE
 * vertices, NaN elsewhere. `lakes`: some vertex is LAKE. */
export type TileSurface = { n: number; step: number; kind: Uint8Array; level: Float32Array; lakes: boolean };

/** `?ice=1`: the dated ice sheet over the ground. `shareAt`: ice share 0..1 around a point; `key` changes with the epoch. */
export type IceCover = { key: string; shareAt: (lon: number, lat: number) => number };
/** Ground is ice where at least this share of the area around a point is (the mask's own edge, to a 2.5′ pixel). */
export const ICE_EDGE_SHARE = 0.5;
/** Krapp's biome code for land ice (lib/habitat.ts BIOMES): what `dress` gives the ground under the ice sheet. */
export const ICE_BIOME = 28;
/** The close-up's one rounding of the sea level (m): meshes are rebuilt at most once per step of a scrub, and the key says so. */
export const SEA_LEVEL_STEP = 0.1;

export interface WorldAt {
  /** Changes whenever any answer could change (sea level, active past water, ice epoch): key what is built from this world by it. */
  readonly key: string;
  /** The year's sea level (m, relative to today), rounded to SEA_LEVEL_STEP. */
  readonly seaLevel: number;
  /** The drawn rivers' banks (lib/riverBanks.ts): what stands or grows asks it too. Rivers are not `wet`: riversForTile breaks its
   * runs where the world is. */
  readonly banks: RiverBanks;
  /** The surface at a point whose ground height is `h` (m). */
  at(lon: number, lat: number, h: number): Surface;
  /** Whether a point whose ground height is `h` is sea, past water or ice (`at(...).kind !== 'land'`). */
  wet(lon: number, lat: number, h: number): boolean;
  /** Whether a point is under the ice sheet. */
  iced(lon: number, lat: number): boolean;
  /** The surface the ground mesh draws on a 256 × 256 Terrarium tile's vertices, `step` pixels apart. */
  tile(heights: Float32Array, bbox: Bbox, step?: number): TileSurface;
  /** The ground with the ice sheet on it (biome ICE_BIOME under the ice); the same ground when there is no ice. */
  dress(ground: Ground): Ground;
}

/** The parts a world is made of, already resolved for its year. */
export type WorldParts = { seaLevel: number; lake?: LakePlane | null; ice?: IceCover | null; banks?: RiverBanks };

const ICE_SURFACE: Surface = { kind: 'ice', level: null };
const LAND_SURFACE: Surface = { kind: 'land', level: null };

/** A world from its parts. `seaLevel` is taken as given (worldAt rounds it). */
export function worldFrom({ seaLevel, lake = null, ice = null, banks = NO_RIVERS }: WorldParts): WorldAt {
  const iced = (lon: number, lat: number) => ice !== null && ice.shareAt(lon, lat) >= ICE_EDGE_SHARE;
  const world: WorldAt = {
    key: `sea${seaLevel.toFixed(1)}${lake ? `|${lake.key}` : ''}${ice ? `|${ice.key}` : ''}${banks.key ? `|${banks.key}` : ''}`,
    seaLevel,
    banks,
    at(lon, lat, h) {
      if (iced(lon, lat)) return ICE_SURFACE;
      const level = lake ? lake.levelAt(lon, lat, h) : null;
      if (level !== null) return { kind: 'lake', level };
      return h <= seaLevel ? { kind: 'sea', level: seaLevel } : LAND_SURFACE;
    },
    wet: (lon, lat, h) => h <= seaLevel || iced(lon, lat) || (lake !== null && lake.levelAt(lon, lat, h) !== null),
    iced,
    tile: (heights, bbox, step = 4) => tileSurface(heights, bbox, step, seaLevel, lake, ice ? iced : null),
    dress: (ground) => (ice ? dressed(ground, iced) : ground),
  };
  return world;
}

/** What `worldAt` reads besides the year. Absent or null: that layer is off or not loaded yet. */
export type WorldSources = {
  /** `?pastwater=`: every epoch's patches (lib/pastWater.ts loadPastWater); only those holding at the year count. */
  pastWater?: PastWaterLayers | null;
  /** `?ice=`: the masks of the ice epoch to show (the nearest one, lib/iceSheets.ts iceEpochAt; the overlay's stand-in while it loads, so
   * the ground and the flat ice overlay agree). */
  ice?: { bp: number; masks: readonly IceMask[] } | null;
  /** `?rivers=`: the drawn rivers' banks, the same in every year (present-day courses). */
  banks?: RiverBanks;
};

/** The close-up's sea level for a year: seaLevelAt rounded to SEA_LEVEL_STEP. */
export function closeUpSeaLevel(year: number): number {
  const perMetre = 1 / SEA_LEVEL_STEP;
  return Math.round(seaLevelAt(year) * perMetre) / perMetre;
}

/** The world of a year from the layers loaded so far. Two calls with the same `key` answer every question alike. */
export function worldAt(year: number, { pastWater = null, ice = null, banks }: WorldSources = {}): WorldAt {
  const seaLevel = closeUpSeaLevel(year);
  return worldFrom({
    seaLevel,
    lake: lakePlaneFor(pastWater, year, seaLevel),
    ice: ice ? { key: `ice${ice.bp}`, shareAt: (lon, lat) => iceShareAt(ice.masks, lon, lat) } : null,
    banks,
  });
}

/** The ground under the ice sheet is ice (Krapp's 28), so the colour is snow white, the shader's cover is ice and nothing grows; elsewhere the
 * ground as it was. */
function dressed(ground: Ground, iced: (lon: number, lat: number) => boolean): Ground {
  const out: Ground = { ...ground, biomeAt: (lon, lat) => (iced(lon, lat) ? ICE_BIOME : ground.biomeAt(lon, lat)) };
  if (ground.withDetail) out.withDetail = (tile) => dressed(ground.withDetail!(tile), iced);
  return out;
}

// --- The tile mask ---------------------------------------------------------------------------------------------------------------

/** Below-sea vertices that count as open water: a connected patch that reaches the tile edge or covers at least `minArea` vertices. Small
 * inland dips (DEM noise, valley floors, polders) stay land. */
export function openWater(below: Uint8Array, n: number, minArea = 60): Uint8Array {
  const water = new Uint8Array(n * n);
  const seen = new Uint8Array(n * n);
  const stack: number[] = [];
  const patch: number[] = [];
  for (let start = 0; start < n * n; start++) {
    if (!below[start] || seen[start]) continue;
    patch.length = 0;
    let edge = false;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const v = stack.pop()!;
      patch.push(v);
      const i = v % n;
      const j = (v - i) / n;
      if (i === 0 || j === 0 || i === n - 1 || j === n - 1) edge = true;
      for (const w of [i > 0 ? v - 1 : -1, i < n - 1 ? v + 1 : -1, j > 0 ? v - n : -1, j < n - 1 ? v + n : -1]) {
        if (w >= 0 && below[w] && !seen[w]) {
          seen[w] = 1;
          stack.push(w);
        }
      }
    }
    if (edge || patch.length >= minArea) for (const v of patch) water[v] = 1;
  }
  return water;
}

/** Sea levels (m) within which a pixel of exactly 0 m counts as sea: around today's level, where it is the DEM's fill. */
const ZERO_SEA_BAND = 2;
/** How far (m) the DEM's sea fill strays from 0: resampled beside a steep coast it ripples a few centimetres either side, which drew the Marlborough
 * Sounds (New Zealand, zoom 12) as rows of land strips in the sea. */
export const ZERO_NOISE = 0.1;
const TILE_PX = 256;

/** Open sea on a tile's vertex grid (`step` pixels apart): returns the grid size and the mask. A pixel of exactly 0 m is below the sea
 * too while the sea is within ZERO_SEA_BAND of today's: Terrarium has no bathymetry in some coastal tiles (the Bay of Naples at zoom 12
 * is all 0.0: SRTM's sea fill), which would otherwise draw the sea as land at 0 m. openWater still keeps only patches that reach the
 * tile edge or are large. */
export function tileWater(heights: Float32Array, sea: number, step = 4): { n: number; water: Uint8Array } {
  const n = TILE_PX / step + 1;
  const below = new Uint8Array(n * n);
  const zeroIsSea = Math.abs(sea) <= ZERO_SEA_BAND;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const h = heights[Math.min(TILE_PX - 1, j * step) * TILE_PX + Math.min(TILE_PX - 1, i * step)];
      below[j * n + i] = h < sea || (zeroIsSea && Math.abs(h) <= ZERO_NOISE) ? 1 : 0;
    }
  return { n, water: openWater(below, n) };
}

/** Per vertex of a tile's grid, the surface the mesh draws (see TileSurface). Past water's level is its epoch's rule (lib/pastWater.ts
 * `LakePlane.levelAt`): Mega-Chad is water inside its mask AND below its 329 m plane (a vertex above the plane in the mask is an island or the
 * shore, one below it outside the mask a dry basin the lake never reached); a lake traced from published outlines is water wherever its outline
 * says, at its own level; a marine stage at the year's sea level. Levels are on the DEM's datum. */
function tileSurface(
  heights: Float32Array, bbox: Bbox, step: number, seaLevel: number, lake: LakePlane | null, iced: ((lon: number, lat: number) => boolean) | null,
): TileSurface {
  const { west, south, east, north } = bbox;
  const { n, water: ocean } = tileWater(heights, seaLevel, step);
  const kind = new Uint8Array(n * n);
  const level = new Float32Array(n * n).fill(NaN);
  let lakes = false;
  for (let j = 0; j < n; j++) {
    const lat = north - ((north - south) * j) / (n - 1);
    for (let i = 0; i < n; i++) {
      const v = j * n + i;
      const lon = west + ((east - west) * i) / (n - 1);
      if (iced && iced(lon, lat)) {
        kind[v] = ICE;
        continue;
      }
      const lakeLevel = lake ? lake.levelAt(lon, lat, heights[Math.min(TILE_PX - 1, j * step) * TILE_PX + Math.min(TILE_PX - 1, i * step)]) : null;
      if (lakeLevel !== null) {
        kind[v] = LAKE;
        level[v] = lakeLevel;
        lakes = true;
      } else if (ocean[v]) {
        kind[v] = SEA;
        level[v] = seaLevel;
      }
    }
  }
  return { n, step, kind, level, lakes };
}

// --- The site ranker's raster form ----------------------------------------------------------------------------------------------

/** The site ranker's view of a year (components/footsteps/layers/siteRanking.ts reads 2.5′ rasters, not points): the year's sea level,
 * UNROUNDED (the ranker's numbers are what they always were), and the exclusions in force (`exclusionsAt`). */
export type RasterWorld = { seaLevelM: number; exclusions: Epochs };

/** The ids of the exclusions in force at a year, for the layers the ranker was given: the active past-water epochs (ids < 100,
 * lib/pastWater.ts), then the ice epoch's patches (ids 101+, lib/iceSheets.ts). NO_EPOCHS when neither layer is on. */
export function exclusionsAt(year: number, loaded: { pastWater: boolean; ice: boolean }): Epochs {
  if (!loaded.pastWater && !loaded.ice) return NO_EPOCHS;
  return [...(loaded.pastWater ? pastWaterEpochs(year) : []), ...(loaded.ice ? iceIds(year) : [])];
}

/** A year's raster world: its sea level and the exclusions the caller loaded (`exclusionsAt`). */
export function rasterWorldAt(year: number, exclusions: Epochs = NO_EPOCHS): RasterWorld {
  return { seaLevelM: seaLevelAt(year), exclusions };
}
