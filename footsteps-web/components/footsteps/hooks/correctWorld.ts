// The map's corrections to a year's population image, as named steps run in a fixed order (CORRECTION_STEPS). gridDataFrom
// (gridData.ts) decodes the image and hands it here; what comes out is what the map draws: people per 5′ cell and a way of life.
//
//   unsettled          islands before their first settlers and ice-age abandonments are emptied, thinning toward the latter (lib/firstSettlement.ts)
//   missingIslands     islands HYDE leaves empty get a rough count (lib/missingIslands.ts), HYDE's grid only
//   spread             a source cell's people go to its drawn 5′ cells: one to one for HYDE, a 0.5° block's land sub-cells for the
//                      forager model (landSubcells.ts), or an equal share of the block without the terrain
//   regionTotals       regions whose HYDE total moves toward a published figure (lib/regionTotals.ts), HYDE's grid only, measured
//                      on the image after the steps above
//   continentalShares  continental totals across the hand-over to HYDE, 13,000-4,000 BCE (lib/holoceneShares.ts)
//   coreAreas          ice age people gathered: in mapped Europe into the areas where most camps are found (lib/coreAreas.ts),
//                      elsewhere at likely places (lib/likelyPlaces.ts); modelled years only, totals unchanged
//   classify           each cell's way of life (lib/waysOfLife.ts `waysIn`) from its people, HYDE land use, what had arrived there
//                      (nothing before 10,000 BCE), towns begun and farmer islands
//   renormalise        the world total back to the image's own after the continental shares
//
// Classification reads the people after the continental shares and before the renormalisation: one world-wide constant, near 1
// on the images the shares were fitted on, that keeps each image's own world total (the climate-adjusted spread's too). It can
// only matter 13,000-4,000 BCE, for cells near a classification line (research 0030). The Python port (footstep-generator/world_corrections.py, the person cards' atlas) runs the
// same steps in the same order, and does the same; lib/worldCorrectionsCheck.test.ts exports this pipeline's output on small
// synthetic worlds, and footstep-generator/tests/test_world_corrections.py compares the port with it cell for cell.
import { yearSource } from '@/lib/provenance';
import { waysIn } from '@/lib/waysOfLife';
import { MIN_WORLD_WIDTH, abandonmentShares, unsettledCells } from '@/lib/firstSettlement';
import { MISSING_ISLANDS, islandCells, islandPeopleAt } from '@/lib/missingIslands';
import { shareFactors } from '@/lib/holoceneShares';
import { coreAreaFactors, studiedShares } from '@/lib/coreAreas';
import { likelyPlaceFactors } from '@/lib/likelyPlaces';
import { mergedScales, regionScales } from '@/lib/regionTotals';
import { seaLevelAt } from '@/lib/climate';
import { levelToPeople, peopleToLevel } from '@/lib/peopleLevels';
import { landSubcells, type TerrainSea } from './landSubcells';
import type { GridData, Pixels } from './gridData';

/** HYDE's grid: 4320 × 2160 5′ cells. Every year is drawn on it; the forager model's 0.5° images are 6 × 6 blocks of it. */
export const HYDE_WIDTH = 4320;

const isModelled = (year: number) => yearSource(year) === 'model';

/** The source image's cells, as the steps before `spread` change them. */
type Source = {
  /** Width and height of the image; each source cell is `scale` × `scale` drawn cells. */
  width: number;
  height: number;
  scale: number;
  /** Level of each source cell (lib/peopleLevels.ts), 0 = empty. */
  levels: Uint16Array;
};

/** The drawn 5′ cells, from `spread` on, in ascending cell order. */
type Cells = {
  length: number;
  positions: Float32Array; // centre lon, lat
  cellIds: Uint32Array; // row * width + col on the drawn grid
  /** People of each cell at full precision: the steps multiply these; the map draws them rounded to float32. */
  exact: Float64Array;
  ways: Uint8Array;
  cellDeg: number;
  seaBlocks: number;
};

