// Likely places: where ice age people gather outside the part of Europe with mapped core areas (lib/coreAreas.ts).
//
// No one has outlined core areas for the rest of the world, so where each cluster falls is imagined. What is not imagined: how
// many people a district has (the forager model's, unchanged), how clumped they are and how much the clusters move as the climate
// changes (both tuned to mapped Europe, research 0034), and four Australian refuges named in a published study.
//
// How it works. A fixed pattern of waves over the globe marks some patches as likely. Part of the pattern turns with the sea
// level, which follows the climate, so patches grow and fade as ice ages deepen and end, and a similar climate brings back
// similar places. Each half-degree block then sends most of its people to the patches within reach, more to the larger and
// richer ones; the rest stay. Ice, drowned coasts and deserts count by themselves, because the model has few or no people there.
//
// The numbers are likelyPlaces.json (footstep-generator/likely_places.py). How it works and what it assumes: docs/ops/core-areas.md.
// The Python port is `likely_place_factors` in footstep-generator/world_corrections.py.
import { seaLevelAt } from './climate';
import { gatheringStrength, PEOPLE_IN_CORES } from './coreAreas';
import table from './likelyPlaces.json';

type Wave = number[]; // kx, ky, kz, phase, amplitude, over the unit sphere
type Refuge = { name: string; lon: number; lat: number; radius_km: number };

const TABLE = table as {
  threshold: number;
  sharpness: number;
  reach_km: number;
  density_power: number;
  climate_share: number;
  sea_level_turn_m: number;
  refuges: { bp: number[]; fade_years: number; boost: number; places: Refuge[] };
  waves: { fixed: Wave[]; climate: Wave[][] };
};

const PRESENT = 1950; // "before present" counts back from 1950 CE
const RADIANS = Math.PI / 180;
const KM_PER_DEG = 111.195; // a degree of latitude on a sphere of 6,371 km

// Half-degree blocks: the forager model's own cells. The pattern is worked out at their centres and read between them.
const BLOCK_COLS = 720;
const BLOCK_ROWS = 360;
const BLOCK_KM = KM_PER_DEG / 2;
const PATTERNS = 3; // the fixed one and the climate's two

const lonOf = (col: number) => -180 + (col + 0.5) / 2;
const latOf = (row: number) => 90 - (row + 0.5) / 2;

const patternCache = new Float64Array(BLOCK_COLS * BLOCK_ROWS * PATTERNS).fill(NaN);

/** Work out the three patterns at a block's centre, once. */
function fillPatterns(block: number): void {
  const lat = latOf(Math.floor(block / BLOCK_COLS)) * RADIANS;
  const lon = lonOf(block % BLOCK_COLS) * RADIANS;
  const x = Math.cos(lat) * Math.cos(lon);
  const y = Math.cos(lat) * Math.sin(lon);
  const z = Math.sin(lat);
  [TABLE.waves.fixed, ...TABLE.waves.climate].forEach((waves, i) => {
    let sum = 0;
    for (const [kx, ky, kz, phase, amplitude] of waves) sum += amplitude * Math.sin(kx * x + ky * y + kz * z + phase);
    patternCache[block * PATTERNS + i] = sum;
  });
}

/** How strongly the refuges count in a year: 1 while they were occupied, fading over the years either side. */
export function refugeStrength(year: number): number {
  const bp = PRESENT - year;
  const { bp: [from, to], fade_years: fade } = TABLE.refuges;
  const outside = Math.max(bp - from, to - bp, 0);
  return Math.max(0, 1 - outside / fade);
}

/** Extra likelihood a point gets from the refuges: the full boost at a centre, none at the radius. */
function refugeBoost(lon: number, lat: number, strength: number): number {
  let boost = 0;
  for (const refuge of TABLE.refuges.places) {
    const north = (lat - refuge.lat) * KM_PER_DEG;
    const east = (lon - refuge.lon) * KM_PER_DEG * Math.cos(refuge.lat * RADIANS);
    const inside = 1 - (north * north + east * east) / (refuge.radius_km * refuge.radius_km);
    if (inside > 0) boost = Math.max(boost, inside);
  }
  return boost * strength * TABLE.refuges.boost;
}

