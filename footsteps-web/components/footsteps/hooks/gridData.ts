import { buildUnits, type Units } from '../layers/units';
import { cellsInRegion, type Region } from './unitRegion';
import { HYDE_GRID_VERSION, MODELLED_GRID_VERSION } from '@/lib/constants';
import { yearSource } from '@/lib/provenance';
import { classifyCell, URBAN_MIN_CELL } from '@/lib/waysOfLife';
import { citiesBy } from '@/lib/firstCities';
import { CROPS, HERDS, domesticatesBits, gateEra } from '@/lib/domesticatesGate';
import { unsettledCells } from '@/lib/firstSettlement';
import { farmerSettledCells } from '@/lib/farmerIslands';
import { MISSING_ISLANDS, islandCells, islandPeopleAt } from '@/lib/missingIslands';
import { allocateCities, loadSettlementCatalog, type AllocatedCity, type SettlementCatalog } from '@/lib/settlements';
import { buildSettlementUnits } from '../layers/settlementUnits';
import { loadDwellings, type DwellingTable } from '@/lib/dwellings';
import { createSiteRanker, type SiteRanker, type SiteTerrain } from '../layers/siteRanking';
import { habitatStep, habitatUrl } from '@/lib/habitat';
import { seaLevelAt } from '@/lib/climate';
import { loadPastWater, NO_EPOCHS, pastWaterEpochs, type Epochs, type PastWaterLayers } from '@/lib/pastWater';
import { iceIds, iceLayers, loadIceAt, type IceLayers } from '@/lib/iceSheets';
import { landSubcells, type TerrainSea } from './landSubcells';
import { adjustedGridUrl, adjustedSpreadYear, spreadTotalOk } from '@/lib/adjustedSpread';
import { shareFactors } from '@/lib/holoceneShares';
import { mergedScales, regionScales } from '@/lib/regionTotals';

// Both must match grid_image.py: level 0 is "no people", level q > 0 is
// expm1(q / LEVELS * log1p(MAX_PEOPLE)) people.
const MAX_PEOPLE = 5_000_000;
const LEVELS = 1023;
const LOG_MAX = Math.log1p(MAX_PEOPLE);
export type GridData = {
  length: number;
  positions: Float32Array;
  people: Float32Array;
  cellIds: Uint32Array; // row * width + col, stable across years
  ways: Uint8Array; // WayOfLife of each cell (lib/waysOfLife.ts), from HYDE land use
  cellDeg: number;
  total: number;
  /** Modelled years with a land mask: blocks that are all sea at the year's sea level, whose people stay on every sub-cell. */
  seaBlocks?: number;
  /** `?spread=1`: the cells came from the climate-adjusted image (lib/adjustedSpread.ts), not HYDE's. Absent means HYDE's or the model's. */
  adjusted?: true;
};

export type PointBuffers = {
  length: number;
  attributes: {
    getPosition: { value: Float32Array; size: 2 };
    getRadius: { value: Float32Array; size: 1 };
    getFillColor: { value: Uint8ClampedArray; size: 4 };
  };
};

export type YearGrid = {
  year: number;
  data: GridData;
  units: Pick<Units, 'length' | 'counts' | 'unresolved'>;
  gridPoints: PointBuffers;
  cities?: AllocatedCity[];
};
export type DecodedYearGrid = YearGrid & { units: Units };

/** HYDE images are 4320 × 2160 (5′ cells). The modelled pre-HYDE images are
 * 720 × 360 (0.5°); they are decoded as 6 × 6 blocks of 5′ cells so every year
 * shares one cell grid: unit ids and the year morph all
 * assume it. A block's people go to its land sub-cells (landSubcells.ts), equally. */
const HYDE_WIDTH = 4320;
const isModelled = (year: number) => yearSource(year) === 'model';

/** Level of a cell holding 1/`parts` of the people at `level`; never 0 (0 means empty). */
function sharedLevel(level: number, parts: number) {
  if (level === 0 || parts === 1) return level;
  const people = Math.expm1((level / LEVELS) * LOG_MAX) / parts;
  return Math.min(LEVELS, Math.max(1, Math.round((Math.log1p(people) / LOG_MAX) * LEVELS)));
}

