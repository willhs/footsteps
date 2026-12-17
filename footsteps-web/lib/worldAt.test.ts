import { seaLevelAt } from './climate';
import type { Ground } from './close3d';
import { iceIds, type IceMask } from './iceSheets';
import { NO_EPOCHS, PAST_WATER_SCENARIOS, epochLayersFrom, pastWaterEpochs, type EpochMeta, type PastWaterLayers } from './pastWater';
import {
  ICE, ICE_BIOME, ICE_EDGE_SHARE, LAKE, LAND, SEA, SEA_LEVEL_STEP, closeUpSeaLevel, exclusionsAt, rasterWorldAt, worldAt, worldFrom,
} from './worldAt';

const bbox = { west: 0, south: 0, east: 0.35, north: 0.35 };
const heightsOf = (f: (x: number, y: number) => number) => {
  const h = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) h[y * 256 + x] = f(x, y);
  return h;
};
/** A lake plane at 329 m over the east of the tile, only below its plane (Mega-Chad's rule). */
const chad = { key: 'chad', levelAt: (lon: number, _lat: number, h: number) => (lon > 0.2 && h < 329 ? 329 : null) };
/** Ice over the west 0.1° of the tile. */
const ice = { key: 'ice20000', shareAt: (lon: number) => (lon < 0.1 ? 1 : 0) };

describe('the point query', () => {
  const world = worldFrom({ seaLevel: -40, lake: chad, ice });

  test('sea at or below the year\'s level, at that level; land above it', () => {
    expect(world.at(0.15, 0.1, -40)).toEqual({ kind: 'sea', level: -40 });
    expect(world.at(0.15, 0.1, -100)).toEqual({ kind: 'sea', level: -40 });
    expect(world.at(0.15, 0.1, -39)).toEqual({ kind: 'land', level: null });
  });

  test('past water by its own rule and at its own level, not the sea\'s', () => {
    expect(world.at(0.3, 0.1, 300)).toEqual({ kind: 'lake', level: 329 });
    expect(world.at(0.3, 0.1, 340)).toEqual({ kind: 'land', level: null }); // above the plane: shore
    expect(world.at(0.15, 0.1, 300)).toEqual({ kind: 'land', level: null }); // outside the lake: a dry basin
  });

  test('ice wins over sea and lake (the sheets are grounded)', () => {
    expect(world.at(0.05, 0.1, -100)).toEqual({ kind: 'ice', level: null });
    expect(world.at(0.05, 0.1, 500)).toEqual({ kind: 'ice', level: null });
    expect(world.iced(0.05, 0.1)).toBe(true);
    expect(world.iced(0.3, 0.1)).toBe(false);
    const edge = worldFrom({ seaLevel: 0, ice: { key: 'k', shareAt: (lon: number) => lon } });
    expect(edge.iced(ICE_EDGE_SHARE, 0)).toBe(true);
    expect(edge.iced(ICE_EDGE_SHARE - 0.01, 0)).toBe(false);
  });

  test('wet is exactly at(...).kind !== land', () => {
    for (const lon of [0.05, 0.15, 0.3]) for (const h of [-100, -40, -39, 300, 340]) expect(world.wet(lon, 0.1, h)).toBe(world.at(lon, 0.1, h).kind !== 'land');
  });

  test('a world with no past water or ice is the sea alone', () => {
    const bare = worldFrom({ seaLevel: 0 });
    expect(bare.at(0.05, 0.1, 300).kind).toBe('land');
    expect(bare.at(0.3, 0.1, -1).kind).toBe('sea');
    expect(bare.iced(0.05, 0.1)).toBe(false);
  });
});