/** One year on its way through the steps. */
export type WorldInProgress = {
  year: number;
  source: Source;
  /** Drawn grid: `source.width * scale` × `source.height * scale`. */
  width: number;
  height: number;
  /** HYDE land use, the drawn grid's size, or null (a modelled year, a missing file, a bad size). */
  landUse: Pixels | null;
  /** The baked terrain for a modelled year's land sub-cells, or null. */
  sea: TerrainSea | null;
  /** Set by `spread`. */
  cells: Cells | null;
  /** The world total before the continental shares, set when they apply: `renormalise` keeps it. */
  totalBeforeShares: number | null;
  /** The world total as drawn, set by `renormalise` when it applies; otherwise the sum of the drawn people. */
  total: number | null;
};

export type CorrectionStep = { readonly name: string; readonly run: (world: WorldInProgress) => void };

function drawnCells(world: WorldInProgress, step: string): Cells {
  if (!world.cells) throw new Error(`${step} runs on the drawn cells: run 'spread' first`);
  return world.cells;
}

/** Source cell of a drawn cell. */
function sourceCell(world: WorldInProgress, cellId: number): number {
  const { scale, width } = world.source;
  const row = Math.floor(cellId / world.width);
  const col = cellId - row * world.width;
  return Math.floor(row / scale) * width + Math.floor(col / scale);
}

// --- the steps, in order --------------------------------------------------------------------------------------------------

/** Islands HYDE peoples before anyone reached them (Iceland, the Canaries, Galápagos...) and regions left at the glacial maximum
 * stay empty, the latter with people thinning out toward them (lib/firstSettlement.ts). */
function emptyUnsettled(world: WorldInProgress): void {
  const { width, height, levels } = world.source;
  if (width < MIN_WORLD_WIDTH) return;
  const unsettled = unsettledCells(world.year, width, height);
  if (!unsettled) return;
  const shares = abandonmentShares(world.year, width, height);
  for (let i = 0; i < levels.length; i++) {
    if (unsettled[i]) levels[i] = 0;
    else if (shares && levels[i] && shares[i] < 1) levels[i] = peopleToLevel(levelToPeople(levels[i]) * shares[i]); // stored as the image stores people
  }
}

/** Islands HYDE leaves empty though people lived there (Tahiti, the Marquesas, Rapa Nui, the Azores): a rough count spread over
 * their cells, only where the image has none (lib/missingIslands.ts). HYDE's grid only. */
function fillMissingIslands(world: WorldInProgress): void {
  const { width, levels } = world.source;
  if (width !== HYDE_WIDTH) return;
  for (const island of MISSING_ISLANDS) {
    const n = islandPeopleAt(island, world.year);
    const cells = islandCells(island, width);
    if (!(n >= 1) || cells.some((c) => levels[c])) continue;
    const level = peopleToLevel(n / cells.length); // stored as the image stores people
    for (const c of cells) levels[c] = level;
  }
}

/** Level of a cell holding 1/`parts` of the people at `level`; never 0 (0 means empty). */
function sharedLevel(level: number, parts: number) {
  if (level === 0 || parts === 1) return level;
  return peopleToLevel(levelToPeople(level) / parts);
}

/** The drawn 5′ cells. A modelled block's people go only to its land sub-cells at the year's sea level when the terrain is given,
 * so block totals are exact and nobody starts in the sea; a block that is all sea at that level keeps them on every sub-cell
 * (`seaBlocks` counts those). Without the terrain each sub-cell takes an equal share, rounded to a level. */
