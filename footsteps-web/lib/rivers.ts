// Rivers in the close-up 3D: Natural Earth 10m river centrelines (present-day courses), baked by footstep-generator/rivers_asset.py
// into public/water/rivers.json and draped on each ground tile as a path (layers/Close3DLayer.ts). Before this the app had no river
// geometry at close-up zooms, only the ~9 km freshwater-distance grid, so even the Nile did not show.
//
// Courses are today's: a river that moved (the Yellow River, the Nile's delta branches) is drawn where it runs now, and the 1:10
// million source is good to a few hundred metres to a km, so a river can sit on a valley side rather than its floor. Rivers are not
// drawn under the ice sheet, in the sea or in past water.
import { EXAGGERATION, MESH_STEP, meshTop, type Bbox, type Ground } from './close3d';
import { dataUrl } from './dataFiles';
import { once } from './loadOnce';
import { ICE_BIOME, type WorldAt } from './worldAt';

type RiversFile = { version: 1; scale: number; rivers: number[][] };
/** One decoded river line: Natural Earth scalerank (0 largest) and lon, lat pairs, smoothed.
 * `boxes`: west, east, south, north of each run of BOX_POINTS points (and the next run's first), so a search skips the far ones. */
export type RiverLine = { rank: number; coords: Float64Array; west: number; east: number; south: number; north: number; boxes: Float64Array };
export type Rivers = { lines: RiverLine[]; bins: Map<number, number[]> };

/** Drawn width in metres by scalerank: the Nile and the Amazon (0-1) several hundred metres, the smallest mapped streams tens. */
export const RIVER_WIDTH_M = [800, 600, 400, 300, 200, 150, 100, 70, 50, 35, 25];
/** `RIVER_WIDTH_M` for a scalerank off either end of the table too. */
export const riverWidthM = (rank: number) => RIVER_WIDTH_M[Math.min(RIVER_WIDTH_M.length - 1, Math.max(0, rank))];
/** Never thinner than this on screen, so a stream stays a line from afar. */
export const RIVER_MIN_PX = 1.2;
/** River water as it looks from above: a dark, slightly green blue (the Nile at Luxor, the Danube), not the teal of shallow sea, which read
 * as painted on. Silty rivers (the Yellow River, the Amazon's white-water tributaries) are browner; one colour is used for all. */
export const RIVER_RGB: [number, number, number] = [52, 86, 92];
/** Drawn metres a river stands above the ground under it, so the relief does not cut it. */
const LIFT_M = 2;

/** Points to a box of `RiverLine.boxes`. */
export const BOX_POINTS = 16;

function boxesOf(coords: Float64Array): Float64Array {
  const points = coords.length / 2;
  const boxes = new Float64Array(Math.max(1, Math.ceil((points - 1) / BOX_POINTS)) * 4);
  for (let b = 0; b * 4 < boxes.length; b++) {
    let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let p = b * BOX_POINTS; p <= Math.min(points - 1, (b + 1) * BOX_POINTS); p++) {
      west = Math.min(west, coords[p * 2]); east = Math.max(east, coords[p * 2]);
      south = Math.min(south, coords[p * 2 + 1]); north = Math.max(north, coords[p * 2 + 1]);
    }
    boxes.set([west, east, south, north], b * 4);
  }
  return boxes;
}

/** The key in `Rivers.bins` of the 1° cell holding a point. */
export const binKey = (lon: number, lat: number) => (Math.floor(lat) + 90) * 360 + (Math.floor(lon) + 180);

/** Chaikin corner cutting, `rounds` times, keeping both ends: the simplified source's corners read as kinks up close. */
export function smooth(coords: Float64Array, rounds = 2): Float64Array {
  let c = coords;
  for (let r = 0; r < rounds; r++) {
    const n = c.length / 2;
    if (n < 3) return c;
    const out = new Float64Array(4 * n);
    let k = 0;
    out[k++] = c[0];
    out[k++] = c[1];
    for (let i = 0; i < n - 1; i++) {
      const ax = c[i * 2], ay = c[i * 2 + 1], bx = c[i * 2 + 2], by = c[i * 2 + 3];
      if (i > 0) { out[k++] = 0.75 * ax + 0.25 * bx; out[k++] = 0.75 * ay + 0.25 * by; }
      if (i < n - 2) { out[k++] = 0.25 * ax + 0.75 * bx; out[k++] = 0.25 * ay + 0.75 * by; }
    }
    out[k++] = c[(n - 1) * 2];
    out[k++] = c[(n - 1) * 2 + 1];
    c = out.slice(0, k);
  }
  return c;
}