describe('the tile surface', () => {
  // Vertex i of a 4 px grid stands at lon 0.35 · i / 64. West of 80 px deep sea (under the ice west of 0.1°: vertices 0-18), land at 50 m,
  // one 4 px dip below the sea inland (vertex 28, 30), and from 160 px (vertex 40, lon 0.219) a basin at 320 m inside the lake.
  const heights = heightsOf((x, y) => (x < 80 ? -100 : x >= 160 ? 320 : x >= 110 && x < 114 && y >= 120 && y < 124 ? -60 : 50));
  const t = worldFrom({ seaLevel: -40, lake: chad, ice }).tile(heights, bbox, 4);
  const at = (i: number, j = 32) => t.kind[j * t.n + i];
  const level = (i: number, j = 32) => t.level[j * t.n + i];

  test('ice, then past water, then open sea, then land, per vertex, with the water\'s level', () => {
    expect([t.n, t.step, t.lakes]).toEqual([65, 4, true]);
    expect([at(0), at(18)]).toEqual([ICE, ICE]); // under the ice, though the bed is below the sea
    expect(Number.isNaN(level(0))).toBe(true);
    expect(at(19)).toBe(SEA);
    expect(level(19)).toBe(-40);
    expect(at(25)).toBe(LAND);
    expect(at(28, 30)).toBe(LAND); // a speck below the sea inland is not open water (openWater)
    expect([at(40), at(64)]).toEqual([LAKE, LAKE]);
    expect(level(40)).toBe(329);
  });

  test('the point query and the tile agree wherever the sea is open', () => {
    const world = worldFrom({ seaLevel: -40, lake: chad, ice });
    const kinds = { ice: ICE, lake: LAKE, sea: SEA, land: LAND } as const;
    for (const i of [0, 10, 18, 19, 25, 40, 64]) {
      const lon = (0.35 * i) / 64;
      expect(kinds[world.at(lon, 0.35 - (0.35 * 32) / 64, heights[32 * 4 * 256 + Math.min(255, i * 4)]).kind]).toBe(at(i));
    }
  });

  test('without past water or ice the tile is the open sea alone', () => {
    const bare = worldFrom({ seaLevel: -40 }).tile(heights, bbox, 4);
    expect(bare.lakes).toBe(false);
    expect(bare.kind[32 * 65]).toBe(SEA);
    expect(bare.kind[32 * 65 + 40]).toBe(LAND);
  });
});

describe('dress: the one place the ice reaches the biome', () => {
  const ground: Ground = { colourAt: () => [0, 0, 0], biomeAt: () => 4, tempAt: () => 10, precipAt: () => 800 };

  test('ice biome under the ice, the ground\'s own elsewhere, and the same ground with no ice', () => {
    const world = worldFrom({ seaLevel: 0, ice });
    const dressed = world.dress(ground);
    expect(dressed.biomeAt(0.05, 0.1)).toBe(ICE_BIOME);
    expect(dressed.biomeAt(0.3, 0.1)).toBe(4);
    expect(worldFrom({ seaLevel: 0, lake: chad }).dress(ground)).toBe(ground);
  });

  test('the colour pyramid\'s tile ground is dressed too', () => {
    const detailed = { ...ground, withDetail: () => ({ ...ground, biomeAt: () => 12 }) };
    const dressed = worldFrom({ seaLevel: 0, ice }).dress(detailed);
    const tile = dressed.withDetail!({} as never);
    expect(tile.biomeAt(0.05, 0.1)).toBe(ICE_BIOME);
    expect(tile.biomeAt(0.3, 0.1)).toBe(12);
  });
});

test('the key changes with every part that changes an answer, and only then', () => {
  const key = (parts: Parameters<typeof worldFrom>[0]) => worldFrom(parts).key;
  const base = key({ seaLevel: -40, lake: chad, ice });
  expect(key({ seaLevel: -40, lake: chad, ice })).toBe(base);
  expect(key({ seaLevel: -40.1, lake: chad, ice })).not.toBe(base);
  expect(key({ seaLevel: -40, ice })).not.toBe(base);
  expect(key({ seaLevel: -40, lake: chad, ice: { ...ice, key: 'ice17500' } })).not.toBe(base);
  expect(key({ seaLevel: -40, lake: chad })).not.toBe(base);
});