export function gridUrl(year: number, adjusted = false) {
  if (adjusted) return adjustedGridUrl(year);
  return isModelled(year) ? `/grid/humans_${year}.webp?v=${MODELLED_GRID_VERSION}` : `/grid/humans_${year}.webp?v=${HYDE_GRID_VERSION}`;
}

/** HYDE land use for a year: same 4320 × 2160 cells; R = cropland share, G = grazing share
 * (0–255 = 0–1). Written by `grid_image.py --landuse` (docs/ops/grid-images.md). */
export function landUseUrl(year: number) {
  return `/grid/landuse_${year}.png?v=${HYDE_GRID_VERSION}`;
}

export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

/** Exact bytes of an encoded image: no colour conversion, no premultiplication. */
async function readPixels(url: string, label: string): Promise<Pixels> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  const bmp = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const { width, height } = bmp;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bmp.close();
    throw new Error('Grid decoder requires a 2D canvas');
  }
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
}

/** Land use is a refinement: without it (missing file, a modelled year) everyone is
 * classed by head count alone, so a failed fetch never loses the people. */
async function readLandUse(year: number): Promise<Pixels | null> {
  if (isModelled(year)) return null; // no land use before HYDE: the model has none
  try {
    return await readPixels(landUseUrl(year), `Land use ${year}`);
  } catch (error) {
    console.warn('[grid] no land use for', year, error);
    return null;
  }
}

function points(
  positions: Float32Array,
  radii: Float32Array,
  colors: Uint8ClampedArray,
): PointBuffers {
  return {
    length: radii.length,
    attributes: {
      getPosition: { value: positions, size: 2 },
      getRadius: { value: radii, size: 1 },
      getFillColor: { value: colors, size: 4 },
    },
  };
}

/** What the settlement model needs beside the year's cells. */
export type SettlementInputs = { catalog: SettlementCatalog; habitat: Uint8ClampedArray | null; sites?: SiteRanker | null; dwellings?: DwellingTable | null; epochs?: Epochs };
/** Everything read for one year, before any group is built. No `settlement`: even groups at invented spots. */
export type YearInputs = { year: number; data: GridData; settlement?: SettlementInputs };

/** The year's groups: of every cell, or with `region` only of the cells in it. A region's groups are the same ones the whole
 * map gives those cells (`cellsInRegion`); cities still draw their people from the whole map first. */
export function yearUnits({ year, data, settlement }: YearInputs, region?: Region): { units: Units; cities?: AllocatedCity[] } {
  const allocation = settlement ? allocateCities(data, settlement.catalog.cities, year) : null;
  const all = allocation?.residual ?? data;
  const cells = region ? cellsInRegion(all, region) : all;
  const units = settlement
    ? buildSettlementUnits(cells, settlement.catalog, year, settlement.habitat, settlement.sites, settlement.dwellings, settlement.epochs ?? NO_EPOCHS)
    : buildUnits(cells.cellIds, cells.positions, cells.people, cells.cellDeg, cells.ways);
  return { units, ...(allocation ? { cities: allocation.cities } : {}) };
}

/** Prepare every CPU-derived render attribute once, off the UI thread. */
export function prepareYearGrid(year: number, data: GridData, settlement?: SettlementInputs): DecodedYearGrid {
  const { units, cities } = yearUnits({ year, data, settlement });
  const gridRadii = new Float32Array(data.length);
  const gridColors = new Uint8ClampedArray(data.length * 4);
  for (let i = 0; i < data.length; i++) {
    gridRadii[i] = Math.min(Math.sqrt(data.people[i]) * 30, 25_000);
    const t = Math.min(Math.log1p(data.people[i]) / Math.log1p(1_000_000), 1);
    gridColors.set([0, 220, 255, Math.round(12 + 243 * t * t * t)], i * 4);
  }
  return {
    year,
    data,
    units,
    gridPoints: points(data.positions, gridRadii, gridColors),
    ...(cities ? { cities } : {}),
  };
}

