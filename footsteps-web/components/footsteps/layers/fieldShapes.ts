// The shapes of the land patches: low ground-hugging quads and worn tracks, as fieldsDrape.ts drapes them. Each function lays one shape out
// from a spot and its seed; how much land and where is the caller's (fields.ts), and what grows on it and its colour are fieldCrops.ts's.
import { FALLOW_SHARE, LOOKS, type Use } from './fieldCrops';
import { offsetByMetres, metresPerDegree } from './households';
import { LANE_HALF_WIDTH_M, onLane, type TownPlan } from '@/lib/townPlan';
import { hash3, hash32, hi16, lo16 } from '@/lib/rng';

export type Rgb = [number, number, number];
export type Corner = [number, number];

/** What a patch of land is. A `wash` patch (grass grazed paler) is painted into the ground's own colours, not laid on it as a shape; it is
 * one spoke of a fan round its first corner, strongest there and fading out to the rim. */
export type AreaKind = 'field' | 'fallow' | 'pasture' | 'garden' | 'corral' | 'grazed' | 'clearing' | 'market';
/** A ground quad, corners in order round it (lon, lat). */
export type AreaPatch = { kind: AreaKind; corners: [Corner, Corner, Corner, Corner]; rgb: Rgb; wash: boolean };
/** A stretch of worn track from `line[0]` to `line[1]`; its width is set when it is draped (a pixel or two on screen), at least `width`
 * metres when given (a town's lanes, lib/townPlan.ts). */
export type PathPatch = { kind: 'path'; line: [Corner, Corner]; rgb: Rgb; wash: false; width?: number };
export type LandPatch = AreaPatch | PathPatch;

/** Where a shape is laid out from, and the seed that makes it the same every time. */
export type Spot = { lon: number; lat: number; seed: number };
/** Whether the ground `x` metres east and `y` north of the spot may be used. */
export type Owns = (x: number, y: number) => boolean;

/** Area of a patch in square metres (shoelace on a local metre frame). */
export function patchArea(p: AreaPatch): number {
  const [lon0, lat0] = p.corners[0];
  const [kx, ky] = metresPerDegree(lat0);
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = p.corners[i];
    const [x2, y2] = p.corners[(i + 1) % 4];
    a += (x1 - lon0) * kx * (y2 - lat0) * ky - (x2 - lon0) * kx * (y1 - lat0) * ky;
  }
  return Math.abs(a) / 2;
}

/** Side of a field block, metres; a block is split into 1-3 strips. */
export const BLOCK_M = 150;
/** Gap left between strips (a balk or hedge line), metres. */
const BALK_M = 6;
/** Share of the farmed ring a village's own fields fill: its fields are packed round it, reaching only as far as its share of the cell's
 * cropland needs (up to `outerMax`). Imagined. */
const FARM_FILL = 0.6;

/** Field blocks round a spot, from `inner` metres out, about `area` m² of them in expectation: the ring reaches as far as FARM_FILL of it
 * holds the area (never past `outerMax`), and a block is kept with probability ∝ 1 - (d / outer)², normalised over the ring's blocks so the
 * expected kept area is `area` (until blocks near the centre saturate). Each kept block is split into 1-3 strips along one of its sides;
 * `planted` says what each strip is, by a number of its own. */
