import { buildUnits, type Units } from '../layers/units';
import { cellsInRegion, type Region } from './unitRegion';
import { dataUrl } from '@/lib/dataFiles';
import { fetchDataBitmap } from '@/lib/dataImage';
import { tiledRaster } from '@/lib/tiledRaster';
import terrainMeta from '../../../public/sites/site_terrain.json';
import waterMeta from '../../../public/water/water_distance.json';
import { yearSource } from '@/lib/provenance';
import { allocateCities, loadSettlementCatalog, type AllocatedCity, type SettlementCatalog } from '@/lib/settlements';
import { buildSettlementUnits } from '../layers/settlementUnits';
import { loadDwellings, type DwellingTable } from '@/lib/dwellings';
import { createSiteRanker, type SiteRanker, type SiteTerrain } from '../layers/siteRanking';
import { habitatStep, habitatUrl } from '@/lib/habitat';
import { loadPastWater, NO_EPOCHS, type Epochs, type PastWaterLayers } from '@/lib/pastWater';
import { iceLayers, loadIceAt, type IceLayers } from '@/lib/iceSheets';
import { exclusionsAt } from '@/lib/worldAt';
import type { TerrainSea } from './landSubcells';
import { correctWorld, HYDE_WIDTH } from './correctWorld';
import { adjustedGridUrl, adjustedSpreadYear, spreadTotalOk } from '@/lib/adjustedSpread';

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
 * assume it. A block's people go to its land sub-cells (landSubcells.ts, the `spread` step of correctWorld.ts). */
const isModelled = (year: number) => yearSource(year) === 'model';

export function gridUrl(year: number, adjusted = false) {
  if (adjusted) return adjustedGridUrl(year);
  return dataUrl(isModelled(year) ? 'modelledGrids' : 'hydeGrids', 'people', { year });
}

/** HYDE land use for a year: same 4320 × 2160 cells; R = cropland share, G = grazing share
 * (0–255 = 0–1). Written by `grid_image.py --landuse` (docs/ops/grid-images.md). */
export function landUseUrl(year: number) {
  return dataUrl('hydeGrids', 'landUse', { year });
}

export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

/** Fetch an image URL and open a 2D OffscreenCanvas over its undecoded pixels. Caller must close `bmp`. */
async function openImageCanvas(
  url: string,
  label: string,
  bandHeight?: number,
): Promise<{ bmp: ImageBitmap; ctx: OffscreenCanvasRenderingContext2D }> {
  const bmp = await fetchDataBitmap(url, label);
  const canvas = new OffscreenCanvas(bmp.width, bandHeight ?? bmp.height);
  const ctx = canvas.getContext('2d', bandHeight ? { willReadFrequently: true } : undefined);
  if (!ctx) {
    bmp.close();
    throw new Error('Grid decoder requires a 2D canvas');
  }
  return { bmp, ctx };
}

/** Exact bytes of an encoded image: no colour conversion, no premultiplication. */
async function readPixels(url: string, label: string): Promise<Pixels> {
  const { bmp, ctx } = await openImageCanvas(url, label);
  try {
    ctx.drawImage(bmp, 0, 0);
    const { width, height } = bmp;
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } finally {
    bmp.close();
  }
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
  const BAND = 256;
  const { bmp, ctx } = await openImageCanvas(url, label, BAND);
  try {
    const { width, height } = bmp;
    const planes = channels.map(() => new Uint8Array(width * height));
    for (let top = 0; top < height; top += BAND) {
      const rows = Math.min(BAND, height - top);
      ctx.clearRect(0, 0, width, BAND);
      ctx.drawImage(bmp, 0, top, width, rows, 0, 0, width, rows);
      const { data } = ctx.getImageData(0, 0, width, rows);
      for (let p = 0; p < width * rows; p++) channels.forEach((c, k) => { planes[k][top * width + p] = data[p * 4 + c]; });
    }
    return { width, height, planes };
  } finally {
    bmp.close();
  }
}

/** The baked site terrain (docs/ops/site-terrain.md): it places groups under `?settlements=1` and, for every modelled year, says
 * which sub-cells of a 0.5° block are land. A view reads only the tiles under it (lib/tiledRaster.ts); a whole-year build reads
 * the whole image. */
