// Ice age core areas: where archaeologists find most of the camps of western and central Europe, period by period.
//
// The forager model spreads people smoothly by climate, so on its own it draws them evenly over a whole region. Camps were not
// even: 85% of the known sites of the glacial maximum lie in a few areas that make up about a tenth of the land (research 0034).
// This moves the model's people into those areas, keeping their number: `people_in_cores` of the region's people go to the
// period's core areas and the rest stay thinly around them. The areas change with the climate: each period has its own, and
// between two periods they cross-fade.
//
// The outlines and dates are coreAreas.json (footstep-generator/core_areas.py; University of Cologne, CRC 806, CC BY). They cover
// western and central Europe only; the rest of the world gathers at likely places (lib/likelyPlaces.ts). How it works: docs/ops/core-areas.md.
// The Python port is `core_area_factors` in footstep-generator/world_corrections.py.
import table from './coreAreas.json';

type Period = { id: string; name: string; bp: number[]; hold: number[]; areas: string[] };

type Table = {
  source: string;
  people_in_cores: number;
  grid: { west: number; north: number; per_deg: number; width: number; height: number; levels: number };
  region: string[];
  periods: Period[];
};

const TABLE = table as Table;
const GRID = TABLE.grid;

export const CORE_AREAS_SOURCE = TABLE.source;

/** Share of a region's people who gather; the rest stay thinly around. */
export const PEOPLE_IN_CORES = TABLE.people_in_cores;

const PRESENT = 1950; // "before present" counts back from 1950 CE
const FIRST_LEVEL = 'A'.charCodeAt(0); // '.' is 0, 'A' is 1 (core_areas.py `encode`)

// HYDE takes over in 10,000 BCE with its own spread of people, so the gathering loosens over the four thousand years before it
// and the two meet without a jump (choice). The first areas also serve the few thousand years before them.
const LOOSENS_FROM = -14000;
const GONE_BY = -10000;

/** How strongly people are gathered in a year: 1 is fully, 0 not at all. */
export function gatheringStrength(year: number): number {
  return Math.min(1, Math.max(0, (GONE_BY - year) / (GONE_BY - LOOSENS_FROM)));
}

/** Weight of each period's areas in a year, summing to 1: one period while it holds, two while they cross-fade. */
export function periodWeights(year: number): number[] {
  const bp = PRESENT - year;
  const { periods } = TABLE;
  const weights = periods.map(() => 0);
  const next = periods.findIndex((period) => bp >= period.hold[1]); // the first period not yet over
  if (next < 0) {
    weights[periods.length - 1] = 1;
  } else if (next === 0 || bp <= periods[next].hold[0]) {
    weights[next] = 1;
  } else {
    const [previousEnd, nextStart] = [periods[next - 1].hold[1], periods[next].hold[0]];
    weights[next] = (previousEnd - bp) / (previousEnd - nextStart);
    weights[next - 1] = 1 - weights[next];
  }
  return weights;
}

export const PERIOD_IDS: readonly string[] = TABLE.periods.map((period) => period.id);

/** Run-length rows to weights 0..1, row 0 = north. */
function decode(rows: string[]): Float64Array {
  const out = new Float64Array(GRID.width * GRID.height);
  let cell = 0;
  for (const row of rows) {
    for (const [, count, letter] of row.matchAll(/(\d+)([.A-Z])/g)) {
      const level = letter === '.' ? 0 : letter.charCodeAt(0) - FIRST_LEVEL + 1;
      out.fill(level / GRID.levels, cell, cell + Number(count));
      cell += Number(count);
    }
  }
  return out;
}

const decoded = new Map<string[], Float64Array>();

function weightsOf(rows: string[]): Float64Array {
  let weights = decoded.get(rows);
  if (!weights) decoded.set(rows, (weights = decode(rows)));
  return weights;
}

const OUTSIDE = -1;

/** Index of the table's cell holding a point, or -1 outside its grid. */
function tableCell(lon: number, lat: number): number {
  const col = Math.floor((lon - GRID.west) * GRID.per_deg);
  const row = Math.floor((GRID.north - lat) * GRID.per_deg);
  if (col < 0 || col >= GRID.width || row < 0 || row >= GRID.height) return OUTSIDE;
  return row * GRID.width + col;
}

/** Whether a point is in the studied region (1), outside it (0), or on its soft edge. */
export function studiedAt(lon: number, lat: number): number {
  const cell = tableCell(lon, lat);
  return cell === OUTSIDE ? 0 : weightsOf(TABLE.region)[cell];
}

/** `studiedAt` for many points: centres in `positions` as lon, lat pairs. */
export function studiedShares(positions: ArrayLike<number>): Float64Array {
  const region = weightsOf(TABLE.region);
  const out = new Float64Array(positions.length / 2);
  for (let i = 0; i < out.length; i++) {
    const cell = tableCell(positions[i * 2], positions[i * 2 + 1]);
    if (cell !== OUTSIDE) out[i] = region[cell];
  }
  return out;
}

/** How much of a point lies in a period's core areas, 0..1. */
export function inCoreAreaAt(lon: number, lat: number, periodId: string): number {
  const period = TABLE.periods.find((p) => p.id === periodId);
  const cell = tableCell(lon, lat);
  return !period || cell === OUTSIDE ? 0 : weightsOf(period.areas)[cell];
}

/** The multipliers that gather `people` (per cell, centres in `positions` as lon, lat pairs) into the year's core areas, as the
 * cells they apply to and one factor each; null when nothing changes. The people of the region keep their total. */
export function coreAreaFactors(
  year: number,
  positions: ArrayLike<number>,
  people: ArrayLike<number>,
): { cells: number[]; factors: Float64Array } | null {
  const strength = gatheringStrength(year);
  if (strength === 0) return null;

  // The region's cells, and its people weighted by how far each cell is in the region.
  const region = weightsOf(TABLE.region);
  const cells: number[] = [];
  const at: number[] = []; // each one's cell in the table
  let total = 0;
  for (let i = 0; i < people.length; i++) {
    const cell = tableCell(positions[i * 2], positions[i * 2 + 1]);
    if (cell === OUTSIDE || region[cell] === 0) continue;
    cells.push(i);
    at.push(cell);
    total += people[i] * region[cell];
  }
  if (!(total > 0)) return null;

  // What each cell's people are multiplied by at full strength, blended over the year's periods.
  const gathered = new Float64Array(cells.length);
  const shareInside = PEOPLE_IN_CORES;
  periodWeights(year).forEach((weight, index) => {
    if (weight === 0) return;
    const areas = weightsOf(TABLE.periods[index].areas);
    let inside = 0;
    for (let k = 0; k < cells.length; k++) inside += people[cells[k]] * region[at[k]] * areas[at[k]];
    const outside = total - inside;
    // Nobody to gather in, or nobody left out: this period changes nothing.
    const applies = inside > 0 && outside > 0;
    const insideFactor = applies ? (shareInside * total) / inside : 1;
    const outsideFactor = applies ? ((1 - shareInside) * total) / outside : 1;
    for (let k = 0; k < cells.length; k++) {
      const area = areas[at[k]];
      gathered[k] += weight * (insideFactor * area + outsideFactor * (1 - area));
    }
  });

  const factors = gathered.map((factor, k) => 1 + strength * region[at[k]] * (factor - 1));
  return { cells, factors };
}
