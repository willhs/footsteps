import {
  restoreSeaFloor,
  SEA_FLOOR_ZOOM,
  DEM_TILE_URLS,
  TERRARIUM_GLSL,
  demPixel,
  demTile,
  demTileUrl,
  groundAt,
  heightAt,
  highestNear,
  rememberGround,
  setDemFetcher,
  terrariumHeights,
  wetAt,
} from './demTiles';
import { worldFrom } from './worldAt';

// One drawn tile of ground at 300 m: the hearths' smoke reads it back (hooks/useSmokeLayer.ts).
const bbox = { west: 31.0, east: 31.1, south: 30.0, north: 30.1 };
rememberGround('13/0/0', bbox, new Float32Array(256 * 256).fill(300));

test('a hearth is over water where the world says sea, past water or ice, and nowhere without a loaded tile', () => {
  const lake = { key: 'mega-chad', levelAt: (lon: number, _lat: number, h: number) => (lon < 31.03 && h < 329 ? 329 : null) };
  const ice = { key: 'ice22500', shareAt: (lon: number) => (lon > 31.07 ? 1 : 0) };
  const world = worldFrom({ seaLevel: 0, lake, ice });
  expect(wetAt(31.01, 30.05, world)).toBe(true); // in the lake
  expect(wetAt(31.05, 30.05, world)).toBe(false);
  expect(wetAt(31.09, 30.05, world)).toBe(true); // on the ice
  expect(wetAt(31.05, 30.05, worldFrom({ seaLevel: 300 }))).toBe(true); // the sea at the ground's height
  expect(wetAt(40, 30.05, worldFrom({ seaLevel: 1000 }))).toBe(false); // no tile loaded there
});

test('Terrarium pixels decode to metres, and the GLSL twin uses the same offset', () => {
  // 32768 + 1000.5 m = 131 * 256 + 232 + 128 / 256
  const h = terrariumHeights(Uint8ClampedArray.of(131, 232, 128, 255));
  expect(h[0]).toBeCloseTo(1000.5);
  // GLSL reads 0..1 channels: R × 255 × 256 = 65280, G × 255, B × 255 / 256.
  expect(TERRARIUM_GLSL).toContain('vec3(65280.0, 255.0, 0.99609375)) - 32768.0');
});

test('a tile always asks the same one of the two hostnames', () => {
  expect(demTileUrl(10, 3, 4)).toBe(demTileUrl(10, 3, 4));
  expect(demTileUrl(10, 3, 4)).toBe(DEM_TILE_URLS[1].replace('{z}', '10').replace('{x}', '3').replace('{y}', '4'));
  expect(demTileUrl(10, 3, 5)).toBe(DEM_TILE_URLS[0].replace('{z}', '10').replace('{x}', '3').replace('{y}', '5'));
});

test('the newest drawn tile over a point answers its height; outside every tile there is none', () => {
  const inner = { west: 31.04, east: 31.06, south: 30.04, north: 30.06 };
  rememberGround('15/0/0', inner, new Float32Array(256 * 256).fill(120));
  expect(heightAt(31.05, 30.05)).toBe(120);
  expect(heightAt(31.02, 30.02)).toBe(300);
  expect(heightAt(50, 50)).toBeNull();
  expect(groundAt(new Float32Array(256 * 256), bbox, 32, 30.05)).toBeNull();
});

describe('cached tiles', () => {
  afterEach(() => setDemFetcher(() => Promise.reject(new Error('no network in tests'))));

  test('a tile is fetched once, and again after a failure', async () => {
    const asked: string[] = [];
    let fail = true;
    setDemFetcher(async (url) => {
      asked.push(url);
      if (fail) throw new Error('DEM 503');
      return new Float32Array(256 * 256).fill(7);
    });
    await expect(demTile(6, 1, 2)).rejects.toThrow('DEM 503');
    fail = false;
    expect((await demTile(6, 1, 2))[0]).toBe(7);
    expect((await demTile(6, 1, 2))[0]).toBe(7);
    expect(asked).toEqual([demTileUrl(6, 1, 2), demTileUrl(6, 1, 2)]);
  });

  test('highestNear reads the highest pixel within reach of the point, and 0 when the tile fails', async () => {
    const { px, py } = demPixel(10.123, 46.456, 10);
    setDemFetcher(async () => {
      const h = new Float32Array(256 * 256).fill(400);
      h[Math.min(255, py + 2) * 256 + Math.min(255, px + 1)] = 2500; // inside a 2-pixel reach
      h[Math.min(255, py + 3) * 256 + px] = 9000; // outside it
      return h;
    });
    expect(await highestNear(10.123, 46.456, 10, 2)).toBe(2500);
    setDemFetcher(() => Promise.reject(new Error('offline')));
    expect(await highestNear(10.123, 46.456, 10, 2)).toBe(0);
  });
});

describe('the sea floor the fine elevation tiles lack', () => {
  const PX = 256;
  /** The zoom-10 tile: 100 m of water in its west half, land in its east. */
  const coarse = Float32Array.from({ length: PX * PX }, (_, i) => (i % PX < PX / 2 ? -100 : 40));
  /** Two zooms finer, so four of these tiles span the coarse one. */
  const z = SEA_FLOOR_ZOOM + 2;

  test('the 0 m fill, and its ripples, take the depth of the coarser tile', () => {
    const heights = new Float32Array(PX * PX).fill(0);
    heights[5] = 0.05;
    restoreSeaFloor(heights, { z, x: 4, y: 8 }, coarse);
    expect(heights.every((h) => h === -100)).toBe(true);
  });

  test('measured heights stay, and so does low ground the coarser tile has as land', () => {
    const measured = new Float32Array(PX * PX).fill(-30);
    restoreSeaFloor(measured, { z, x: 4, y: 8 }, coarse);
    expect(measured.every((h) => h === -30)).toBe(true);

    const lowGround = new Float32Array(PX * PX).fill(0);
    restoreSeaFloor(lowGround, { z, x: 7, y: 8 }, coarse); // the coarse tile's easternmost quarter
    expect(lowGround.every((h) => h === 0)).toBe(true);
  });
});
