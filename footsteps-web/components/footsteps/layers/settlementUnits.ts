// The settlement model's groups: each cell's people as the bands, camps, villages and towns drawn on the map. One step per question,
// each with its own test (settlementUnits.test.ts), run in this order by `buildSettlementUnits`:
//
//   countGroups   how many groups each cell holds, from its kind and its place's mix of recorded societies (`mixFinder`)
//   leaveOut      which cells are left out, and why: modelled ice or past water leaves them no usable ground
//   drawGroups    each group's analog society, relative size and way of moving
//   sharePeople   the cell's people over its groups, by those sizes
//   placeGroups   where each group goes: ranked spots, a farming layout, the cell's centre, or invented places without ranked sites
//
// settlementUnits.pin.test.ts holds every number of the result.
import type { GridData } from '../hooks/gridData';
import { UnitKind, KIND_OF_WAY, groupSize, type Units, type UnitKindValue } from './units';
import type { WayOfLifeValue } from '@/lib/waysOfLife';
import { rng } from '@/lib/rng';
import { cellDraw } from '@/lib/fires';
import { foragerUsesClimate, layoutOfPattern, profileAt, type Layout, type SettlementCatalog, type SettlementComponent } from '@/lib/settlements';
import { rasterWorldAt } from '@/lib/worldAt';
import { CAUSE_ICE, CAUSE_WATER, sitesAt, type SiteRanker } from './siteRanking';
import { DISPERSE_POOL, layGroups } from './settlementLayout';
import { NO_SOCIETY, type DwellingTable } from '@/lib/dwellings';
import { NO_EPOCHS, type Epochs } from '@/lib/pastWater';

// By UnitKind: band, village, glow, camp. A cell has 32 ids; each kind's start where the last one's end, so no two groups share one.
const FIRST_SLOT = [0, 20, 24, 25];
const MOST_GROUPS = [20, 4, 1, 4];
const IDS_PER_CELL = 32;
const MOST_IN_A_CELL = Math.max(...MOST_GROUPS);

// A cell's random streams, seeded by its id alone, so its groups are the same every year. They are separate so that a draw added to one
// step cannot shift another's. Within a stream the order of the draws is part of the map: each draw takes the next number, so one
// added, dropped or moved gives every later draw of the cell another number, and its groups other sizes, analogs or places.
// The first stream, one draw for whether a thin cell holds a group, is shared with the far-out fires (lib/fires.ts `cellDraw`).
/** Two draws a group, group by group: its analog, then its size (`drawGroups`). */
const analogDraws = (cellId: number) => rng(cellId * 2654435761);
/** Four draws for the cell's two clusters (x, y, x, y), then two a group, x then y (`placeAnywhere`). */
const placeDraws = (cellId: number) => rng(cellId * 2246822519 + 7);

/** How many groups a cell of `people` holds when a typical group there is `size` people. Groups follow the people: a cell with too
 * few for one group holds a whole one with probability people / size (a band's range covers many 5′ cells), so counts over an
 * area are right without a floor per cell. The draw is the cell's own, the same every year: more people only ever adds the group,
 * and no neighbour can move it. Until 2026-12-25 every populated cell got a group, which drew 3.9 million people at the glacial
 * maximum as an even carpet of 1.26 million "groups" of about 3. */
export function groupsIn(cellId: number, kind: UnitKindValue, people: number, size: number): number {
  if (kind === UnitKind.Glow) return 1; // a town's glow is the cell
  if (people < size) return cellDraw(cellId) < people / size ? 1 : 0;
  return Math.min(MOST_GROUPS[kind], Math.max(1, Math.round(people / size)));
}

/** What is recorded of a place's way of life: the societies its groups are drawn from, their total weight, and a typical group's people. */
export type Mix = { components: SettlementComponent[]; weight: number; size: number };

/** Climate-matched profiles vary per 0.5° habitat cell, regional ones per 5° box. */
const CLIMATE_DEG = 0.5;
const REGION_DEG = 5;