export function farmBlocks(out: LandPatch[], at: Spot, area: number, inner: number, outerMax: number, owns: Owns, planted: (strip: number) => Use) {
  const { seed } = at;
  const theta = hash3(seed, 1, 0) * Math.PI;
  const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
  const shift = [hash3(seed, 2, 0) * BLOCK_M, hash3(seed, 3, 0) * BLOCK_M];
  const [mPerLon, mPerLat] = metresPerDegree(at.lat);
  const lonPerM = 1 / mPerLon;
  const latPerM = 1 / mPerLat;
  const outer = Math.min(outerMax, Math.max(inner + 2 * BLOCK_M, Math.sqrt(inner * inner + area / (Math.PI * FARM_FILL))));
  const cells = Math.ceil(outer / BLOCK_M) + 1;
  const weight = (i: number, j: number) => {
    const d = Math.hypot(i * BLOCK_M + shift[0], j * BLOCK_M + shift[1]);
    // A block lies wholly inside the ring: its centre is half a diagonal from its far corner.
    return d + BLOCK_M * Math.SQRT1_2 > outer || d < inner ? 0 : 1 - (d / outer) ** 2;
  };
  let total = 0;
  for (let j = -cells; j < cells; j++) for (let i = -cells; i < cells; i++) total += weight(i, j);
  if (total <= 0) return;
  const scale = area / (total * BLOCK_M * BLOCK_M);
  // A corner (u, v) of the rotated block grid to lon/lat, jittered by a hash of the grid corner so neighbouring strips share their wobble.
  const toWorld = (u: number, v: number, ju: number, jv: number): Corner => {
    const jitter = BLOCK_M * 0.06;
    const h = hash32(seed, ju, jv * 3 + 7);
    const du = (lo16(h) - 0.5) * 2 * jitter;
    const dv = (hi16(h) - 0.5) * 2 * jitter;
    const uu = u + du;
    const vv = v + dv;
    // offsetByMetres, with the spot's metres per degree worked out once.
    return [at.lon + (uu * cos - vv * sin) * lonPerM, at.lat + (uu * sin + vv * cos) * latPerM];
  };
  for (let j = -cells; j < cells; j++) {
    for (let i = -cells; i < cells; i++) {
      const u0 = i * BLOCK_M + shift[0] - BLOCK_M / 2;
      const v0 = j * BLOCK_M + shift[1] - BLOCK_M / 2;
      const w = weight(i, j);
      if (w <= 0) continue;
      const p = Math.min(1, scale * w);
      const cellKey = (i + 4096) * 8192 + (j + 4096);
      if (hash3(seed, cellKey, 11) >= p) continue;
      const hb = hash32(seed, cellKey, 12);
      const strips = 1 + Math.floor(lo16(hb) * 3);
      const alongU = hi16(hb) < 0.5;
      for (let s = 0; s < strips; s++) {
        const a = (s / strips) * BLOCK_M + BALK_M / 2;
        const b = ((s + 1) / strips) * BLOCK_M - BALK_M / 2;
        const lo = BALK_M / 2;
        const hi = BLOCK_M - BALK_M / 2;
        // Corners in block-local metres, then jittered by the grid corner they sit nearest, so strips of a block share edges' wobble.
        const box: [number, number][] = alongU ? [[a, lo], [b, lo], [b, hi], [a, hi]] : [[lo, a], [hi, a], [hi, b], [lo, b]];
        const [su, sv] = [u0 + (box[0][0] + box[2][0]) / 2, v0 + (box[0][1] + box[2][1]) / 2];
        if (!owns(su * cos - sv * sin, su * sin + sv * cos)) continue;
        const corners = box.map(([bu, bv]) => toWorld(u0 + bu, v0 + bv, i * 4 + Math.round((bu / BLOCK_M) * 3), j * 4 + Math.round((bv / BLOCK_M) * 3))) as AreaPatch['corners'];
        const { kind, rgb } = planted(cellKey * 4 + s);
        out.push({ kind, corners, rgb, wash: false });
      }
    }
  }
}

/** A swidden clearing's radius, metres (imagined, about 0.3-1 ha). */
const CLEARING_M: [number, number] = [30, 55];

/** Swidden: about `area` m² of round clearings scattered through the ring from `inner` to `outerMax` (no strips). `planted` says what each
 * clearing is, by its number. Imagined layout. */
export function clearings(out: LandPatch[], at: Spot, area: number, inner: number, outerMax: number, owns: Owns, planted: (k: number) => Use) {
  const mean = ((CLEARING_M[0] + CLEARING_M[1]) / 2) ** 2 * Math.PI;
  const n = Math.min(80, Math.max(1, Math.round(area / (mean * (1 - FALLOW_SHARE)))));
  const outer = Math.min(outerMax, Math.max(inner + 300, Math.sqrt(inner * inner + (n * mean * 4) / Math.PI)));
  let left = n;
  for (let k = 0; k < n * 3 && left > 0; k++) {
    const placed = out.length;
    const r = Math.sqrt(inner * inner + hash3(at.seed, k, 81) * (outer * outer - inner * inner));
    const a = hash3(at.seed, k, 82) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!owns(x, y)) continue;
    const radius = CLEARING_M[0] + (CLEARING_M[1] - CLEARING_M[0]) * hash3(at.seed, k, 83);
    const [lon, lat] = offsetByMetres(at.lon, at.lat, x, y);
    const { kind, rgb } = planted(k);
    disk(out, { lon, lat, seed: hash32(at.seed, k, 86) }, kind, rgb, false, 0, radius, 10, 0.25, 88);
    if (out.length > placed) left--;
  }
}

