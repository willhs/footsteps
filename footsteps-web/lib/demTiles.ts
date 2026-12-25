// Elevation (DEM) tiles: AWS Terrarium PNGs, the one place they are named, fetched, decoded, cached and read back as heights.
//
//   DEM_TILE_URLS, demTileUrl     where a tile is (two hostnames, the same bytes; a tile always asks the same one, so the HTTP cache hits)
//   terrariumHeights, TERRARIUM_GLSL   Terrarium pixels to metres, on the CPU and on the GPU (layers/TerrainReliefLayer.ts)
//   fetchDemHeights(url, signal)  one tile's heights, uncached (a deck.gl TileLayer keeps its own cache: layers/Close3DLayer.ts)
//   fetchGroundHeights(url, index, signal)   the same with the sea floor the fine tiles lack put back (the close-up ground's tiles)
//   demTile(z, x, y)              one tile's heights, cached here (coarse readers: the camera lift, hooks/useGroundLift.ts, and the snow
//                                 line's cell means, lib/snowLine.ts)
//   highestNear(lon, lat, z, px)  the highest ground within `px` pixels of a point, from a cached tile
//   rememberGround / heightAt     the close-up's drawn tiles, kept so what is drawn outside the close-up layer (people, footprints, hearth
//                                 smoke and firelight) stands on, and keeps off, the same ground: `heightAt`, `wetAt`, `drawnGroundZ`
//
// The drawn-tile registry holds only the tiles the close-up meshes (Close3DLayer calls `rememberGround`), never the coarse tiles: `heightAt`
// answers from the newest covering tile, which is the finest, and must agree with the mesh under the dwellings.
import { EXAGGERATION, meshTop, type Bbox } from './close3d';
import { readDataImage } from './dataImage';
import { loads } from './loadOnce';
import { ZERO_NOISE, type WorldAt } from './worldAt';

/** AWS Terrarium elevation tiles. The bucket answers on two hostnames with the same bytes; both serve HTTP/1.1 only, so the
 * browser opens six connections to each. deck.gl's TileLayer spreads tiles over the templates by tile id (stable per tile,
 * so the HTTP cache still hits), which doubles how many tiles are in flight from a far-away (NZ to us-east-1) bucket. */
export const DEM_TILE_URLS = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
];
/** Requests in flight per elevation TileLayer: six per hostname. */
export const DEM_MAX_REQUESTS = 6 * DEM_TILE_URLS.length;
/** Pixels across a Terrarium tile. */
export const DEM_TILE_PX = 256;

/** Terrarium's encoding: metres = R × 256 + G + B / 256 − 32768. */
const TERRARIUM_OFFSET_M = 32768;

/** The tile's URL on one of the two hostnames, by tile (the same one every time). */
export function demTileUrl(z: number, x: number, y: number): string {
  return DEM_TILE_URLS[(x + y) % DEM_TILE_URLS.length].replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
}

/** Terrarium PNG pixels to metres. */
export function terrariumHeights(rgba: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - TERRARIUM_OFFSET_M;
  return out;
}

/** The same decoding in GLSL, from a texture's 0..1 rgb. Linear RGB weights commute with bilinear filtering, so a filtered sample decodes
 * to the filtered height: four hardware samples per slope instead of sixteen texelFetch calls. */
export const TERRARIUM_GLSL = /* glsl */ `
float terrariumHeight(vec3 rgb) {
  return dot(rgb, vec3(65280.0, 255.0, 0.99609375)) - ${TERRARIUM_OFFSET_M.toFixed(1)};
}
`;

/** A tile's heights (m), fetched and decoded on a canvas, untouched by colour management. Not cached. */
export async function fetchDemHeights(url: string, signal?: AbortSignal): Promise<Float32Array> {
  return terrariumHeights((await readDataImage(url, 'DEM', signal)).data);
}

/** Coarse tiles kept for `demTile`, newest last (each 256 KB). */
const MAX_CACHED = 16;
const cached = loads<string, Float32Array>(MAX_CACHED);
let fetchHeights: (url: string) => Promise<Float32Array> = (url) => fetchDemHeights(url);

