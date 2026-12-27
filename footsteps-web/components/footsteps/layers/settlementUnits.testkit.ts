// A made-up world for the settlement model's tests (settlementUnits.*.test.ts): a coast, lakes, hills, an ice sheet and a past lake,
// settlement profiles that differ from one 5° box to the next, and cells of every kind, empty to crowded. Everything comes from
// `hash3`, so a world is the same on every machine. `across` sets the cell size, so the same recipe also makes a large grid to time.
import type { GridData } from '../hooks/gridData';
import { parseDwellings, type DwellingTable } from '@/lib/dwellings';
import { hash3 } from '@/lib/rng';
import type { SettlementCatalog, SettlementComponent } from '@/lib/settlements';
import { WayOfLife } from '@/lib/waysOfLife';
import { createSiteRanker, type SiteLayers, type SiteRanker } from './siteRanking';

/** Ids of the made-up world's past lake and ice patch, as `epochs` names them. */
export const LAKE = 1;
export const ICE = 101;

/** The block of cells a world fills; `across` cells go round the Earth. */
export type Block = { across: number; row0: number; col0: number; rows: number; cols: number };
/** 384 cells of 2.5°. */
export const SMALL: Block = { across: 144, row0: 20, col0: 60, rows: 16, cols: 24 };

const WAYS = [WayOfLife.Forager, WayOfLife.Farmer, WayOfLife.Herder, WayOfLife.Urban];

/** Nobody, a sliver of a group, less than a group, a few groups, more groups than a cell may hold. */
const CROWDS: [from: number, to: number][] = [[0, 0], [0.1, 5], [5, 60], [60, 400], [400, 9000]];

/** The cells of the block: `ways` limits the kinds (default all four). */
export function cellsOf({ across, row0, col0, rows, cols }: Block, ways: readonly number[] = WAYS): GridData {
  const n = rows * cols;
  const cellDeg = 360 / across;
  const data: GridData = {
    length: n, cellDeg, total: 0,
    cellIds: new Uint32Array(n), positions: new Float32Array(n * 2), people: new Float32Array(n), ways: new Uint8Array(n),
  };
  for (let i = 0; i < n; i++) {
    const row = row0 + Math.floor(i / cols);
    const col = col0 + (i % cols);
    const id = row * across + col;
    const [from, to] = CROWDS[Math.floor(hash3(id, 1, 0) * CROWDS.length)];
    data.cellIds[i] = id;
    data.positions[i * 2] = (col + 0.5) * cellDeg - 180;
    data.positions[i * 2 + 1] = 90 - (row + 0.5) * cellDeg;
    data.people[i] = from + (to - from) * hash3(id, 2, 0);
    data.ways[i] = ways[Math.floor(hash3(id, 3, 0) * ways.length)];
    data.total += data.people[i];
  }
  return data;
}

const component = (society: string, weight: number, size: number, pattern: number | null, mode: SettlementComponent['mode'], moves: number | null): SettlementComponent =>
  ({ society, weight, size, pattern, mode, moves });

/** One analog mix per 5° box, by turns: each farming layout alone, all of them together with every way of moving, and nothing known. */
const MIXES: SettlementComponent[][] = [
  [component('homesteads', 1, 40, 5, 'settled', 0)],
  [component('hamlets', 2, 60, 6, 'settled', null)],
  [component('villages', 0.5, 250, 7, 'settled', 0)],
  [
    component('homesteads', 0.2, 25, 5, 'mobile', 6), component('hamlets', 0.3, 45, 6, 'mobile', null), component('villages', 0.2, 120, 7, 'settled', 0),
    component('winter camp', 0.1, 200, null, 'aggregation', 4), component('nomads', 0.2, 18, 1, 'mobile', 30),
  ],
  [],
];

/** `farming`: every box's farmers follow this one EA030 pattern instead. Half the boxes' own foragers were recorded far away. */
export function catalogOf(farming?: number): SettlementCatalog {
  const catalog: SettlementCatalog = { version: 1, cities: [], regions: {}, climate: {} };
  for (let row = 0; row < 36; row++) {
    for (let col = 0; col < 72; col++) {
      const mix = (way: number) => MIXES[Math.floor(hash3(row, col, way) * MIXES.length)];
      catalog.regions[`${row},${col}`] = [0, 1, 2, 3].map((way) => ({
        components: way === WayOfLife.Farmer && farming ? [component('villages', 1, 60, farming, 'settled', 0)] : mix(way),
        storage: null, km: hash3(row, col, 9) < 0.5 ? 300 : 2500,
      }));
    }
  }
  for (let temp = -20; temp <= 35; temp += 5) {
    for (let rain = 0; rain <= 3000; rain += 250) {
      catalog.climate[`${temp},${rain}`] = { components: MIXES[Math.floor(hash3(temp, rain, 5) * (MIXES.length - 1))], storage: null };
    }
  }
  return catalog;
}