/** Looks up the mix of a cell, worked out once per box and way of life. */
export function mixFinder(data: GridData, catalog: SettlementCatalog, year: number, habitat: Uint8ClampedArray | null) {
  // Keyed by a number (block row, column, way), not a string: this runs for every cell of a year (hundreds of thousands).
  const mixes = new Map<number, Mix>();
  return (i: number): Mix => {
    const way = data.ways[i] as WayOfLifeValue;
    const lon = data.positions[i * 2];
    const lat = data.positions[i * 2 + 1];
    const deg = habitat && foragerUsesClimate(catalog, lon, lat, way, year) ? CLIMATE_DEG : REGION_DEG;
    const key = ((Math.floor((90 - lat) / deg) * 1024 + Math.floor((lon + 180) / deg)) * 64 + way) * 2 + (deg === REGION_DEG ? 1 : 0);
    let mix = mixes.get(key);
    if (!mix) {
      const { components } = profileAt(catalog, lon, lat, way, year, habitat);
      const weight = components.reduce((sum, c) => sum + c.weight, 0);
      const size = weight ? components.reduce((sum, c) => sum + c.size * c.weight, 0) / weight : groupSize(KIND_OF_WAY[way]);
      mix = { components, weight, size };
      mixes.set(key, mix);
    }
    return mix;
  };
}

/** Per cell: its kind, how many groups it holds, and the mix they are drawn from (none where nobody lives). */
export type CellGroups = { kinds: Uint8Array; counts: Uint8Array; mixes: (Mix | undefined)[] };

/** Step 1: how many groups each cell holds. */
export function countGroups(data: GridData, mixOf: (i: number) => Mix): CellGroups {
  const kinds = new Uint8Array(data.length);
  const counts = new Uint8Array(data.length);
  const mixes: (Mix | undefined)[] = new Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const kind = KIND_OF_WAY[data.ways[i] as WayOfLifeValue];
    kinds[i] = kind;
    if (data.people[i] <= 0) continue;
    const mix = mixOf(i);
    mixes[i] = mix;
    counts[i] = groupsIn(data.cellIds[i], kind, data.people[i], mix.size);
  }
  return { kinds, counts, mixes };
}

/** The ranker bound to the year (siteRanking.ts `sitesAt`). */
export type YearSites = ReturnType<typeof sitesAt>;

/** Step 2: empties (in `counts`) the cells that modelled past water or ice leaves with no usable ground, and says what they held: their
 * people stay in the year's totals, their groups are not drawn. By cause too: a cell under both ice and modelled water counts in each,
 * so each note says only what its own layer did. */
export function leaveOut(data: GridData, counts: Uint8Array, here: YearSites) {
  const all = { groups: 0, people: 0 };
  const ice = { groups: 0, people: 0 };
  const water = { groups: 0, people: 0 };
  for (let i = 0; i < data.length; i++) {
    if (data.people[i] <= 0 || !here.excluded(data.cellIds[i])) continue;
    const { unresolved, cause = 0 } = here.spotsFor(data.cellIds[i], 1);
    if (!unresolved) continue;
    for (const tally of [all, cause & CAUSE_ICE ? ice : null, cause & CAUSE_WATER ? water : null]) {
      if (!tally) continue;
      tally.groups += counts[i];
      tally.people += data.people[i];
    }
    counts[i] = 0;
  }
  return { ...all, ice, water };
}

/** What is drawn for each of a cell's groups. `layouts` is as long as the cell has groups; the rest may be longer. */
export type Drawn = { layouts: Layout[]; sizes: Float64Array; mobility: Float64Array; societies: Uint16Array };
export const drawnFor = (groups: number): Drawn => ({
  layouts: [], sizes: new Float64Array(groups), mobility: new Float64Array(groups), societies: new Uint16Array(groups),
});

// Group sizes have a long tail, a Pareto one cut off at this many times the analog's own size. An assumed shape.
const TAIL_EXPONENT = -0.8;
const TAIL_MOST = 8;
const MONTHLY = 12; // moves a year that count as always on the move
const AGGREGATION_MOBILITY = 0.1;
const UNKNOWN_MOBILITY = 0.5;

/** How much a group moves, 0 (settled) to 1, from what is recorded of its analog. No analog: settled. */
function mobilityOf(analog: SettlementComponent | undefined): number {
  if (!analog || analog.mode === 'settled') return 0;
  if (analog.mode === 'aggregation') return AGGREGATION_MOBILITY;
  return analog.moves !== null && analog.moves !== undefined ? Math.min(1, analog.moves / MONTHLY) : UNKNOWN_MOBILITY;
}