/** Tests: load tiles with this instead of the network. */
export function setDemFetcher(fetcher: (url: string) => Promise<Float32Array>): void {
  fetchHeights = fetcher;
  cached.clear();
}

/** One tile's heights, cached (a failed fetch is forgotten, so the next ask tries again). */
export function demTile(z: number, x: number, y: number): Promise<Float32Array> {
  return cached.get(`${z}/${x}/${y}`, () => fetchHeights(demTileUrl(z, x, y)));
}

/** The tile at zoom `z` holding a point, and the point's pixel inside it. */
export function demPixel(lon: number, lat: number, z: number): { x: number; y: number; px: number; py: number } {
  const n = 2 ** z;
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const [x, y] = [Math.floor(fx), Math.floor(fy)];
  return { x: ((x % n) + n) % n, y: Math.min(n - 1, Math.max(0, y)), px: Math.floor((fx - x) * DEM_TILE_PX), py: Math.floor((fy - y) * DEM_TILE_PX) };
}

/** From the zoom after this, the tiles hold 0 m in place of the sea floor over most seas (the Atlantic is -4352 m at zoom 10 and 0 at 11; Java and the
 * Aegean the same; the English Channel keeps its depths. Read from the tiles, 2026-12-25). */
export const SEA_FLOOR_ZOOM = 10;

/** Puts the sea floor of the covering zoom SEA_FLOOR_ZOOM tile (`coarse`) into a finer tile where that has the 0 m fill, in place. Without it the
 * sea turned from deep blue to shallow teal at zoom ~10.5, and a shelf still under the Ice Age's lower sea turned to land. */