/** What makes a block's centre likely in a year, in standard deviations. */
function likelihoodIn(year: number): (block: number) => number {
  const fixed = Math.sqrt(1 - TABLE.climate_share ** 2);
  const turn = seaLevelAt(year) / TABLE.sea_level_turn_m;
  const first = TABLE.climate_share * Math.cos(turn);
  const second = TABLE.climate_share * Math.sin(turn);
  const refuges = refugeStrength(year);
  return (block) => {
    const at = block * PATTERNS;
    if (Number.isNaN(patternCache[at])) fillPatterns(block);
    const pattern = fixed * patternCache[at] + first * patternCache[at + 1] + second * patternCache[at + 2];
    if (refuges === 0) return pattern;
    return pattern + refugeBoost(lonOf(block % BLOCK_COLS), latOf(Math.floor(block / BLOCK_COLS)), refuges);
  };
}

/** How much each cell of a whole-world grid `width` cells wide is part of a likely place in a year, 0..1. */
export function likelyPlaces(year: number, cellIds: ArrayLike<number>, width: number): Float64Array {
  const likelihood = likelihoodIn(year);
  const known = new Float64Array(BLOCK_COLS * BLOCK_ROWS).fill(NaN); // worked out as blocks are met
  const at = (block: number) => {
    const value = known[block];
    return value === value ? value : (known[block] = likelihood(block)); // NaN is not itself
  };

  // Each cell lies between the four block centres round it. By column of the grid: the two block columns and the way between.
  const perBlock = width / BLOCK_COLS;
  const west = new Uint32Array(width);
  const east = new Uint32Array(width);
  const right = new Float64Array(width);
  for (let col = 0; col < width; col++) {
    const x = (col + 0.5) / perBlock - 0.5;
    const left = Math.floor(x);
    west[col] = (left + BLOCK_COLS) % BLOCK_COLS;
    east[col] = (left + 1) % BLOCK_COLS;
    right[col] = x - left;
  }

  const out = new Float64Array(cellIds.length);
  const { sharpness, threshold } = TABLE;
  for (let i = 0; i < out.length; i++) {
    const row = Math.floor(cellIds[i] / width);
    const col = cellIds[i] - row * width;
    const y = Math.min(BLOCK_ROWS - 1, Math.max(0, (row + 0.5) / perBlock - 0.5));
    const above = Math.min(BLOCK_ROWS - 2, Math.floor(y));
    const down = y - above;
    const top = above * BLOCK_COLS;
    const upper = (1 - right[col]) * at(top + west[col]) + right[col] * at(top + east[col]);
    const lower = (1 - right[col]) * at(top + BLOCK_COLS + west[col]) + right[col] * at(top + BLOCK_COLS + east[col]);
    out[i] = 1 / (1 + Math.exp(-sharpness * ((1 - down) * upper + down * lower - threshold)));
  }
  return out;
}

/** Weight of a distance in steps of `stepKm`, from 1 at 0 to 0 at the reach. */
function nearness(stepKm: number): number[] {
  const weights: number[] = [];
  for (let step = 0; step * stepKm < TABLE.reach_km && step <= BLOCK_COLS / 2; step++) {
    weights.push((1 - ((step * stepKm) / TABLE.reach_km) ** 2) ** 2);
  }
  return weights;
}

const downWeights = nearness(BLOCK_KM);
const acrossWeights = Array.from({ length: BLOCK_ROWS }, (_, row) => nearness(BLOCK_KM * Math.cos(latOf(row) * RADIANS)));

