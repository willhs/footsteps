import { CORRECTION_STEPS, runSteps, startWorld } from './correctWorld';
import { decodeYearGrid, gridDataFrom, gridUrl } from './gridData';
// The fixtures' cells sit in open sea and at the Amazon mouth. Let every domesticate be everywhere from HYDE's first year, so the tests
// are about reading land use; what had arrived is tested in lib/arrivals.test.ts.
jest.mock('../../../lib/domesticatesGate.json', () => {
  const everywhere = Array.from({ length: 180 }, () => '360A');
  return { ...jest.requireActual('../../../lib/domesticatesGate.json'), crop: everywhere, herd: everywhere };
});
import { UnitKind } from '../layers/units';
import { WayOfLife } from '@/lib/waysOfLife';
import { dataTemplate, dataUrl } from '@/lib/dataFiles';

const hydePeople = (year: number) => dataUrl('hydeGrids', 'people', { year });
const hydeLandUse = (year: number) => dataUrl('hydeGrids', 'landUse', { year });
const modelledPeople = (year: number) => dataUrl('modelledGrids', 'people', { year });

// The decoder tests fake the browser's image path and have no site terrain; modelled years then warn and carry on.
beforeEach(() => { jest.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); });

// Pins the browser side of the encoding in footstep-generator/grid_image.py
// (tests/test_grid_image.py checks the same levels): level 0 is empty, level q
// is expm1(q / 1023 * log1p(5e6)) people, R is the high byte and G the low byte.
test('decodes population levels exactly as grid_image.py defines them', async () => {
  const levels = [0, 1, 512, 1023];
  const pixels = levels.flatMap((q) => [q >> 8, q & 255, 0, 255]);
  const fetchMock = jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob() });
  global.fetch = fetchMock;
  global.createImageBitmap = jest
    .fn()
    .mockResolvedValue({ width: 4, height: 1, close() {} });
  global.OffscreenCanvas = class {
    getContext() {
      return {
        drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(pixels) }),
      };
    }
  } as unknown as typeof OffscreenCanvas;

  const grid = await decodeYearGrid(-1000);
  expect(fetchMock).toHaveBeenCalledWith(hydePeople(-1000));
  expect(grid.data.length).toBe(3); // the level-0 cell has no people
  expect(Array.from(grid.data.cellIds)).toEqual([1, 2, 3]);
  const logMax = Math.log1p(5_000_000);
  const expected = [1, 512, 1023].map((q) => Math.expm1((q / 1023) * logMax));
  expect(Array.from(grid.data.people)).toEqual(Array.from(new Float32Array(expected)));
  expect(grid.data.people[2]).toBeCloseTo(5_000_000, -1);
  expect(grid.data.total).toBeCloseTo(expected.reduce((a, b) => a + b), 6);
});

test('serves population from WebP', () => {
  expect(gridUrl(-1000)).toBe(hydePeople(-1000));
});

test('asks for the modelled years with their cache buster, and the HYDE years theirs', () => {
  expect(gridUrl(-50000)).toBe(modelledPeople(-50000));
  expect(gridUrl(-11000)).toBe(modelledPeople(-11000));
  expect(gridUrl(-10000)).toBe(hydePeople(-10000));
});

// Modelled years are 720 × 360 images; the decoder shares each cell's people
// among 6 × 6 sub-cells so they sit on the same 4320-wide cell grid as HYDE.
test('upsamples a modelled 0.5° cell to 36 cells of the HYDE grid, keeping its people', async () => {
  const level = 700;
  const w = 720;
  const h = 360;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const cell = 100 * w + 400; // row 100, column 400
  pixels[cell * 4] = level >> 8;
  pixels[cell * 4 + 1] = level & 255;
  global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob() });
  global.createImageBitmap = jest.fn().mockResolvedValue({ width: w, height: h, close() {} });
  global.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {}, getImageData: () => ({ data: pixels }) };
    }
  } as unknown as typeof OffscreenCanvas;

  const grid = await decodeYearGrid(-50000);
  expect(grid.data.cellDeg).toBeCloseTo(360 / 4320);
  expect(grid.data.length).toBe(36);
  expect(Array.from(grid.data.cellIds)).toEqual(
    Array.from({ length: 36 }, (_, k) => (600 + Math.floor(k / 6)) * 4320 + 2400 + (k % 6)),
  );
  const original = Math.expm1((level / 1023) * Math.log1p(5_000_000));
  expect(Math.abs(grid.data.total / original - 1)).toBeLessThan(0.02);
});