// --- A year's world from the loaded layers ------------------------------------------------------------------------------------

// the centre of pixel (col, row) of the 8640 × 4320 world grid
const centre = (col: number, row: number): [number, number] => [-180 + ((col + 0.5) / 8640) * 360, 90 - ((row + 0.5) / 4320) * 180];
/** Mega-Chad (epoch 1, a 329 m plane) as a 2 × 2 patch at column 100, row 50: the top row wet. */
function chadLayers(): PastWaterLayers {
  const meta = PAST_WATER_SCENARIOS.flatMap((s) => s.epochs).find((e) => e.id === 1)!;
  const at: EpochMeta = { ...meta, mask: { ...meta.mask, x0: 100, y0: 50, width: 2, height: 2 }, distance: null };
  const wet = [255, 255, 255, 255];
  const dry = [0, 0, 0, 255];
  return { epochs: [epochLayersFrom(at, { width: 2, height: 2, data: Uint8ClampedArray.from([...wet, ...wet, ...dry, ...dry]) }, null)] };
}
/** An ice mask over pixel (100, 200). */
const iceMask: IceMask = { id: 150, region: 'Eurasia', x0: 99, y0: 199, width: 3, height: 3, wet: Uint8Array.from([1, 1, 1, 1, 1, 1, 1, 1, 1]) };

test('the close-up\'s one sea level: seaLevelAt rounded to SEA_LEVEL_STEP', () => {
  for (const year of [-20000, -9000, -4000, 0, 1900]) {
    const sea = closeUpSeaLevel(year);
    expect(Math.abs(sea - seaLevelAt(year))).toBeLessThanOrEqual(SEA_LEVEL_STEP / 2 + 1e-9);
    expect(sea).toBe(Math.round(seaLevelAt(year) * 10) / 10);
    expect(worldAt(year).seaLevel).toBe(sea);
  }
});

test('a year\'s world: its past water only inside the epoch\'s window, its ice from the epoch given', () => {
  const layers = chadLayers();
  const inChad = worldAt(-6000, { pastWater: layers });
  expect(inChad.at(...centre(100, 50), 300)).toEqual({ kind: 'lake', level: 329 });
  expect(inChad.at(...centre(100, 51), 300).kind).toBe('land');
  expect(worldAt(-2000, { pastWater: layers }).at(...centre(100, 50), 300).kind).toBe('land'); // after the highstand
  expect(worldAt(-6000).at(...centre(100, 50), 300).kind).toBe('land'); // the flag off: no past water
  const iced = worldAt(-20000, { ice: { bp: 22500, masks: [iceMask] } });
  expect(iced.at(...centre(100, 200), 500).kind).toBe('ice');
  expect(iced.key).toContain('ice22500');
  expect(worldAt(-20000).iced(...centre(100, 200))).toBe(false);
});

test('the site ranker\'s raster form: the unrounded sea level and the same exclusion ids it always took', () => {
  for (const year of [-20000, -6000, -4000, -2000, 1000]) {
    expect(rasterWorldAt(year).seaLevelM).toBe(seaLevelAt(year));
    expect(exclusionsAt(year, { pastWater: true, ice: true })).toEqual([...pastWaterEpochs(year), ...iceIds(year)]);
    expect(exclusionsAt(year, { pastWater: true, ice: false })).toEqual(pastWaterEpochs(year));
    expect(exclusionsAt(year, { pastWater: false, ice: true })).toEqual(iceIds(year));
    expect(exclusionsAt(year, { pastWater: false, ice: false })).toBe(NO_EPOCHS);
  }
  const ids = exclusionsAt(-6000, { pastWater: true, ice: false });
  expect(rasterWorldAt(-6000, ids).exclusions).toBe(ids);
});