/** The file's integer deltas as smoothed lines, indexed by the 1° cells their points fall in. */
export function decodeRivers(file: RiversFile): Rivers {
  const lines: RiverLine[] = [];
  const bins = new Map<number, number[]>();
  for (const row of file.rivers) {
    const n = (row.length - 1) / 2;
    const raw = new Float64Array(n * 2);
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      x += row[1 + i * 2];
      y += row[2 + i * 2];
      raw[i * 2] = x / file.scale;
      raw[i * 2 + 1] = y / file.scale;
    }
    const coords = smooth(raw);
    let west = 180, east = -180, south = 90, north = -90;
    const keys = new Set<number>();
    for (let i = 0; i < coords.length; i += 2) {
      west = Math.min(west, coords[i]); east = Math.max(east, coords[i]);
      south = Math.min(south, coords[i + 1]); north = Math.max(north, coords[i + 1]);
      keys.add(binKey(coords[i], coords[i + 1]));
    }
    const id = lines.push({ rank: row[0], coords, west, east, south, north, boxes: boxesOf(coords) }) - 1;
    for (const key of keys) {
      const list = bins.get(key);
      if (list) list.push(id);
      else bins.set(key, [id]);
    }
  }
  return { lines, bins };
}

/** The rivers, fetched once per page load. */
export const loadRivers = once(async (): Promise<Rivers> => {
  const response = await fetch(dataUrl('water', 'rivers'));
  if (!response.ok) throw new Error(`rivers.json: HTTP ${response.status}`);
  return decodeRivers((await response.json()) as RiversFile);
});

export type RiverPath = { path: [number, number, number][]; width: number };

/** The rivers on one ground tile, densified to its mesh spacing and set on the drawn surface: each point at the highest of the four mesh
 * vertices round it (plus a lift), so the flat triangles between vertices never hide it. A run stops where the world (lib/worldAt.ts) says
 * sea, past water or ice, on the ground's own ice (Krapp's glaciers), and outside the tile. */
export function riversForTile(rivers: Rivers, heights: Float32Array, bbox: Bbox, world: WorldAt, ground: Ground): RiverPath[] {
  const { west, east, south, north } = bbox;
  const ids = new Set<number>();
  for (let lat = Math.floor(south); lat <= Math.floor(north); lat++)
    for (let lon = Math.floor(west); lon <= Math.floor(east); lon++) for (const id of rivers.bins.get(binKey(lon, lat)) ?? []) ids.add(id);
  if (!ids.size) return [];
  const size = 256;
  const cell = (east - west) / (size / MESH_STEP); // degrees of longitude between mesh vertices
  const at = (px: number, py: number) => heights[Math.min(size - 1, Math.max(0, py)) * size + Math.min(size - 1, Math.max(0, px))];
  /** Drawn height at a point inside the tile, or null where no river should show. */
  const surface = (lon: number, lat: number): number | null => {
    const fx = ((lon - west) / (east - west)) * size;
    const fy = ((north - lat) / (north - south)) * size;
    const h = at(Math.floor(fx), Math.floor(fy));
    if (world.wet(lon, lat, h) || ground.biomeAt(lon, lat) === ICE_BIOME) return null;
    return Math.max(h, meshTop(heights, fx, fy));
  };
  const inside = (lon: number, lat: number) => lon >= west && lon <= east && lat >= south && lat <= north;
  const out: RiverPath[] = [];
  for (const id of ids) {
    const line = rivers.lines[id];
    if (line.east < west || line.west > east || line.north < south || line.south > north) continue;
    const width = riverWidthM(line.rank);
    let run: [number, number, number][] = [];
    const flush = () => {
      if (run.length >= 2) out.push({ path: run, width });
      run = [];
    };
    const c = line.coords;
    for (let i = 0; i + 2 < c.length; i += 2) {
      const ax = c[i], ay = c[i + 1], bx = c[i + 2], by = c[i + 3];
      if (Math.max(ax, bx) < west || Math.min(ax, bx) > east || Math.max(ay, by) < south || Math.min(ay, by) > north) {
        flush();
        continue;
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / cell));
      for (let s = run.length ? 1 : 0; s <= steps; s++) {
        const lon = ax + ((bx - ax) * s) / steps;
        const lat = ay + ((by - ay) * s) / steps;
        const h = inside(lon, lat) ? surface(lon, lat) : null;
        if (h === null) flush();
        else run.push([lon, lat, h * EXAGGERATION + LIFT_M]);
      }
    }
    flush();
  }
  return out;
}
