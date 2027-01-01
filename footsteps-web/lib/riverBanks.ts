// Nothing stands in a drawn river: the one check the close-up asks. A point is in a river when it is within that river's half drawn
// width (lib/rivers.ts `riverWidthM`) of its line, the same line riversForTile draws. Trees and field patches that are in one are
// left out (lib/trees.ts, layers/fieldsDrape.ts); households, which have to stand somewhere, move to the bank (layers/households.ts
// `ashoreHousehold`); towns move so their market is dry, leave out the roofs that would be in the water and keep doorsteps off it
// (layers/shelters.ts, layers/peopleGen.ts). Lanes and tracks may cross: a ford or bridge is left undrawn.
//
// A river is deliberately not `WorldAt.wet`: riversForTile breaks its own runs where the world is wet, so they would be erased.
import { binKey, riverWidthM, type Rivers } from './rivers';

export type RiverBanks = {
  /** '' with no rivers. Part of `WorldAt.key`, so whatever was built before the rivers loaded is built again. */
  readonly key: string;
  /** Whether a point is within `margin` metres of a river's water (margin at most MARGIN_MAX_M). */
  inRiver(lon: number, lat: number, margin?: number): boolean;
  /** The point itself when it is `margin` clear of every river; otherwise about as far past the bank as it was inside it, on the
   * side it was on, further out where that is another river. */
  ashore(lon: number, lat: number, margin?: number): [number, number];
};

/** Rivers off (`?rivers=0`) or not loaded: nothing is in one and nothing moves. */
export const NO_RIVERS: RiverBanks = { key: '', inRiver: () => false, ashore: (lon, lat) => [lon, lat] };

/** The widest margin that can be asked: a town's market reaches about 100 m and the biggest field piece about 80 m. */
export const MARGIN_MAX_M = 200;
/** Segments are indexed by cells this wide, degrees (about 2 km). */
const CELL_DEG = 0.02;
const M_PER_DEG_LAT = 110_540;
const mPerDegLon = (lat: number) => 111_320 * Math.max(0.05, Math.cos((lat * Math.PI) / 180));
/** Numbers per segment in a cell's list: ax, ay, bx, by (lon, lat), half width (m). */
const STRIDE = 5;
/** Metres past `margin` a moved point lands, so it is clear of the water by the same test. */
const CLEAR_M = 0.5;
/** Most steps further out `ashore` takes where the far side of one bank is another river. */
const MAX_STEPS = 32;

const cache = new WeakMap<Rivers, RiverBanks>();

/** The banks of the loaded rivers (one object per `Rivers`, so it can key a memo). The segment index is built cell by cell, on
 * first ask: trees test tens of thousands of points a tile. */
export function riverBanks(rivers: Rivers): RiverBanks {
  let banks = cache.get(rivers);
  if (banks) return banks;
  const widest = Math.max(...rivers.lines.map((l) => riverWidthM(l.rank)), 0) / 2;
  const padM = widest + MARGIN_MAX_M;
  const cells = new Map<number, Float64Array>();

  /** Every segment that can be within `padM` of some point of a cell. */
  const segmentsIn = (cx: number, cy: number): Float64Array => {
    const key = cy * 100_000 + cx;
    let found = cells.get(key);
    if (found) return found;
    const [west, south] = [cx * CELL_DEG, cy * CELL_DEG];
    const padLat = padM / M_PER_DEG_LAT;
    const padLon = padM / mPerDegLon(Math.abs(south) + CELL_DEG);
    const [w, e, s, n] = [west - padLon, west + CELL_DEG + padLon, south - padLat, south + CELL_DEG + padLat];
    const ids = new Set<number>();
    for (const dlat of [-1, 0, 1]) for (const dlon of [-1, 0, 1]) for (const id of rivers.bins.get(binKey(west + dlon, south + dlat)) ?? []) ids.add(id);
    const out: number[] = [];
    for (const id of ids) {
      const line = rivers.lines[id];
      if (line.east < w || line.west > e || line.north < s || line.south > n) continue;
      const half = riverWidthM(line.rank) / 2;
      const c = line.coords;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const [ax, ay, bx, by] = [c[i], c[i + 1], c[i + 2], c[i + 3]];
        if (Math.max(ax, bx) < w || Math.min(ax, bx) > e || Math.max(ay, by) < s || Math.min(ay, by) > n) continue;
        out.push(ax, ay, bx, by, half);
      }
    }
    found = Float64Array.from(out);
    cells.set(key, found);
    return found;
  };

  /** The river whose water plus `margin` reaches furthest past a point: the nearest point of its line (metres from the point), how
   * far that is, how far it reaches, and the segment's direction. Null when the point is clear. */
  const blocking = (lon: number, lat: number, margin: number) => {
    const segments = segmentsIn(Math.floor(lon / CELL_DEG), Math.floor(lat / CELL_DEG));
    if (!segments.length) return null;
    const kx = mPerDegLon(lat);
    const extra = Math.min(margin, MARGIN_MAX_M);
    let best: { x: number; y: number; d: number; reach: number; ex: number; ey: number } | null = null;
    for (let i = 0; i < segments.length; i += STRIDE) {
      const ax = (segments[i] - lon) * kx, ay = (segments[i + 1] - lat) * M_PER_DEG_LAT;
      const ex = (segments[i + 2] - lon) * kx - ax, ey = (segments[i + 3] - lat) * M_PER_DEG_LAT - ay;
      const len2 = ex * ex + ey * ey;
      const t = len2 > 0 ? Math.min(1, Math.max(0, -(ax * ex + ay * ey) / len2)) : 0;
      const x = ax + ex * t, y = ay + ey * t;
      const reach = segments[i + 4] + extra;
      const d2 = x * x + y * y;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      if (!best || reach - d > best.reach - best.d) best = { x, y, d, reach, ex, ey };
    }
    return best;
  };

  banks = {
    key: 'rivers',
    inRiver: (lon, lat, margin = 0) => blocking(lon, lat, margin) !== null,
    ashore(lon, lat, margin = 0) {
      const hit = blocking(lon, lat, margin);
      if (!hit) return [lon, lat];
      // Away from the line, through the point; a point on the line itself goes out square to it.
      const len = Math.hypot(hit.ex, hit.ey) || 1;
      const [ux, uy] = hit.d > 0.1 ? [-hit.x / hit.d, -hit.y / hit.d] : [-hit.ey / len, hit.ex / len];
      const kx = mPerDegLon(lat);
      let out: [number, number] = [lon, lat];
      for (let step = 0; step < MAX_STEPS; step++) {
        const from = 2 * hit.reach - hit.d + CLEAR_M + step * hit.reach;
        out = [lon + (hit.x + ux * from) / kx, lat + (hit.y + uy * from) / M_PER_DEG_LAT];
        if (!blocking(out[0], out[1], margin)) break;
      }
      return out;
    },
  };
  cache.set(rivers, banks);
  return banks;
}