/** Step 3: each group's analog society, drawn by the mix's weights, and from it the group's relative size, how it moves and its farming
 * layout. Writes `into`, which the next cell reuses. */
export function drawGroups(cellId: number, count: number, mix: Mix, dwellings: DwellingTable | null | undefined, into: Drawn): Drawn {
  const draw = analogDraws(cellId);
  into.layouts.length = count;
  for (let c = 0; c < count; c++) {
    let target = draw() * mix.weight;
    const analog = mix.components.find((item) => (target -= item.weight) <= 0);
    into.layouts[c] = layoutOfPattern(analog?.pattern ?? null);
    into.societies[c] = (analog && dwellings?.index.get(analog.society)) ?? NO_SOCIETY;
    into.sizes[c] = (analog?.size ?? 1) * Math.min(TAIL_MOST, (1 - draw()) ** TAIL_EXPONENT);
    into.mobility[c] = mobilityOf(analog);
  }
  return into;
}

/** Step 4: `total` people over `count` groups in proportion to `sizes`, into `people` from `first` on. The last group takes what the
 * others, as rounded in the array, leave, so a cell keeps its count. */
export function sharePeople(total: number, sizes: Float64Array, count: number, people: Float32Array, first: number) {
  let sum = 0;
  for (let c = 0; c < count; c++) sum += sizes[c];
  let assigned = 0;
  const last = count - 1;
  for (let c = 0; c < last; c++) {
    people[first + c] = total * sizes[c] / sum;
    assigned += people[first + c];
  }
  people[first + last] = Math.max(0, total - assigned);
}

/** One cell's groups as the placing step needs them: the cell's centre and width in degrees, and a layout per group. */
export type Placing = { cellId: number; kind: UnitKindValue; lon: number; lat: number; cellDeg: number; layouts: readonly Layout[] };

const laidInto = { x: new Float64Array(MOST_IN_A_CELL), y: new Float64Array(MOST_IN_A_CELL) }; // layGroups' scratch

/** Step 5: where each group goes, lon and lat into `positions` from group `first` on. A town's glow is its cell, so it keeps to the
 * centre unless that is under water. */
export function placeGroups(cell: Placing, here: YearSites | null, positions: Float32Array, first: number) {
  if (cell.kind === UnitKind.Glow && !here?.isWet(cell.cellId, 0, 0)) {
    positions[first * 2] = cell.lon;
    positions[first * 2 + 1] = cell.lat;
  } else if (here) placeOnSpots(cell, here, positions, first);
  else placeAnywhere(cell, positions, first);
}

/** On the cell's ranked spots. Only farmers have a layout: bands and camps keep one ranked spot each (every group 'nucleated' is
 * exactly that). */
function placeOnSpots({ cellId, kind, lon, lat, cellDeg, layouts }: Placing, here: YearSites, positions: Float32Array, first: number) {
  const count = layouts.length;
  const farm = kind === UnitKind.Village;
  const spots = here.spotsFor(cellId, farm ? Math.max(count, DISPERSE_POOL) : count);
  const at = farm ? layGroups(layouts, spots, (x, y) => here.isWet(cellId, x, y), cellId, laidInto) : spots;
  for (let c = 0; c < count; c++) {
    // More groups than dry spots stack on the dry ones, never in the sea (layGroups has already done so).
    const s = farm ? c : spots.dry ? c % spots.dry : 0;
    positions[(first + c) * 2] = lon + at.x[s] * cellDeg;
    positions[(first + c) * 2 + 1] = lat + at.y[s] * cellDeg;
  }
}

// Invented places: groups by turns in two clusters, whose centres lie in the middle CLUSTER_SPREAD of the cell and whose groups lie
// within GROUP_SPREAD of it, all drawn in a little from the cell's edges.
const CLUSTER_SPREAD = 0.65;
const GROUP_SPREAD = 0.3;
const INSET = 0.9;