const siteTerrain = tiledRaster({
  width: terrainMeta.width,
  height: terrainMeta.height,
  channels: 2,
  tileDeg: terrainMeta.tile_degrees,
  whole: async () => {
    const t = await readChannels(dataUrl('siteImages', 'terrain'), 'Site terrain', [0, 1]);
    // Each HYDE cell must be a whole number of terrain pixels across; anything else is a bad file.
    if (t.width % HYDE_WIDTH !== 0 || t.height * 2 !== t.width) throw new Error(`site terrain is ${t.width}×${t.height}`);
    return t;
  },
  tile: ({ row, col }) => readChannels(dataUrl('siteImages', 'terrainTile', { row, col }), 'Site terrain tile', [0, 1]),
});
/** Without it modelled people are shared equally and groups keep their old positions: a failed fetch never loses them. */
async function loadSiteTerrain(region?: Region): Promise<SiteTerrain | null> {
  try {
    const { width, height, planes } = await siteTerrain.cover(region);
    return { width, height, depth: planes[0], packed: planes[1] };
  } catch (error) {
    console.warn('[grid] no site terrain; modelled people are not kept off the sea, groups keep their old positions', error);
    return null;
  }
}

/** The baked distance to fresh water, read by the view or whole like the terrain. */
const waterDistance = tiledRaster({
  width: waterMeta.width,
  height: waterMeta.height,
  channels: 1,
  tileDeg: waterMeta.tile_degrees,
  whole: () => readChannels(dataUrl('water', 'distance'), 'Water distance', [0]),
  tile: ({ row, col }) => readChannels(dataUrl('siteImages', 'waterTile', { row, col }), 'Water distance tile', [0]),
});
/** Start reading the ranker's images early (readYearGrid), while the year's own image decodes; failures surface in loadSiteRanker.
 * A modelled year's decode needs the whole terrain (which of each block's sub-cells are land), so it is not read by the view. */
function warmSiteImages(year: number, region?: Region) {
  return Promise.all([loadSiteTerrain(isModelled(year) ? undefined : region), waterDistance.cover(region).catch(() => null)]);
}

/** The terrain and water-distance images behind group placement (siteRanking.ts), in at least under `region` (none: everywhere),
 * so the ranker may only be asked about cells of that region. Without them groups keep the old invented positions: a failed
 * fetch never loses the people. One ranker per worker, so its per-cell cache outlives each year. */
const siteRankers = new Map<string, SiteRanker>(); // per set of layers (`?pastwater=1`, `?ice=1`), so each keeps its own per-cell cache
async function loadSiteRanker(pastWater: PastWaterLayers | null, ice: IceLayers | null, region?: Region): Promise<SiteRanker | null> {
  const [terrain, water] = await Promise.all([
    loadSiteTerrain(region),
    waterDistance.cover(region).catch((error) => {
      console.warn('[grid] no water distance; groups keep their old positions', error);
      return null;
    }),
  ]);
  if (!terrain || !water) return null;
  const key = `${pastWater !== null}|${ice !== null}`;
  let ranker = siteRankers.get(key);
  if (!ranker) {
    ranker = createSiteRanker({ terrain, water: { width: water.width, height: water.height, code: water.planes[0] }, pastWater, ice }, HYDE_WIDTH);
    siteRankers.set(key, ranker);
  }
  return ranker;
}

/** The cells of one year from its decoded population image (and HYDE land use, when there is one): the map's corrections and
 * ways of life, run as named steps in order by correctWorld.ts. A modelled block's people go only to its land sub-cells at the
 * year's sea level when `sea` (the baked terrain) is given; without it each sub-cell takes an equal share. */