/** Read some channels of an image band by band, so a 2.5′ world image never exists as one 150 MB RGBA array. */
async function readChannels(url: string, label: string, channels: number[]): Promise<{ width: number; height: number; planes: Uint8Array[] }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  const bmp = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const { width, height } = bmp;
  const BAND = 256;
  const canvas = new OffscreenCanvas(width, BAND);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    bmp.close();
    throw new Error('Grid decoder requires a 2D canvas');
  }
  const planes = channels.map(() => new Uint8Array(width * height));
  for (let top = 0; top < height; top += BAND) {
    const rows = Math.min(BAND, height - top);
    ctx.clearRect(0, 0, width, BAND);
    ctx.drawImage(bmp, 0, top, width, rows, 0, 0, width, rows);
    const { data } = ctx.getImageData(0, 0, width, rows);
    for (let p = 0; p < width * rows; p++) channels.forEach((c, k) => { planes[k][top * width + p] = data[p * 4 + c]; });
  }
  bmp.close();
  return { width, height, planes };
}

/** The baked site terrain (docs/ops/site-terrain.md), read once per worker: it places groups under `?settlements=1` and, for every
 * modelled year, says which sub-cells of a 0.5° block are land. Without it modelled people are shared equally; a failed fetch never loses them. */
let siteTerrain: Promise<{ terrain: SiteTerrain; width: number; height: number } | null> | undefined;
function loadSiteTerrain() {
  if (!siteTerrain) {
    siteTerrain = readChannels('/sites/site_terrain.webp', 'Site terrain', [0, 1])
      .then((t) => {
        // Each HYDE cell must be a whole number of terrain pixels across; anything else is a bad file.
        if (t.width % HYDE_WIDTH !== 0 || t.height * 2 !== t.width) throw new Error(`site terrain is ${t.width}×${t.height}`);
        return { width: t.width, height: t.height, terrain: { width: t.width, height: t.height, depth: t.planes[0], packed: t.planes[1] } };
      })
      .catch((error) => {
        console.warn('[grid] no site terrain; modelled people are not kept off the sea, groups keep their old positions', error);
        siteTerrain = undefined;
        return null;
      });
  }
  return siteTerrain;
}

let waterDistance: Promise<{ width: number; height: number; planes: Uint8Array[] }> | undefined;
function loadWaterDistance() {
  if (!waterDistance) {
    waterDistance = readChannels('/water/water_distance.webp', 'Water distance', [0]);
    waterDistance.catch(() => (waterDistance = undefined));
  }
  return waterDistance;
}
/** Start reading the ranker's images early (decodeYearGrid), while the year's own image decodes; failures surface in loadSiteRanker. */
function warmSiteImages() {
  return Promise.all([loadSiteTerrain(), loadWaterDistance().catch(() => null)]);
}

/** The baked terrain and water-distance images behind group placement (siteRanking.ts). Without them groups keep the old
 * invented positions: a failed fetch never loses the people. One ranker per worker, so its per-cell cache outlives each year. */
const siteRankers = new Map<string, Promise<SiteRanker | null>>(); // per set of layers (`?pastwater=1`, `?ice=1`), so each keeps its own per-cell cache
function loadSiteRanker(pastWater: PastWaterLayers | null, ice: IceLayers | null = null): Promise<SiteRanker | null> {
  const key = `${pastWater !== null}|${ice !== null}`;
  let ranker = siteRankers.get(key);
  if (!ranker) {
    ranker = Promise.all([
      loadSiteTerrain(),
      loadWaterDistance(),
    ]).then(([t, w]) => {
      if (!t) return null;
      return createSiteRanker({
        terrain: t.terrain,
        water: { width: w.width, height: w.height, code: w.planes[0] },
        pastWater,
        ice,
      }, HYDE_WIDTH);
    }).catch((error) => {
      console.warn('[grid] no site terrain; groups keep their old positions', error);
      return null;
    });
    siteRankers.set(key, ranker);
  }
  return ranker;
}

