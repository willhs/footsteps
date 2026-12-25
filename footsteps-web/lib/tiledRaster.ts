// A world image of numbers (site terrain, distance to water) read whole, or only the tiles under a view
// (footstep-generator/image_tiles.py cuts them from the whole image, pixel for pixel).
//
// The data shape: one world-sized raster per image, and per tile one of
//   not asked  -> loading  -> in        (a failed load goes back to not asked)
// plus the same three states for the whole image, which fills every tile.
// Invariant: a pixel that is not in reads as zero, which is real data ("all land"). So a caller may only read round a
// region that `cover` has resolved for.
import { loads, once } from './loadOnce';

export type Raster = { width: number; height: number; planes: Uint8Array[] };
export type Extent = { west: number; south: number; east: number; north: number };

/** How far past a region its readers look: a cell starting just inside the edge (1/12°) plus the ranker's window round it
 * (2 terrain pixels, another 1/12°), rounded up. */
export const COVER_MARGIN_DEG = 0.25;
/** A view wider than this many tiles reads the whole image instead: one request, and by then most of the bytes. */
export const MAX_TILES = 12;

export type TileId = { col: number; row: number };

/** The tiles under `region` and its margin: row 0 = 90°N, column 0 = 180°W; a region past ±180° wraps. */
export function tilesUnder({ west, south, east, north }: Extent, tileDeg: number): TileId[] {
  const across = 360 / tileDeg;
  const down = 180 / tileDeg;
  const rowOf = (lat: number) => Math.min(down - 1, Math.max(0, Math.floor((90 - lat) / tileDeg)));
  const colOf = (lon: number) => Math.floor((lon + 180) / tileDeg);
  const first = colOf(west - COVER_MARGIN_DEG);
  const cols = Math.min(across, colOf(east + COVER_MARGIN_DEG) - first + 1);
  const out: TileId[] = [];
  for (let row = rowOf(north + COVER_MARGIN_DEG); row <= rowOf(south - COVER_MARGIN_DEG); row++) {
    for (let i = 0; i < cols; i++) out.push({ col: (((first + i) % across) + across) % across, row });
  }
  return out;
}

/**
 * `whole` reads the whole image; `tile` reads one `tileDeg` square of it, `width / (360 / tileDeg)` pixels a side.
 * `cover` resolves with the world raster once every pixel a reader of `region` (no region: of anywhere) can ask for is in.
 * It is the same object every time, so a reader may keep it. A tile that will not load falls back to the whole image.
 */
export function tiledRaster({ width, height, channels, tileDeg, whole, tile }: {
  width: number;
  height: number;
  channels: number;
  tileDeg: number;
  whole: () => Promise<Raster>;
  tile: (id: TileId) => Promise<Raster>;
}): { cover(region?: Extent): Promise<Raster> } {
  let world: Raster | null = null;
  let complete = false;
  const tiles = loads<string, void>();
  const side = width / (360 / tileDeg);

  const readWhole = once(async () => {
    const read = await whole();
    if (world) read.planes.forEach((plane, c) => world!.planes[c].set(plane));
    else world = read;
    complete = true;
  });

  const readTile = ({ col, row }: TileId) => tiles.get(`${col},${row}`, async () => {
    const read = await tile({ col, row });
    if (read.width !== side || read.height !== side) throw new Error(`tile ${row},${col} is ${read.width}×${read.height}, not ${side} a side`);
    if (complete) return; // the whole image came in meanwhile
    world ??= { width, height, planes: Array.from({ length: channels }, () => new Uint8Array(width * height)) };
    if (world.width !== width) throw new Error(`the whole image is ${world.width} wide, its tiles are cut from ${width}`);
    read.planes.forEach((plane, c) => {
      for (let y = 0; y < side; y++) world!.planes[c].set(plane.subarray(y * side, (y + 1) * side), (row * side + y) * width + col * side);
    });
  });

  return {
    async cover(region) {
      const under = region && !complete ? tilesUnder(region, tileDeg) : null;
      if (!under || under.length > MAX_TILES) await readWhole();
      else {
        await Promise.all(under.map(readTile)).catch((error) => {
          console.warn('[tiles] reading the whole image instead', error);
          return readWhole();
        });
      }
      return world!;
    },
  };
}