/** Each block's sum over the blocks above and below it, by nearness. */
function sumDown(values: Float64Array): Float64Array {
  const out = new Float64Array(values.length);
  for (let block = 0; block < values.length; block++) {
    const value = values[block];
    if (value === 0) continue;
    out[block] += value;
    for (let step = 1; step < downWeights.length; step++) {
      const above = block - step * BLOCK_COLS;
      const below = block + step * BLOCK_COLS;
      if (above >= 0) out[above] += value * downWeights[step];
      if (below < values.length) out[below] += value * downWeights[step];
    }
  }
  return out;
}

/** Each block's sum along its own row, round the globe, by nearness at that latitude. */
function sumAcross(values: Float64Array): Float64Array {
  const out = new Float64Array(values.length);
  for (let block = 0; block < values.length; block++) {
    const value = values[block];
    if (value === 0) continue;
    const row = Math.floor(block / BLOCK_COLS);
    const start = row * BLOCK_COLS;
    const col = block - start;
    const weights = acrossWeights[row];
    out[block] += value;
    for (let step = 1; step < weights.length; step++) {
      const east = start + ((col + step) % BLOCK_COLS);
      const west = start + ((col - step + BLOCK_COLS) % BLOCK_COLS);
      out[east] += value * weights[step];
      if (west !== east) out[west] += value * weights[step];
    }
  }
  return out;
}

/** The multiplier per cell that gathers people at the year's likely places, or null when nothing changes. `cellIds` are flat
 * indices of a whole-world grid `width` cells wide; `mapped` is how far each cell belongs to mapped Europe, whose people are
 * left out (0 = not at all). The people who take part keep their total. */
export function likelyPlaceFactors(
  year: number,
  cellIds: ArrayLike<number>,
  width: number,
  people: ArrayLike<number>,
  mapped: ArrayLike<number>,
): Float64Array | null {
  const strength = gatheringStrength(year);
  if (strength === 0) return null;

  const likely = likelyPlaces(year, cellIds, width);
  const perBlock = width / BLOCK_COLS;
  const blockOf = new Uint32Array(cellIds.length);
  const inBlock = new Float64Array(BLOCK_COLS * BLOCK_ROWS); // people who take part
  const inPlaces = new Float64Array(BLOCK_COLS * BLOCK_ROWS); // the ones already at likely places
  for (let i = 0; i < blockOf.length; i++) {
    const row = Math.floor(cellIds[i] / width);
    const block = Math.floor(row / perBlock) * BLOCK_COLS + Math.floor((cellIds[i] - row * width) / perBlock);
    const taking = people[i] * (1 - mapped[i]);
    blockOf[i] = block;
    inBlock[block] += taking;
    inPlaces[block] += taking * likely[i];
  }

  // What draws people to a block: its likely places, more so in richer country.
  const draw = new Float64Array(inBlock.length);
  for (let block = 0; block < draw.length; block++) {
    if (inPlaces[block] === 0) continue;
    const density = inBlock[block] / Math.cos(latOf(Math.floor(block / BLOCK_COLS)) * RADIANS);
    draw[block] = inPlaces[block] * density ** (TABLE.density_power - 1);
  }

  // Each block's leavers are shared among the blocks within reach by draw × nearness. The second pair of sums runs in the
  // opposite order to the first, so both use the same nearness between any two blocks and nobody is lost.
  const drawWithinReach = sumAcross(sumDown(draw));
  const leaversPerDraw = new Float64Array(inBlock.length);
  for (let block = 0; block < draw.length; block++) {
    if (drawWithinReach[block] > 0) leaversPerDraw[block] = (PEOPLE_IN_CORES * inBlock[block]) / drawWithinReach[block];
  }
  const arriving = sumDown(sumAcross(leaversPerDraw));

  const factors = new Float64Array(blockOf.length);
  for (let i = 0; i < factors.length; i++) {
    const block = blockOf[i];
    const stay = drawWithinReach[block] > 0 ? 1 - PEOPLE_IN_CORES : 1;
    const arrive = inPlaces[block] > 0 ? (arriving[block] * draw[block] * likely[i]) / inPlaces[block] : 0;
    factors[i] = 1 + strength * (1 - mapped[i]) * (stay + arrive - 1);
  }
  return factors;
}