function spread(world: WorldInProgress): void {
  const { year, source, width: w, height: h } = world;
  const { width: sw, scale, levels } = source;
  const parts = scale * scale;
  const mask = scale > 1 ? world.sea : null;
  const drop = Math.max(0, -seaLevelAt(year));
  const drawnLevels = new Uint16Array(levels.length);
  const slot = mask ? new Int32Array(levels.length).fill(-1) : null; // source cell → its row in `keeps`
  const keeps: Uint8Array[] = [];
  const counts: number[] = [];
  const scratch = new Uint8Array(parts);
  let occupied = 0;
  let seaBlocks = 0;
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    if (!level) continue;
    occupied++;
    if (mask && slot) {
      const { count, allSea } = landSubcells(mask, i % sw, Math.floor(i / sw), scale, w, drop, scratch);
      slot[i] = keeps.length;
      keeps.push(scratch.slice());
      counts.push(count);
      drawnLevels[i] = level;
      if (allSea) seaBlocks++;
    } else {
      drawnLevels[i] = sharedLevel(level, parts);
    }
  }

  const length = mask ? counts.reduce((a, b) => a + b, 0) : occupied * parts;
  const positions = new Float32Array(length * 2);
  const cellIds = new Uint32Array(length);
  const exact = new Float64Array(length);
  const cellDeg = 360 / w;
  let index = 0;
  for (let row = 0; row < h; row++) {
    const sourceRow = Math.floor(row / scale) * sw;
    for (let col = 0; col < w; col++) {
      const block = sourceRow + Math.floor(col / scale);
      const value = drawnLevels[block];
      if (!value) continue;
      if (slot) {
        const s = slot[block];
        if (!keeps[s][(row % scale) * scale + (col % scale)]) continue;
        exact[index] = levelToPeople(value) / counts[s];
      } else {
        exact[index] = levelToPeople(value);
      }
      positions[index * 2] = -180 + (col + 0.5) * cellDeg;
      positions[index * 2 + 1] = 90 - (row + 0.5) * cellDeg;
      cellIds[index] = row * w + col;
      index++;
    }
  }
  world.cells = { length, positions, cellIds, exact, ways: new Uint8Array(length), cellDeg, seaBlocks };
}

/** Regions whose HYDE total is moved toward a published figure (lib/regionTotals.ts: Australia 400-1788 CE, the Congo rainforest
 * 400-1400 CE, Samoa 1000 BCE-1300 CE...). HYDE's grid only, whose cells are the drawn cells one to one; measured on the image
 * after the steps above. */
function scaleRegionTotals(world: WorldInProgress): void {
  const cells = drawnCells(world, 'regionTotals');
  const { width, height, scale, levels } = world.source;
  if (width !== HYDE_WIDTH || scale !== 1) return;
  const regions = mergedScales(regionScales(world.year, width, height, (cell) => (levels[cell] ? levelToPeople(levels[cell]) : 0)));
  let next = 0; // both walks are in ascending cell order
  for (let i = 0; i < cells.length && next < regions.cells.length; i++) {
    const cell = cells.cellIds[i];
    while (next < regions.cells.length && regions.cells[next] < cell) next++;
    if (regions.cells[next] === cell) cells.exact[i] *= regions.factors[next];
  }
}

/** 13,000-4,000 BCE: each continent's total set by one multiplier per source cell (lib/holoceneShares.ts). */
function scaleContinentalShares(world: WorldInProgress): void {
  const cells = drawnCells(world, 'continentalShares');
  const factors = shareFactors(world.year, world.source.width, world.source.height);
  if (!factors) return;
  const { exact, cellIds } = cells;
  const oneToOne = world.source.scale === 1; // HYDE: a drawn cell is its source cell
  let before = 0;
  for (let i = 0; i < cells.length; i++) {
    before += exact[i];
    exact[i] *= factors[oneToOne ? cellIds[i] : sourceCell(world, cellIds[i])];
  }
  world.totalBeforeShares = before;
}

/** Ice age people gathered into the period's core areas in mapped Europe (lib/coreAreas.ts) and at likely places elsewhere
 * (lib/likelyPlaces.ts), totals unchanged. The forager model's years only: HYDE has its own spread. */
function gatherIntoCoreAreas(world: WorldInProgress): void {
  const cells = drawnCells(world, 'coreAreas');
  if (!isModelled(world.year) || world.source.width < MIN_WORLD_WIDTH) return;
  const { positions, exact, cellIds } = cells;
  // Both read the people as they were. A cell on the edge of mapped Europe takes part in each by its share.
  const elsewhere = likelyPlaceFactors(world.year, cellIds, world.width, exact, studiedShares(positions));
  const inEurope = coreAreaFactors(world.year, positions, exact);
  const factors = elsewhere ?? new Float64Array(cells.length).fill(1);
  inEurope?.cells.forEach((cell, k) => {
    factors[cell] += inEurope.factors[k] - 1;
  });
  for (let i = 0; i < cells.length; i++) exact[i] *= factors[i];
}