/** The cells of one year from its decoded population image (and HYDE land use, when there is one).
 * A modelled block's people go only to its land sub-cells at the year's sea level when `sea` (the baked terrain) is given, so block
 * totals are exact and nobody starts in the sea; a block that is all sea at that level keeps them on every sub-cell
 * (`seaBlocks` counts those). Without `sea` each sub-cell takes an equal share. */
export function gridDataFrom(year: number, { width: sw, height: sh, data: px }: Pixels, landUse: Pixels | null, sea: TerrainSea | null = null): GridData {
  const scale = isModelled(year) ? Math.round(HYDE_WIDTH / sw) : 1;
  const w = sw * scale;
  const h = sh * scale;
  const parts = scale * scale;
  // Land use shares the population image's cells; a different size is a bad file.
  const land = landUse?.width === w && landUse.height === h ? landUse : null;
  if (landUse && !land) console.warn(`[grid] land use ${year} is ${landUse.width}×${landUse.height}, expected ${w}×${h}`);
  const mask = scale > 1 ? sea : null;
  // 13,000-4,000 BCE: continental totals set by lib/holoceneShares.ts (one multiplier per source cell), null otherwise.
  const continentFactors = shareFactors(year, sw, sh);
  const drop = Math.max(0, -seaLevelAt(year));
  // Level of each source cell, then of each of its sub-cells (equal share), or its land sub-cells (mask).
  const levels = new Uint16Array(sw * sh);
  const slot = mask ? new Int32Array(sw * sh).fill(-1) : null; // source cell → its row in `keep`
  let occupied = 0;
  let seaBlocks = 0;
  const keeps: Uint8Array[] = [];
  const counts: number[] = [];
  const scratch = new Uint8Array(parts);
  // HYDE peoples islands before anyone reached them (Iceland, the Canaries, Galápagos...): those cells stay empty (lib/firstSettlement.ts).
  // Real images only (HYDE's 5′, the model's 0.5°): the boxes are finer than a coarse test image's cells.
  const unsettled = sw >= 720 ? unsettledCells(year, sw, sh) : null;
  for (let i = 0; i < sw * sh; i++) {
    const level = (px[i * 4] << 8) | px[i * 4 + 1];
    if (!level || unsettled?.[i]) continue;
    occupied++;
    if (mask && slot) {
      const { count, allSea } = landSubcells(mask, i % sw, Math.floor(i / sw), scale, w, drop, scratch);
      slot[i] = keeps.length;
      keeps.push(scratch.slice());
      counts.push(count);
      levels[i] = level;
      if (allSea) seaBlocks++;
    } else {
      levels[i] = sharedLevel(level, parts);
    }
  }
  // Islands HYDE leaves empty though people lived there (Tahiti, the Marquesas, Rapa Nui, the Azores): a rough count spread over
  // their cells, only where the image has none (lib/missingIslands.ts).
  if (sw === HYDE_WIDTH && !mask) {
    for (const island of MISSING_ISLANDS) {
      const n = islandPeopleAt(island, year);
      const cells = islandCells(island, sw);
      if (!(n >= 1) || cells.some((c) => levels[c])) continue;
      const level = Math.min(LEVELS, Math.max(1, Math.round((Math.log1p(n / cells.length) / LOG_MAX) * LEVELS)));
      for (const c of cells) levels[c] = level;
      occupied += cells.length;
    }
  }
  // Regions whose HYDE total is moved toward a published figure (lib/regionTotals.ts: Australia 400-1788 CE, the Congo rainforest 400-1400 CE, Samoa 1000 BCE-1300 CE). HYDE images only,
  // whose cells are the output's cells one to one, so the walk below meets them in ascending order.
  const regions = sw === HYDE_WIDTH && scale === 1
    ? mergedScales(regionScales(year, sw, sh, (cell) => (levels[cell] ? Math.expm1((levels[cell] / LEVELS) * LOG_MAX) : 0)))
    : null;
  let nextRegionCell = 0;
  const length = mask ? counts.reduce((a, b) => a + b, 0) : occupied * parts;
  const positions = new Float32Array(length * 2);
  const people = new Float32Array(length);
  const cellIds = new Uint32Array(length);
  const ways = new Uint8Array(length);
  const cellDeg = 360 / w;
  // Farming and herding only where a crop / herd animal had arrived (lib/domesticatesGate.ts); none in the modelled deep past.
  const era = gateEra(year);
  // Islands first settled by farmers are never foragers (lib/farmerIslands.ts); real images only, as for `unsettled`.
  const farmerSettled = w >= 720 ? farmerSettledCells(w) : null;
  let index = 0;
  let total = 0;
  let totalBeforeFactors = 0; // the image's own world total
  for (let row = 0; row < h; row++) {
    const blockRow = Math.floor(row / scale);
    const sourceRow = blockRow * sw;
    for (let col = 0; col < w; col++) {
      const block = sourceRow + Math.floor(col / scale);
      const value = levels[block];
      if (!value) continue;
      let population: number;
      if (slot) {
        const s = slot[block];
        if (!keeps[s][(row % scale) * scale + (col % scale)]) continue;
        population = Math.expm1((value / LEVELS) * LOG_MAX) / counts[s];
      } else {
        population = Math.expm1((value / LEVELS) * LOG_MAX);
      }
      totalBeforeFactors += population;
      if (continentFactors) population *= continentFactors[block];
      if (regions) {
        while (nextRegionCell < regions.cells.length && regions.cells[nextRegionCell] < block) nextRegionCell++;
        if (regions.cells[nextRegionCell] === block) population *= regions.factors[nextRegionCell];
      }

      positions[index * 2] = -180 + (col + 0.5) * cellDeg;
      positions[index * 2 + 1] = 90 - (row + 0.5) * cellDeg;
      people[index] = population;
      cellIds[index] = row * w + col;
      const px4 = (row * w + col) * 4;
      const can = domesticatesBits(positions[index * 2], positions[index * 2 + 1], era);
      const canFarm = (can & CROPS) !== 0;
      const canHerd = (can & HERDS) !== 0;
      // A city glow only where towns had begun (lib/firstCities.ts); checked only for cells full enough to be one.
      const canCity = population < URBAN_MIN_CELL || citiesBy(positions[index * 2], positions[index * 2 + 1], year);
      const farmers = farmerSettled?.[row * w + col] === 1;
      ways[index] = land
        ? classifyCell(population, land.data[px4] / 255, land.data[px4 + 1] / 255, canFarm, canHerd, canCity, farmers)
        : classifyCell(population, 0, 0, canFarm, canHerd, canCity, farmers);
      total += population;
      index++;
    }
  }

  // The multipliers keep the world total for the image they were fitted on (HYDE's or the model's); renormalise so any other
  // image read for the year (the `?spread=1` one) keeps its own total too.
  if (continentFactors && total > 0) {
    const keepWorldTotal = totalBeforeFactors / total;
    for (let i = 0; i < index; i++) people[i] *= keepWorldTotal;
    total = totalBeforeFactors;
  }
  return { length, positions, people, cellIds, ways, cellDeg, total, seaBlocks };
}