/** A year's habitat image (720 × 360 RGBA): mild to hot, dry to wet, and unknown in one place in ten. */
export function habitatOf(): Uint8ClampedArray {
  const px = new Uint8ClampedArray(720 * 360 * 4);
  for (let i = 0; i < 720 * 360; i++) {
    if (hash3(i, 7, 0) < 0.1) continue;
    px.set([4, 100 + Math.floor(hash3(i, 7, 1) * 60), 1 + Math.floor(hash3(i, 7, 2) * 240), 255], i * 4);
  }
  return px;
}

/** Not in the table: 'winter camp' and 'nomads'. */
export function dwellingsOf(): DwellingTable {
  return parseDwellings({
    version: 1, caveat: '', codes: { plan: {}, walls: {}, roof: {} }, columns: ['id', 'name', 'year', 'plan', 'walls', 'roof'],
    societies: [['someone else', 'S', null, 1, 1, 1], ['villages', 'V', 1900, 2, 2, 2], ['homesteads', 'H', null, 1, 1, 1], ['hamlets', 'L', null, 3, 3, 3]],
  });
}

/** The ground under the block: sea to the west behind a ragged shore of half-wet pixels, scattered lakes, mixed slopes and rivers; the
 * past lake over the block's middle rows and the ice over its lower ones, overlapping, both with ragged edges. */
export function groundOf({ across, row0, col0, rows, cols }: Block): SiteLayers {
  const width = across * 2;
  const height = across;
  const depth = new Uint8Array(width * height);
  const packed = new Uint8Array(width * height);
  const left = col0 * 2;
  const top = row0 * 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      const inland = (x - left) / (cols * 2) + (hash3(x, y, 11) - 0.5) * 0.3; // 0 at the block's west edge, 1 at its east
      const share = inland < 0.2 ? 15 : inland < 0.4 ? Math.floor(hash3(x, y, 12) * 16) : 0;
      depth[at] = share ? (hash3(x >> 3, y >> 3, 13) < 0.5 ? 3 : 200) : 0;
      packed[at] = (share << 4) | (hash3(x >> 1, y >> 1, 14) < 0.12 ? 8 : 0) | Math.floor(hash3(x, y, 15) * 8);
    }
  }
  const code = Uint8Array.from({ length: across * (across / 2) }, (_, i) => Math.floor(hash3(i, 16, 0) * 40));
  /** A patch over a share of the block's rows, solid but for its ragged rim. */
  const patchOver = (from: number, to: number) => {
    const p = { x0: left + cols, y0: top + Math.floor(rows * 2 * from), width: cols, height: Math.floor(rows * 2 * (to - from)) };
    const wet = new Uint8Array(p.width * p.height);
    for (let i = 0; i < wet.length; i++) {
      const rim = Math.min(i % p.width, p.width - 1 - (i % p.width), Math.floor(i / p.width), p.height - 1 - Math.floor(i / p.width));
      wet[i] = rim > 2 || hash3(i, p.y0, 17) < 0.5 ? 1 : 0;
    }
    return { ...p, wet };
  };
  const lake = patchOver(0.2, 0.55);
  const sheet = { ...patchOver(0.45, 0.8), id: ICE, region: 'Eurasia' as const };
  const patch = { ...sheet, file: 'made-up', bytes: 0, sha256: '', pixels: 0, area_km2: 0 };
  return {
    terrain: { width, height, depth, packed },
    water: { width: across, height: across / 2, code },
    pastWater: { epochs: [{ id: LAKE, lake, water: null, level: { kind: 'plane', m: 329, clip_to_dem: true } }] },
    ice: { patches: [patch], masks: new Map([[ICE, sheet]]) },
  };
}

export const rankerOf = (block: Block): SiteRanker => createSiteRanker(groundOf(block), block.across);