export function restoreSeaFloor(heights: Float32Array, { z, x, y }: { z: number; x: number; y: number }, coarse: Float32Array): void {
  const scale = 2 ** (z - SEA_FLOOR_ZOOM);
  const last = DEM_TILE_PX - 1;
  const [left, top] = [(x % scale) * DEM_TILE_PX, (y % scale) * DEM_TILE_PX];
  for (let j = 0; j < DEM_TILE_PX; j++) {
    const fy = Math.min(last, Math.max(0, (top + j + 0.5) / scale - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(last, y0 + 1);
    for (let i = 0; i < DEM_TILE_PX; i++) {
      const at = j * DEM_TILE_PX + i;
      if (Math.abs(heights[at]) > ZERO_NOISE) continue;
      const fx = Math.min(last, Math.max(0, (left + i + 0.5) / scale - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(last, x0 + 1);
      const north = coarse[y0 * DEM_TILE_PX + x0] * (1 - fx + x0) + coarse[y0 * DEM_TILE_PX + x1] * (fx - x0);
      const south = coarse[y1 * DEM_TILE_PX + x0] * (1 - fx + x0) + coarse[y1 * DEM_TILE_PX + x1] * (fx - x0);
      const floor = north * (1 - fy + y0) + south * (fy - y0);
      if (floor < heights[at]) heights[at] = floor;
    }
  }
}

/** A tile's heights for the close-up ground, with the sea floor in (restoreSeaFloor). */
export async function fetchGroundHeights(url: string, index: { z: number; x: number; y: number }, signal?: AbortSignal): Promise<Float32Array> {
  const heights = await fetchDemHeights(url, signal);
  if (index.z <= SEA_FLOOR_ZOOM || !heights.some((h) => Math.abs(h) <= ZERO_NOISE)) return heights;
  const up = index.z - SEA_FLOOR_ZOOM;
  // Without the coarse tile the fill still counts as sea near today's sea level (lib/worldAt.ts tileWater).
  const coarse = await demTile(SEA_FLOOR_ZOOM, index.x >> up, index.y >> up).catch(() => null);
  if (coarse) restoreSeaFloor(heights, index, coarse);
  return heights;
}

/** Highest ground (m) within `reachPx` pixels of a point in the zoom-`z` tile holding it; 0 when unknown (the tile failed) or under the sea. */
export async function highestNear(lon: number, lat: number, z: number, reachPx: number): Promise<number> {
  const { x, y, px, py } = demPixel(lon, lat, z);
  const h = await demTile(z, x, y).catch(() => null);
  if (!h) return 0;
  let best = 0;
  for (let j = Math.max(0, py - reachPx); j <= Math.min(DEM_TILE_PX - 1, py + reachPx); j++)
    for (let i = Math.max(0, px - reachPx); i <= Math.min(DEM_TILE_PX - 1, px + reachPx); i++) best = Math.max(best, h[j * DEM_TILE_PX + i]);
  return best;
}

// --- The close-up's drawn tiles ------------------------------------------------------------------------------------------------------

/** The ground height under a point of a tile, metres (unexaggerated), or null outside the tile. The ground mesh has a vertex every MESH_STEP
 * pixels and slopes between them, so a pixel sample can sit under it on a hill: this is the highest of the four vertices round the point
 * (the surface there is never above it). */
export function groundAt(heights: Float32Array, bbox: Bbox, lon: number, lat: number): number | null {
  const u = (lon - bbox.west) / (bbox.east - bbox.west);
  const w = (bbox.north - lat) / (bbox.north - bbox.south);
  if (u < 0 || u >= 1 || w < 0 || w >= 1) return null;
  return meshTop(heights, u * DEM_TILE_PX, w * DEM_TILE_PX);
}

/** The close-up keeps about this many tiles (Close3DLayer `maxCacheSize`); so does this, newest last. */
const MAX_TILES = 128;
const loaded = new Map<string, { bbox: Bbox; heights: Float32Array }>();
/** `loaded`, newest first: kept, as `heightAt` is asked for every person on screen. */
let newest: { bbox: Bbox; heights: Float32Array }[] = [];
const listeners = new Set<() => void>();
let version = 0;
let pending = false;

/** Keep a drawn tile's heights (Close3DLayer, as each tile loads), and tell the listeners (once for a burst of tiles). */
export function rememberGround(key: string, bbox: Bbox, heights: Float32Array): void {
  loaded.delete(key);
  loaded.set(key, { bbox, heights });
  if (loaded.size > MAX_TILES) loaded.delete(loaded.keys().next().value as string);
  newest = [...loaded.values()].reverse();
  if (pending) return;
  pending = true;
  setTimeout(() => {
    pending = false;
    version++;
    listeners.forEach((fn) => fn());
  }, 150);
}

/** `useSyncExternalStore` parts: changes when a drawn tile has been added. */
export const subscribeGround = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const groundVersion = () => version;

/** The ground height (m, unexaggerated) under a point in the newest drawn tile covering it (the finest), or null where none is loaded. */
export function heightAt(lon: number, lat: number): number | null {
  for (const tile of newest) {
    const h = groundAt(tile.heights, tile.bbox, lon, lat);
    if (h !== null) return h;
  }
  return null;
}

/** Whether the ground under a point, in a drawn tile (the newest covering it, which is the finest), is sea, past water or ice in `world`.
 * The hearths' smoke and firelight are drawn above all the tiles (a layer inside one tile would be painted over by the next), so they ask
 * here to keep off water. Where no tile is loaded yet a place is not called wet. */
export function wetAt(lon: number, lat: number, world: WorldAt): boolean {
  const h = heightAt(lon, lat);
  return h !== null && world.wet(lon, lat, h);
}

/** Drawn heights by place (~10 m), for the current set of drawn tiles; emptied when a tile is added. */
const drawnCache = new Map<number, number>();
let drawnFor = -1;

/** Where something standing on the close-up ground is drawn (deck.gl z, metres): the ground's height × the close-up's relief factor, never
 * below the sea's surface (z = 0), 0 where no tile is loaded. People, their footprints, hearth smoke and firelight use it so they stand where
 * the dwellings and fields are (before 2026-11-28 they stayed at z = 0, and in a tilted view a village's people sat off to one side of its
 * huts as a pale patch). Cached per ~10 m, so thousands of people cost one tile search each per tile load. */
export function drawnGroundZ(lon: number, lat: number): number {
  if (drawnFor !== version) {
    drawnCache.clear();
    drawnFor = version;
  }
  const key = Math.round((lon + 180) * 1e4) * 4e6 + Math.round((lat + 90) * 1e4);
  let z = drawnCache.get(key);
  if (z === undefined) {
    z = Math.max(0, heightAt(lon, lat) ?? 0) * EXAGGERATION;
    drawnCache.set(key, z);
  }
  return z;
}