/** A small rectangle `w` × `h` metres centred `x`, `y` metres from a spot, turned by `theta`. */
export function rect(at: Spot, x: number, y: number, w: number, h: number, theta: number): AreaPatch['corners'] {
  const [c, s] = [Math.cos(theta), Math.sin(theta)];
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as const).map(([u, v]) =>
    offsetByMetres(at.lon, at.lat, x + u * c - v * s, y + u * s + v * c),
  ) as AreaPatch['corners'];
}

/** A ragged disk (or a ring, `inner` > 0) round a spot as `spokes` quads; radii wobble by ±`wobble` per spoke. */
export function disk(out: LandPatch[], at: Spot, kind: AreaKind, rgb: Rgb, wash: boolean, inner: number, outer: number, spokes: number, wobble: number, salt: number) {
  const r = (k: number, base: number) => base * (1 + (hash3(at.seed, k % spokes, salt) - 0.5) * 2 * wobble);
  const point = (k: number, radius: number): Corner => {
    const a = (k / spokes) * Math.PI * 2;
    return offsetByMetres(at.lon, at.lat, Math.cos(a) * radius, Math.sin(a) * radius);
  };
  for (let k = 0; k < spokes; k++) {
    const corners: AreaPatch['corners'] = inner > 0
      ? [point(k, r(k, inner)), point(k + 1, r(k + 1, inner)), point(k + 1, r(k + 1, outer)), point(k, r(k, outer))]
      : [point(k, 0), point(k + 1, 0), point(k + 1, r(k + 1, outer)), point(k, r(k, outer))];
    out.push({ kind, corners, rgb, wash });
  }
}

/** Longest stretch of a track or lane laid as one path patch, metres, so the drape follows the ground. */
const PIECE_M = 250;

/** A straight worn way `length` metres long, cut into stretches of at most PIECE_M; `point` gives the metre offsets from the spot where
 * stretch `p` of `pieces` begins. */
function way(out: LandPatch[], at: Spot, length: number, point: (p: number, pieces: number) => [number, number], width?: number) {
  const pieces = Math.max(1, Math.ceil(length / PIECE_M));
  const end = (p: number) => offsetByMetres(at.lon, at.lat, ...point(p, pieces));
  for (let p = 0; p < pieces; p++) {
    out.push({ kind: 'path', line: [end(p), end(p + 1)], rgb: LOOKS.path, wash: false, ...(width && { width }) });
  }
}

/** A worn track from the spot to `to` (metre offsets), bent twice by a seeded sideways wobble. */
export function track(out: LandPatch[], at: Spot, to: [number, number], salt: number) {
  const len = Math.hypot(to[0], to[1]);
  if (len < 1) return;
  const [nx, ny] = [-to[1] / len, to[0] / len];
  const bends = [0, 0.33, 0.66, 1].map((t, k) => {
    const off = k === 0 || k === 3 ? 0 : (hash3(at.seed, salt, k) - 0.5) * 0.16 * len;
    return [to[0] * t + nx * off, to[1] * t + ny * off] as [number, number];
  });
  for (let k = 0; k < 3; k++) {
    const [a, b] = [bends[k], bends[k + 1]];
    way(out, at, Math.hypot(b[0] - a[0], b[1] - a[1]), (p, n) => [a[0] + (b[0] - a[0]) * (p / n), a[1] + (b[1] - a[1]) * (p / n)]);
  }
}

/** A town's market square (bare trodden ground at its spot) and its lanes (lib/townPlan.ts): straight worn ways from the square's edge out
 * to each lane's own length (through the roofs and on into the fields, or a side street's stop), 2 × LANE_HALF_WIDTH_M wide. Imagined, like the plan. */
export function townWays(out: LandPatch[], at: Spot, plan: TownPlan) {
  const m = plan.market;
  out.push({ kind: 'market', corners: rect(at, 0, 0, 2 * m, 2 * m, 0), rgb: LOOKS.market, wash: false });
  for (let lane = 0; lane < plan.lanes.length; lane++) {
    const b = plan.lanes[lane];
    // The square's edge along this bearing (it is square to east and north, as townPlan's `inTheWay` has it).
    const length = plan.lengths[lane];
    const start = Math.min(length, m / Math.max(Math.abs(Math.cos(b)), Math.abs(Math.sin(b))));
    way(out, at, length - start, (p, n) => onLane(plan, lane, start + ((length - start) * p) / n), 2 * LANE_HALF_WIDTH_M);
  }
}