// Fake the browser's image path: each URL decodes to its own RGBA pixels.
function mockImages(given: Record<string, Uint8ClampedArray | 'missing'>, width: number, height: number) {
  // HYDE people and land-use URLs carry the dataset's ?v=; the fixtures name them bare.
  const [, hydeQuery] = dataTemplate('hydeGrids', 'people').split('?');
  const images = Object.fromEntries(
    Object.entries(given).map(([k, v]) => [/^\/grid\/(humans_-?\d+\.webp|landuse_-?\d+\.png)$/.test(k) ? `${k}?${hydeQuery}` : k, v]),
  );
  global.fetch = jest.fn(async (url: string) => {
    const image = images[url];
    return image === 'missing'
      ? { ok: false, status: 404 }
      : { ok: true, blob: async () => url };
  }) as unknown as typeof fetch;
  global.createImageBitmap = jest.fn(async (url: unknown) => ({ width, height, url, close() {} })) as never;
  global.OffscreenCanvas = class {
    drawn: { url: string } | null = null;
    getContext() {
      return {
        drawImage: (bmp: { url: string }) => {
          this.drawn = bmp;
        },
        getImageData: () => ({ data: images[this.drawn!.url] }),
      };
    }
  } as unknown as typeof OffscreenCanvas;
}

describe('way of life from HYDE land use', () => {
  const level = (q: number) => [q >> 8, q & 255, 0, 255];
  // Three cells of ~100 people and one of ~2,000 (too crowded for foraging).
  const people = [level(306), level(306), level(306), level(505)].flat();
  const landUse = [
    [0, 0, 0, 255], // nothing recorded
    [255, 0, 0, 255], // all cropland
    [0, 128, 0, 255], // half grazing
    [0, 0, 0, 255], // nothing recorded, but crowded
  ].flat();

  test('classes each populated cell from the land-use image beside the population image', async () => {
    mockImages(
      { '/grid/humans_-1000.webp': new Uint8ClampedArray(people), '/grid/landuse_-1000.png': new Uint8ClampedArray(landUse) },
      4,
      1,
    );
    const grid = await decodeYearGrid(-1000);
    expect(global.fetch).toHaveBeenCalledWith(hydeLandUse(-1000));
    expect(Array.from(grid.data.ways)).toEqual([WayOfLife.Forager, WayOfLife.Farmer, WayOfLife.Herder, WayOfLife.Farmer]);
    expect(Array.from(grid.units.kind)).toContain(UnitKind.Camp);
  });

  test('a missing land-use image still shows the people, classed by head count alone', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockImages({ '/grid/humans_-1000.webp': new Uint8ClampedArray(people), '/grid/landuse_-1000.png': 'missing' }, 4, 1);
    const grid = await decodeYearGrid(-1000);
    expect(grid.data.length).toBe(4);
    expect(Array.from(grid.data.ways)).toEqual([WayOfLife.Forager, WayOfLife.Forager, WayOfLife.Forager, WayOfLife.Farmer]);
    warn.mockRestore();
  });

  test('modelled years load no land use: everyone forages', async () => {
    const w = 720;
    const h = 360;
    const pixels = new Uint8ClampedArray(w * h * 4);
    pixels.set(level(450), (100 * w + 400) * 4); // ~1,000 people in a 0.5° block
    mockImages({ [modelledPeople(-50000)]: pixels }, w, h);
    const grid = await decodeYearGrid(-50000);
    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('landuse'));
    expect(new Set(grid.data.ways)).toEqual(new Set([WayOfLife.Forager]));
  });
});