/** Without ranked sites: invented positions that ignore land and water. */
function placeAnywhere({ cellId, lon, lat, cellDeg, layouts }: Placing, positions: Float32Array, first: number) {
  const draw = placeDraws(cellId);
  const clusters = [draw() - 0.5, draw() - 0.5, draw() - 0.5, draw() - 0.5];
  for (let c = 0; c < layouts.length; c++) {
    const cluster = (c % 2) * 2;
    positions[(first + c) * 2] = lon + (clusters[cluster] * CLUSTER_SPREAD + (draw() - 0.5) * GROUP_SPREAD) * cellDeg * INSET;
    positions[(first + c) * 2 + 1] = lat + (clusters[cluster + 1] * CLUSTER_SPREAD + (draw() - 0.5) * GROUP_SPREAD) * cellDeg * INSET;
  }
}

/** Bounded, deterministic long-tail allocations. Shares represent people assigned
 * to a group, not a census of a real settlement. A cell with at least one group's people keeps its exact count; thinner cells hold
 * a whole group or none (`groupsIn`), which keeps the count over an area, not per cell.
 * Fixed positions and existing ID slots preserve the year morph's contract.
 * With `sites`, a cell's groups sit on its ranked spots (siteRanking.ts: flat, near fresh water, near the year's coast, never in
 * the sea), and a farming cell's groups follow the settlement pattern of the analog each was drawn from (settlementLayout.ts:
 * scattered farmsteads, a tight hamlet, or villages apart); without `sites`, at invented positions that ignore land and water. `epochs`: the
 * exclusions the ranker was loaded with that hold this year (lib/worldAt.ts `exclusionsAt`); the year's raster world says the rest. */
export function buildSettlementUnits(
  data: GridData, catalog: SettlementCatalog, year: number, habitat: Uint8ClampedArray | null, sites?: SiteRanker | null,
  dwellings?: DwellingTable | null,
  epochs: Epochs = NO_EPOCHS,
): Units {
  const here = sites ? sitesAt(sites, rasterWorldAt(year, epochs)) : null;
  const { kinds, counts, mixes } = countGroups(data, mixFinder(data, catalog, year, habitat));
  const nothing = { groups: 0, people: 0 };
  const unresolved = here && epochs.length ? leaveOut(data, counts, here) : { ...nothing, ice: { ...nothing }, water: { ...nothing } };
  let total = 0;
  for (let i = 0; i < data.length; i++) total += counts[i];

  const positions = new Float32Array(total * 2);
  const people = new Float32Array(total);
  const kindOf = new Uint8Array(total);
  const ids = new Uint32Array(total);
  const mobility = new Float32Array(total);
  const society = new Uint16Array(total);
  const byKind: Units['counts'] = [0, 0, 0, 0];
  const drawn = drawnFor(MOST_IN_A_CELL);
  const cell: Placing = { cellId: 0, kind: UnitKind.Band, lon: 0, lat: 0, cellDeg: data.cellDeg, layouts: drawn.layouts };
  let first = 0; // the cell's first group in the arrays
  for (let i = 0; i < data.length; i++) {
    const count = counts[i];
    if (!count) continue;
    const cellId = data.cellIds[i];
    const kind = kinds[i] as UnitKindValue;
    const mix = mixes[i]!; // a cell with groups has people, so a mix
    drawGroups(cellId, count, mix, dwellings, drawn);
    // A thin cell's one group is a whole group, not the cell's few people.
    sharePeople(kind === UnitKind.Glow ? data.people[i] : Math.max(data.people[i], mix.size), drawn.sizes, count, people, first);
    cell.cellId = cellId;
    cell.kind = kind;
    cell.lon = data.positions[i * 2];
    cell.lat = data.positions[i * 2 + 1];
    placeGroups(cell, here, positions, first);
    for (let c = 0; c < count; c++) {
      kindOf[first + c] = kind;
      mobility[first + c] = drawn.mobility[c];
      society[first + c] = drawn.societies[c];
      ids[first + c] = cellId * IDS_PER_CELL + FIRST_SLOT[kind] + c;
    }
    byKind[kind] += count;
    first += count;
  }
  return { length: total, positions, people, kind: kindOf, ids, counts: byKind, mobility, society, ...(epochs.length ? { unresolved } : {}) };
}