/** Each drawn cell's way of life (lib/waysOfLife.ts `waysIn`), from its people now and HYDE's land use. */
function classify(world: WorldInProgress): void {
  const { positions, cellIds, exact, ways, length } = drawnCells(world, 'classify');
  const land = world.landUse?.data ?? null;
  const wayOf = waysIn(world.year, world.width);
  for (let i = 0; i < length; i++) {
    const px = cellIds[i] * 4;
    ways[i] = wayOf(cellIds[i], positions[i * 2], positions[i * 2 + 1], exact[i], land ? land[px] / 255 : 0, land ? land[px + 1] / 255 : 0);
  }
}

/** The continental multipliers keep the world total of the image they were fitted on (HYDE's or the model's); scale back so any
 * other image read for the year (the climate-adjusted spread) keeps its own total too. */
function renormalise(world: WorldInProgress): void {
  const cells = drawnCells(world, 'renormalise');
  const before = world.totalBeforeShares;
  if (before === null) return;
  const { exact } = cells;
  let after = 0;
  for (let i = 0; i < cells.length; i++) after += exact[i];
  if (!(after > 0)) return;
  const keep = before / after;
  // As drawn: the float32 people, scaled.
  for (let i = 0; i < cells.length; i++) exact[i] = Math.fround(Math.fround(exact[i]) * keep);
  world.total = before;
}

/** The corrections in the order they run. */
export const CORRECTION_STEPS: readonly CorrectionStep[] = [
  { name: 'unsettled', run: emptyUnsettled },
  { name: 'missingIslands', run: fillMissingIslands },
  { name: 'spread', run: spread },
  { name: 'regionTotals', run: scaleRegionTotals },
  { name: 'continentalShares', run: scaleContinentalShares },
  { name: 'coreAreas', run: gatherIntoCoreAreas },
  { name: 'classify', run: classify },
  { name: 'renormalise', run: renormalise },
];

// --- the pipeline -----------------------------------------------------------------------------------------------------------

/** A year's decoded image, before any step. */
export function startWorld(year: number, { width: sw, height: sh, data: px }: Pixels, landUse: Pixels | null, sea: TerrainSea | null = null): WorldInProgress {
  const scale = isModelled(year) ? Math.round(HYDE_WIDTH / sw) : 1;
  const w = sw * scale;
  const h = sh * scale;
  // Land use shares the drawn cells; a different size is a bad file.
  const land = landUse?.width === w && landUse.height === h ? landUse : null;
  if (landUse && !land) console.warn(`[grid] land use ${year} is ${landUse.width}×${landUse.height}, expected ${w}×${h}`);
  const levels = new Uint16Array(sw * sh);
  for (let i = 0; i < levels.length; i++) levels[i] = (px[i * 4] << 8) | px[i * 4 + 1];
  return {
    year,
    source: { width: sw, height: sh, scale, levels },
    width: w,
    height: h,
    landUse: land,
    sea: scale > 1 ? sea : null,
    cells: null,
    totalBeforeShares: null,
    total: null,
  };
}

/** Run `steps` (default: all, in order) on a started world. */
export function runSteps(world: WorldInProgress, steps: readonly CorrectionStep[] = CORRECTION_STEPS): WorldInProgress {
  for (const step of steps) step.run(world);
  return world;
}

/** What the map draws, once every step has run. */
export function drawnWorld(world: WorldInProgress): GridData {
  const cells = drawnCells(world, 'drawnWorld');
  let total = 0;
  for (let i = 0; i < cells.length; i++) total += cells.exact[i];
  const { length, positions, cellIds, ways, cellDeg, seaBlocks } = cells;
  return { length, positions, people: Float32Array.from(cells.exact), cellIds, ways, cellDeg, total: world.total ?? total, seaBlocks };
}

/** A year's population image (and HYDE land use, the modelled years' terrain) corrected and classified: the cells the map draws. */
export function correctWorld(year: number, image: Pixels, landUse: Pixels | null, sea: TerrainSea | null = null): GridData {
  return drawnWorld(runSteps(startWorld(year, image, landUse, sea)));
}