// A block's people go only to its land sub-cells at the year's sea level (landSubcells.ts).
describe('modelled people stay out of the sea', () => {
  const W = 720;
  const H = 360;
  const level = 700;
  const people = Math.expm1((level / 1023) * Math.log1p(5_000_000));
  const pop = () => {
    const pixels = new Uint8ClampedArray(W * H * 4);
    pixels.set([level >> 8, level & 255, 0, 255], (100 * W + 400) * 4); // block row 100, column 400
    return { width: W, height: H, data: pixels };
  };
  /** A 2.5′ terrain image that is all land except `sea(col, row)` pixels, which are sea `depth` m deep with `share` of the pixel sea. */
  const terrain = (sea: (col: number, row: number) => boolean, depth: number) => {
    const width = 8640;
    const height = 4320;
    const d = new Uint8Array(width * height);
    const packed = new Uint8Array(width * height);
    for (let y = 1200; y < 1212; y++) {
      for (let x = 4800; x < 4812; x++) {
        if (sea(Math.floor((x - 4800) / 2), Math.floor((y - 1200) / 2))) {
          d[y * width + x] = depth;
          packed[y * width + x] = 15 << 4;
        }
      }
    }
    return { width, height, depth: d, packed };
  };

  test('21,000 BCE: sub-cells of sea deeper than the sea level lose their share, land sub-cells keep it all', () => {
    const grid = gridDataFrom(-21000, pop(), null, terrain((c) => c < 3, 255));
    expect(grid.length).toBe(18);
    expect(Array.from(grid.cellIds).every((id) => (id % 4320) - 2400 >= 3)).toBe(true);
    expect(grid.total).toBeCloseTo(people, 6); // exact: no rounding to levels
    // An equal share each, before the block's people gather within it (the later `coreAreas` step).
    const upToSpread = CORRECTION_STEPS.slice(0, CORRECTION_STEPS.findIndex((step) => step.name === 'spread') + 1);
    const spread = runSteps(startWorld(-21000, pop(), null, terrain((c) => c < 3, 255)), upToSpread).cells!;
    expect(spread.exact.every((p) => Math.abs(p - people / 18) < 1e-3 * people)).toBe(true);
    expect(grid.seaBlocks).toBe(0);
  });

  test('a shelf that is dry at the year\'s sea level counts as land', () => {
    const shelf = terrain((c) => c < 3, 100); // 100 m deep: dry at −129 m, wet at −50 m
    expect(gridDataFrom(-21000, pop(), null, shelf).length).toBe(36);
    expect(gridDataFrom(-12000, pop(), null, shelf).length).toBe(18);
  });

  test('a block that is all sea keeps its people where the model put them, and is counted', () => {
    const grid = gridDataFrom(-21000, pop(), null, terrain(() => true, 255));
    expect(grid.length).toBe(36);
    expect(grid.seaBlocks).toBe(1);
    expect(grid.total).toBeCloseTo(people, 6);
  });

  test('a sub-cell with only a sliver of land is used only when no sub-cell is mostly land', () => {
    // Sub-cell column 0 is half land (one of its two pixel columns), every other column is sea.
    const t = terrain(() => true, 255);
    for (let y = 1200; y < 1212; y++) t.depth[y * 8640 + 4800] = 0;
    const grid = gridDataFrom(-21000, pop(), null, t);
    expect(grid.length).toBe(6);
    expect(grid.seaBlocks).toBe(0);
    expect(grid.total).toBeCloseTo(people, 6);
  });

  test('without the terrain image people are shared equally, as before', () => {
    const grid = gridDataFrom(-21000, pop(), null, null);
    expect(grid.length).toBe(36);
    expect(Math.abs(grid.total / people - 1)).toBeLessThan(0.02);
  });

  test('decodeYearGrid reads site_terrain.webp channel by channel across bands to mask sea sub-cells', async () => {
    const sw = 4320;
    const sh = 2160;
    const popPx = new Uint8ClampedArray(W * H * 4);
    popPx.set([level >> 8, level & 255, 0, 255], (100 * W + 400) * 4);
    const sitePx = new Uint8ClampedArray(sw * sh * 4);
    // Block (row 100, col 400) maps to 5' rows 600..605, cols 2400..2405; mark the first 3 columns as deep sea.
    for (let y = 600; y < 606; y++) {
      for (let x = 2400; x < 2403; x++) {
        const idx = (y * sw + x) * 4;
        sitePx[idx] = 255;
        sitePx[idx + 1] = 15 << 4;
      }
    }
    const imgs: Record<string, { w: number; h: number; data: Uint8ClampedArray }> = {
      [modelledPeople(-21000)]: { w: W, h: H, data: popPx },
      '/sites/site_terrain.webp': { w: sw, h: sh, data: sitePx },
    };
    global.fetch = jest.fn(async (url: string) =>
      imgs[url] ? { ok: true, blob: async () => url } : { ok: false, status: 404 },
    ) as unknown as typeof fetch;
    global.createImageBitmap = jest.fn(async (url: unknown) => {
      const img = imgs[String(url)];
      return { width: img.w, height: img.h, url: String(url), close() {} };
    }) as never;
    global.OffscreenCanvas = class {
      drawn: { url: string; sy: number; sh: number } | null = null;
      getContext() {
        return {
          clearRect() {},
          drawImage: (bmp: { url: string }, sx: number, sy: number, _sw?: number, ch?: number) => {
            const img = imgs[bmp.url];
            this.drawn = { url: bmp.url, sy: ch !== undefined ? sy : 0, sh: ch ?? img.h };
          },
          getImageData: () => {
            const { url, sy, sh: rows } = this.drawn!;
            const img = imgs[url];
            return { data: img.data.subarray(sy * img.w * 4, (sy + rows) * img.w * 4) };
          },
        };
      }
    } as unknown as typeof OffscreenCanvas;

    const grid = await decodeYearGrid(-21000);
    expect(grid.data.length).toBe(18);
    expect(Array.from(grid.data.cellIds).every((id) => (id % 4320) - 2400 >= 3)).toBe(true);
  });
});

