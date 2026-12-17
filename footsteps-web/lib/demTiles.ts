// Elevation (DEM) tiles: AWS Terrarium PNGs, the one place they are named, fetched, decoded, cached and read back as heights.
//
//   DEM_TILE_URLS, demTileUrl     where a tile is (two hostnames, the same bytes; a tile always asks the same one, so the HTTP cache hits)
//   terrariumHeights, TERRARIUM_GLSL   Terrarium pixels to metres, on the CPU and on the GPU (layers/TerrainReliefLayer.ts)
//   fetchDemHeights(url, signal)  one tile's heights, uncached (a deck.gl TileLayer keeps its own cache: layers/Close3DLayer.ts)
//   demTile(z, x, y)              one tile's heights, cached here (coarse readers: the camera lift, hooks/useGroundLift.ts, and the snow
//                                 line's cell means, lib/snowLine.ts)
//   highestNear(lon, lat, z, px)  the highest ground within `px` pixels of a point, from a cached tile
//   rememberGround / heightAt     the close-up's drawn tiles, kept so what is drawn outside the close-up layer (people, footprints, hearth
//                                 smoke and firelight) stands on, and keeps off, the same ground: `heightAt`, `wetAt`, `drawnGroundZ`
//
// The drawn-tile registry holds only the tiles the close-up meshes (Close3DLayer calls `rememberGround`), never the coarse tiles: `heightAt`
// answers from the newest covering tile, which is the finest, and must agree with the mesh under the dwellings.
import { EXAGGERATION, meshTop, type Bbox } from './close3d';
import type { WorldAt } from './worldAt';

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
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`DEM ${r.status}`);
  const bitmap = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return terrariumHeights(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
}

/** Coarse tiles kept for `demTile`, newest last (each 256 KB). */
const MAX_CACHED = 16;
const cached = new Map<string, Promise<Float32Array>>();
let fetchHeights: (url: string) => Promise<Float32Array> = (url) => fetchDemHeights(url);

/** Tests: load tiles with this instead of the network. */
export function setDemFetcher(fetcher: (url: string) => Promise<Float32Array>): void {
  fetchHeights = fetcher;
  cached.clear();
}

/** One tile's heights, cached (a failed fetch is forgotten, so the next ask tries again). */
export function demTile(z: number, x: number, y: number): Promise<Float32Array> {
  const key = `${z}/${x}/${y}`;
  let p = cached.get(key);
  if (p) {
    cached.delete(key);
    cached.set(key, p);
    return p;
  }
  p = fetchHeights(demTileUrl(z, x, y));
  p.catch(() => {
    if (cached.get(key) === p) cached.delete(key);
  });
  cached.set(key, p);
  if (cached.size > MAX_CACHED) cached.delete(cached.keys().next().value as string);
  return p;
}

/** The tile at zoom `z` holding a point, and the point's pixel inside it. */
export function demPixel(lon: number, lat: number, z: number): { x: number; y: number; px: number; py: number } {
  const n = 2 ** z;
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const [x, y] = [Math.floor(fx), Math.floor(fy)];
  return { x: ((x % n) + n) % n, y: Math.min(n - 1, Math.max(0, y)), px: Math.floor((fx - x) * DEM_TILE_PX), py: Math.floor((fy - y) * DEM_TILE_PX) };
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
const listeners = new Set<() => void>();
let version = 0;
let pending = false;

/** Keep a drawn tile's heights (Close3DLayer, as each tile loads), and tell the listeners (once for a burst of tiles). */
export function rememberGround(key: string, bbox: Bbox, heights: Float32Array): void {
  loaded.delete(key);
  loaded.set(key, { bbox, heights });
  if (loaded.size > MAX_TILES) loaded.delete(loaded.keys().next().value as string);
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
  const tiles = [...loaded.values()];
  for (let i = tiles.length - 1; i >= 0; i--) {
    const h = groundAt(tiles[i].heights, tiles[i].bbox, lon, lat);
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