export function gridDataFrom(year: number, pixels: Pixels, landUse: Pixels | null, sea: TerrainSea | null = null): GridData {
  return correctWorld(year, pixels, landUse, sea);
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

/** What a page asks of each year's grid, fixed per page (the flags of the same names, lib/flags.ts). */
export type GridOptions = {
  /** The settlement model's groups (`?settlements=0` gives even groups at random spots). */
  settlements?: boolean;
  /** Ranked spots inside cells (`?sites=0` keeps the old invented positions). */
  sites?: boolean;
  /** The past-water scenarios keep groups out of their water (lib/pastWater.ts). */
  pastWater?: boolean;
  /** The climate-adjusted HYDE images for the years they cover (lib/adjustedSpread.ts). */
  spread?: boolean;
  /** The year's ice patches keep groups off the ice (lib/iceSheets.ts). */
  ice?: boolean;
};

export type YearReading = {
  /** The decoded cells, in first. */
  data: Promise<GridData>;
  /** Rejects when the reading cannot be used (a failed grid image or catalogue), so the caller can let it go. */
  ready: Promise<unknown>;
  /** The cells and the settlement model's files. With `region`, only for building that region's cells: the site and water
   * images need only be in under it. */
  inputs: (region?: Region) => Promise<YearInputs>;
};

/** Start reading a year. `first` is the region about to be built (none: the whole world), so its images start at once. */
export function readYearGrid(year: number, { settlements = false, sites = true, pastWater = false, spread = false, ice = false }: GridOptions = {}, first?: Region): YearReading {
  // Every input that does not depend on another starts at once: the one-time images (site terrain, water distance, past water,
  // ice) were read one after another, about 3 s before a fresh page's first year could even start placing its groups.
  const modelled = settlements && sites;
  // `?ice=1`: the year's epoch's ice patches (lib/iceSheets.ts); if they fail, groups are placed as without the flag.
  const iceRead = ice && modelled ? loadIceAt(year).then(() => true, (error) => { console.warn('[grid] no ice; groups are not kept off it', error); return false; }) : Promise.resolve(false);
  // `?pastwater=1`: every scenario's patches load once; if they fail, groups are placed as without the flag (the screen's note then says nothing is applied).
  const lakeRead = pastWater && modelled ? loadPastWater().catch((error) => { console.warn('[grid] no past water; the scenarios are not applied', error); return null; }) : Promise.resolve(null);
  // `?spread=1`: HYDE's image is fetched only if the adjusted one fails, so the flag costs no extra download.
  const readHydePixels = () => readPixels(gridUrl(year), `Grid ${year}`);
  const adjustedRead = spread && adjustedSpreadYear(year)
    ? readPixels(gridUrl(year, true), `Adjusted grid ${year}`).catch((error: Error) => error)
    : null;
  const hydeRead = adjustedRead ? null : readHydePixels();
  const landUse = readLandUse(year); // never rejects: a missing file classes by head count
  const catalogRead = settlements ? loadSettlementCatalog() : null;
  // Deep time needs the year's habitat; in HYDE years far-from-analog foragers read it (lib/settlements.ts FAR_FORAGER_KM).
  const habitatRead = settlements ? readPixels(habitatUrl(habitatStep(year)), 'Settlement climate') : null;
  // Records which analog each group was drawn from (the close-up shelters and the person card's "their group" read it);
  // the model runs without it if the small file is missing.
  const dwellingsRead = settlements ? loadDwellings().catch(() => null) : null;
  if (modelled) void warmSiteImages(year, first);
  // Unread promises must not report as unhandled while the grid decodes; each is awaited (and its error thrown) below.
  for (const p of [catalogRead, habitatRead]) p?.catch(() => {});
  const hyde = (pixels: Promise<Pixels>) =>
    Promise.all([pixels, landUse, isModelled(year) ? loadSiteTerrain() : null])
      .then(([px, use, sea]) => gridDataFrom(year, px, use, sea));
  const data = (async () => (adjustedRead && adjustedGridData(year, await adjustedRead, await landUse))
    || await hyde(hydeRead ?? readHydePixels()))();
  // Everything but the site ranker, whose images depend on what is being built.
  const model = data.then(async (cells) => {
    if (!settlements) return { cells, settlement: null };
    const [iceOn, lake] = await Promise.all([iceRead, lakeRead]);
    return {
      cells,
      settlement: {
        catalog: await catalogRead!,
        // A failed fetch in a HYDE year only keeps far foragers on their regional mix.
        habitat: habitatRead ? await habitatRead.then((px) => px.data, (error) => { if (isModelled(year)) throw error; return null; }) : null,
        epochs: exclusionsAt(year, { pastWater: lake !== null, ice: iceOn }),
        dwellings: await dwellingsRead,
      },
    };
  });
  const inputs = async (region?: Region): Promise<YearInputs> => {
    const [{ cells, settlement }, ranker] = await Promise.all([
      model,
      // Asked before `model` is in, so the images download beside everything else.
      modelled ? Promise.all([iceRead, lakeRead]).then(([iceOn, lake]) => loadSiteRanker(lake, iceOn ? iceLayers : null, region)) : null,
    ]);
    return { year, data: cells, ...(settlement ? { settlement: { ...settlement, sites: ranker } } : {}) };
  };
  return { data, ready: model, inputs };
}

/** One year read and built whole. `onData` hears the decoded grid as soon as it is in, before the units are built. */
export async function decodeYearGrid(year: number, options: GridOptions = {}, onData?: (data: GridData) => void): Promise<DecodedYearGrid> {
  const reading = readYearGrid(year, options);
  reading.ready.catch(() => {}); // awaited below; a failed grid image rejects both
  const data = await reading.data;
  onData?.(data);
  const { settlement } = await reading.inputs();
  return prepareYearGrid(year, data, settlement);
}

/** Degrees per 5′ grid cell (the water-distance and land-use images). Here, not in layers/fields.ts, so the hook that reads them need not load that module. */
export const WATER_CELL_DEG = 1 / 12;