// `?spread=1` (lib/adjustedSpread.ts): the adjusted image replaces HYDE's for the years it covers, only while it keeps HYDE's world total.
describe('climate-adjusted spread', () => {
  const LOG_MAX = Math.log1p(5_000_000);
  const levelOf = (people: number) => Math.round((Math.log1p(people) / LOG_MAX) * 1023);
  const px = (...cells: number[]) => new Uint8ClampedArray(cells.flatMap((p) => { const q = levelOf(p); return [q >> 8, q & 255, 0, 255]; }));
  // HYDE_TOTALS[-8000] is 7.46 million: HYDE's image puts it all in cell 0 and 1, the adjusted one moves some to cell 2.
  const hyde = px(5_000_000, 2_460_000, 0);
  const moved = px(5_000_000, 1_460_000, 1_000_000);

  test('reads the adjusted image instead of HYDE\'s, with the same total, and marks the grid adjusted', async () => {
    mockImages({ '/grid/adjusted/humans_-8000.webp?v=3': moved, '/grid/humans_-8000.webp': hyde, '/grid/landuse_-8000.png': 'missing' }, 3, 1);
    const grid = await decodeYearGrid(-8000, { spread: true });
    expect(global.fetch).toHaveBeenCalledWith('/grid/adjusted/humans_-8000.webp?v=3');
    expect(global.fetch).not.toHaveBeenCalledWith('/grid/humans_-8000.webp'); // no extra download
    expect(grid.data.adjusted).toBe(true);
    expect(grid.data.length).toBe(3);
    expect(grid.data.total / 7.46e6).toBeCloseTo(1, 2);
  });

  test('without the flag, or for a year it does not cover, nothing changes', async () => {
    mockImages({ '/grid/adjusted/humans_-8000.webp?v=3': moved, '/grid/humans_-8000.webp': hyde, '/grid/humans_-3000.webp': hyde, '/grid/landuse_-8000.png': 'missing', '/grid/landuse_-3000.png': 'missing' }, 3, 1);
    const off = await decodeYearGrid(-8000);
    expect(off.data.adjusted).toBeUndefined();
    expect(off.data.length).toBe(2);
    const later = await decodeYearGrid(-3000, { spread: true });
    expect(later.data.adjusted).toBeUndefined();
    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/grid/adjusted/'));
  });

  test('an unpublished adjusted image falls back to HYDE\'s, not marked adjusted', async () => {
    mockImages({ '/grid/adjusted/humans_-8000.webp?v=3': 'missing', '/grid/humans_-8000.webp': hyde, '/grid/landuse_-8000.png': 'missing' }, 3, 1);
    const grid = await decodeYearGrid(-8000, { spread: true });
    expect(grid.data.adjusted).toBeUndefined();
    expect(grid.data.length).toBe(2);
  });

  test('an adjusted image that does not keep HYDE\'s world total is refused', async () => {
    mockImages({ '/grid/adjusted/humans_-8000.webp?v=3': px(5_000_000, 0, 0), '/grid/humans_-8000.webp': hyde, '/grid/landuse_-8000.png': 'missing' }, 3, 1);
    const grid = await decodeYearGrid(-8000, { spread: true });
    expect(grid.data.adjusted).toBeUndefined();
    expect(grid.data.total / 7.46e6).toBeCloseTo(1, 2);
  });
});