/** `?spread=1`: the year's cells from the climate-adjusted image, or null (with a warning) when it cannot be read or does not keep
 * HYDE's world total, so the caller draws HYDE's and nothing is labelled adjusted that is not. */
function adjustedGridData(year: number, read: Pixels | Error, landUse: Pixels | null): GridData | null {
  if (read instanceof Error) {
    console.warn('[grid] no adjusted spread for', year, "- drawing HYDE's", read);
    return null;
  }
  const data = gridDataFrom(year, read, landUse);
  if (!spreadTotalOk(data.total, year)) {
    console.warn(`[grid] adjusted spread ${year} holds ${Math.round(data.total)} people, not HYDE's total; drawing HYDE's`);
    return null;
  }
  return { ...data, adjusted: true };
}

/** Start reading a year. `data` (the decoded cells) is in first; `inputs` also waits for the settlement model's files. */
export function readYearGrid(year: number, settlements = false, sites = true, pastWater = false, spread = false, ice = false): { data: Promise<GridData>; inputs: Promise<YearInputs> } {
  // Every input that does not depend on another starts at once: the one-time images (site terrain, water distance, past water,
  // ice) were read one after another, about 3 s before a fresh page's first year could even start placing its groups.
  const modelled = settlements && sites;
  // `?ice=1`: the year's epoch's ice patches (lib/iceSheets.ts); if they fail, groups are placed as without the flag.
  const iceRead = ice && modelled ? loadIceAt(year).then(() => true, (error) => { console.warn('[grid] no ice; groups are not kept off it', error); return false; }) : Promise.resolve(false);
  // `?pastwater=1`: every scenario's patches load once; if they fail, groups are placed as without the flag (the screen's note then says nothing is applied).
  const lakeRead = pastWater && modelled ? loadPastWater().catch((error) => { console.warn('[grid] no past water; the scenarios are not applied', error); return null; }) : Promise.resolve(null);
  // `?spread=1`: HYDE's image is fetched only if the adjusted one fails, so the flag costs no extra download.
  const adjustedRead = spread && adjustedSpreadYear(year)
    ? readPixels(gridUrl(year, true), `Adjusted grid ${year}`).catch((error: Error) => error)
    : null;
  const hydeRead = adjustedRead ? null : readPixels(gridUrl(year), `Grid ${year}`);
  const landUse = readLandUse(year); // never rejects: a missing file classes by head count
  const catalogRead = settlements ? loadSettlementCatalog() : null;
  // Deep time needs the year's habitat; in HYDE years far-from-analog foragers read it (lib/settlements.ts FAR_FORAGER_KM).
  const habitatRead = settlements ? readPixels(habitatUrl(habitatStep(year)), 'Settlement climate') : null;
  // Records which analog each group was drawn from (the close-up shelters and the person card's "their group" read it);
  // the model runs without it if the small file is missing.
  const dwellingsRead = settlements ? loadDwellings().catch(() => null) : null;
  if (modelled) void warmSiteImages();
  // Unread promises must not report as unhandled while the grid decodes; each is awaited (and its error thrown) below.
  for (const p of [catalogRead, habitatRead]) p?.catch(() => {});
  const hyde = (pixels: Promise<Pixels>) =>
    Promise.all([pixels, landUse, isModelled(year) ? loadSiteTerrain() : null])
      .then(([px, use, sea]) => gridDataFrom(year, px, use, sea?.terrain ?? null));
  const data = (async () => (adjustedRead && adjustedGridData(year, await adjustedRead, await landUse))
    || await hyde(hydeRead ?? readPixels(gridUrl(year), `Grid ${year}`)))();
  const inputs = data.then(async (cells): Promise<YearInputs> => {
    if (!settlements) return { year, data: cells };
    const [iceOn, lake] = await Promise.all([iceRead, lakeRead]);
    return {
      year,
      data: cells,
      settlement: {
        catalog: await catalogRead!,
        // A failed fetch in a HYDE year only keeps far foragers on their regional mix.
        habitat: habitatRead ? await habitatRead.then((px) => px.data, (error) => { if (isModelled(year)) throw error; return null; }) : null,
        sites: sites ? await loadSiteRanker(lake, iceOn ? iceLayers : null) : null,
        epochs: lake || iceOn ? [...(lake ? pastWaterEpochs(year) : []), ...(iceOn ? iceIds(year) : [])] : NO_EPOCHS,
        dwellings: await dwellingsRead,
      },
    };
  });
  return { data, inputs };
}

/** One year read and built whole. `onData` hears the decoded grid as soon as it is in, before the units are built. */
export async function decodeYearGrid(year: number, settlements = false, sites = true, pastWater = false, spread = false, ice = false, onData?: (data: GridData) => void): Promise<DecodedYearGrid> {
  const reading = readYearGrid(year, settlements, sites, pastWater, spread, ice);
  reading.inputs.catch(() => {}); // awaited below; a failed grid image rejects both
  const data = await reading.data;
  onData?.(data);
  const { settlement } = await reading.inputs;
  return prepareYearGrid(year, data, settlement);
}

/** Degrees per 5′ grid cell (the water-distance and land-use images). Here, not in layers/fields.ts, so the hook that reads them need not load that module. */
export const WATER_CELL_DEG = 1 / 12;
