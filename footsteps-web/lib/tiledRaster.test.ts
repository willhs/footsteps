// A view reads the tiles under it into the same world raster the whole image would fill.
import { tiledRaster, tilesUnder, type Raster, type TileId } from './tiledRaster';

// A 24 × 12 world in 30° tiles: 2 pixels a tile side, each pixel a different number.
const WIDTH = 24;
const HEIGHT = 12;
const SIDE = 2;
const pixel = (x: number, y: number) => (y * WIDTH + x) % 251 + 1;
const image = (x0: number, y0: number, width: number, height: number): Raster => ({
  width,
  height,
  planes: [Uint8Array.from({ length: width * height }, (_, i) => pixel(x0 + (i % width), y0 + Math.floor(i / width)))],
});
const make = (tile = async ({ col, row }: TileId) => image(col * SIDE, row * SIDE, SIDE, SIDE)) => {
  const whole = jest.fn(async () => image(0, 0, WIDTH, HEIGHT));
  const tiles = jest.fn(tile);
  return { whole, tiles, raster: tiledRaster({ width: WIDTH, height: HEIGHT, channels: 1, tileDeg: 30, whole, tile: tiles }) };
};
/** Rome: tile col 6, row 1 → pixels x 12..13, y 2..3. */
const ROME = { west: 12, south: 41, east: 13, north: 43 };

test('the tiles under a region include its margin, and wrap across the antimeridian', () => {
  expect(tilesUnder(ROME, 30)).toEqual([{ col: 6, row: 1 }]);
  expect(tilesUnder({ west: 29.9, south: 41, east: 29.9, north: 43 }, 30)).toEqual([{ col: 6, row: 1 }, { col: 7, row: 1 }]);
  expect(tilesUnder({ west: 179, south: -1, east: 181, north: 1 }, 30)).toEqual([
    { col: 11, row: 2 }, { col: 0, row: 2 }, { col: 11, row: 3 }, { col: 0, row: 3 },
  ]);
  expect(tilesUnder({ west: -180, south: -90, east: 180, north: 90 }, 30)).toHaveLength(72);
});

test('a view reads only its tiles, each once, and they sit where the whole image has them', async () => {
  const { raster, whole, tiles } = make();
  const [a, b] = await Promise.all([raster.cover(ROME), raster.cover(ROME)]);
  expect(a).toBe(b);
  expect(tiles).toHaveBeenCalledTimes(1);
  expect(whole).not.toHaveBeenCalled();
  for (const [x, y] of [[12, 2], [13, 3]]) expect(a.planes[0][y * WIDTH + x]).toBe(pixel(x, y));
  expect(a.planes[0][0]).toBe(0); // not under the view
});

test('the whole image later fills the raster a reader already holds', async () => {
  const { raster } = make();
  const view = await raster.cover(ROME);
  const world = await raster.cover();
  expect(world).toBe(view);
  expect(world.planes[0]).toEqual(image(0, 0, WIDTH, HEIGHT).planes[0]);
});

test('once the whole image is in, a view reads nothing more', async () => {
  const { raster, tiles } = make();
  await raster.cover();
  await raster.cover(ROME);
  expect(tiles).not.toHaveBeenCalled();
});

test('a view wider than a handful of tiles reads the whole image', async () => {
  const { raster, whole, tiles } = make();
  await raster.cover({ west: -90, south: -20, east: 90, north: 70 });
  expect(whole).toHaveBeenCalledTimes(1);
  expect(tiles).not.toHaveBeenCalled();
});

test('a tile that will not load falls back to the whole image', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { raster, whole } = make(async () => { throw new Error('HTTP 404'); });
  const world = await raster.cover(ROME);
  expect(whole).toHaveBeenCalledTimes(1);
  expect(world.planes[0][2 * WIDTH + 12]).toBe(pixel(12, 2));
  warn.mockRestore();
});
