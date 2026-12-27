// Where inside a cell a group sits (`?settlements=1` only). Every cell has a fixed list of candidate spots, ranked by the rules in
// siteRules.ts; this file measures the ground for them and caches the result. Group k takes spot k, so the groups of a cell never swap
// places, whatever the group count is, and a spot only changes when the cell's coast does. The rule is modelled; the exact spot is
// imagined (docs/ops/site-terrain.md). `ranker.why(cell, spot, seaLevel)` says why a spot ranks where it does.
//
// The worker asks for every populated cell of a year (1.3 million in 1900 CE), so a cell's list lives in packed typed arrays
// (about 25 bytes a cell), not in objects, and `spotsFor` hands back one reused scratch object.
import terrainMeta from '../../../public/sites/site_terrain.json';
import { NO_EPOCH, NO_EPOCHS, type Epochs, type LakeMask, type PastWaterLayers, type WaterPatch } from '@/lib/pastWater';
import type { IceLayers } from '@/lib/iceSheets';
import type { RasterWorld } from '@/lib/worldAt';
import { SCORE_NOISE, SPOT_RULES, WET_EDGE, ruleOf, spotChooser, type SpotFacts } from './siteRules';

/** Candidate spots per cell: a jittered 4 × 4 grid, so spots are spread and no two touch. A cell with more groups than dry spots stacks them. */
export const CANDIDATES = 16;
const SIDE = 4;
const STRATUM_JITTER = 0.8; // a spot lies within the middle 80 % of its stratum, so two spots of a cell are never closer than 0.05
const PIXEL_M = 4631; // metres in a 2.5′ pixel north-south
const WATER_MAX_M = 2_000_000;
const SEA_LEVELS: number = terrainMeta.sea_levels; // sea share is stored in 4 bits

/** The baked terrain (footstep-generator/site_terrain.py). `depth`: metres below today's sea level of a pixel's sea (0 = all land).
 * `packed`: sea share today (bits 4-7, 0..15) | lake (bit 3) | slope class (bits 0-2). */
export type SiteTerrain = { width: number; height: number; depth: Uint8Array; packed: Uint8Array };
/** The baked distance to fresh water (footstep-generator/water_distance.py): code → metres = 2,000 km × (code / 255)². */
export type SiteWater = { width: number; height: number; code: Uint8Array };
/** `ice`, when given (`?ice=1`): the ice patches (lib/iceSheets.ts), ids in the same `epochs` list; ice is never usable ground, like a modelled
 * lake, and adds no fresh water. An ice patch and a past-water epoch can share a cell (proglacial lakes), so every matching one is live at once.
 * `pastWater`, when given (`?pastwater=1`): every past-water epoch (lib/pastWater.ts). A call that names the year's active epochs then sees, in a cell
 * inside an active epoch's region (its patches plus a small reach), that epoch's water as wet and its freshwater distances instead of the static
 * image's; everywhere else the ranker is exactly what it was without it. */
export type SiteLayers = { terrain: SiteTerrain; water: SiteWater; pastWater?: PastWaterLayers | null; ice?: IceLayers | null };

/** One cell's candidate spots, best first, as offsets from the cell centre in cell widths (east, north). The first `dry` are the
 * ones groups may use (`SpotRule.usable`): surely dry land at the year's sea level, or, when none is, the doubtful shore spots.
 * The rest are sea or lake and are never used. When nothing is usable, `dry` is 0 and spot 0 is the least wet one (a data conflict
 * the caller can count). `unresolved`: nothing in the cell is usable and a modelled lake or ice the call named reaches every spot,
 * or took one that is above today's water; the caller must not draw a group there. The arrays are reused by the next call. */
export type CellSpots = { x: Float64Array; y: Float64Array; dry: number; unresolved?: boolean; cause?: number };
/** `CellSpots.cause` bits: the kinds of exclusion touching an unresolved cell's candidates (it is blamed on each one); 0 otherwise. */
export const CAUSE_WATER = 1;
export const CAUSE_ICE = 2;

export type SiteRanker = {
  /** The cell's first `count` spots at a sea level (metres relative to today, ≤ 0) and the year's active past-water `epochs` (lib/pastWater.ts
   * `pastWaterEpochs`; empty = none). Cached by cell id; the cached list is reused until the coast around the cell, or the epoch in force in it, changes. */
  spotsFor(cellId: number, seaLevelM: number, count?: number, epochs?: Epochs): CellSpots;
  /** Whether a point in the cell (offsets as in CellSpots) is sea or lake at that sea level and those epochs. */
  isWet(cellId: number, x: number, y: number, seaLevelM: number, epochs?: Epochs): boolean;
  /** Whether some past-water epoch or ice patch can change this cell: it lies inside (or just beside) its patches. False for every cell without them. */
  inScenario(cellId: number): boolean;
  /** How many cells have a cached list. */
  readonly size: number;
};

/** A ranker bound to one year's raster world (lib/worldAt.ts `rasterWorldAt`): the sea level and the exclusions in force come from the world,
 * not from each caller, so the settlement model never asks seaLevelAt or the epoch lists. `excluded`: an exclusion in force can change this
 * cell (it lies inside, or just beside, one, and the world names one). */
export function sitesAt(ranker: SiteRanker, { seaLevelM, exclusions }: RasterWorld) {
  return {
    spotsFor: (cellId: number, count?: number) => ranker.spotsFor(cellId, seaLevelM, count, exclusions),
    isWet: (cellId: number, x: number, y: number) => ranker.isWet(cellId, x, y, seaLevelM, exclusions),
    excluded: (cellId: number) => exclusions.length > 0 && ranker.inScenario(cellId),
  };
}

const slopeDegrees = (() => {
  const upper: number[] = terrainMeta.slope_upper_deg;
  return [...upper, upper[upper.length - 1] * 1.5].map((hi, c) => (hi + (c ? upper[c - 1] : 0)) / 2);
})();
const waterMetres = Float32Array.from({ length: 256 }, (_, c) => WATER_MAX_M * (c / 255) ** 2);
const shareOf = Float64Array.from({ length: 16 }, (_, n) => n / SEA_LEVELS);

/** Candidate k's offset (cell widths from the centre) into ox[k], oy[k]: its stratum of a 4 × 4 grid over the whole cell, jittered by one mix of the cell
 * id and k. Returns the candidate's score factor in [1 - SCORE_NOISE, 1 + SCORE_NOISE) from the same mix. A pure function of the cell and k,
 * so any candidate can be had without the others. */
function place(cellId: number, k: number, ox: Float64Array, oy: Float64Array): number {
  let z = (Math.imul(cellId ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(k + 1, 0x27d4eb2f)) | 0;
  z = Math.imul(z ^ (z >>> 15), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  z ^= z >>> 16;
  const lo = (1 - STRATUM_JITTER) / 2;
  ox[k] = ((k & 3) + lo + STRATUM_JITTER * ((z & 0xff) / 256)) / SIDE - 0.5;
  oy[k] = ((k >> 2) + lo + STRATUM_JITTER * (((z >>> 8) & 0xff) / 256)) / SIDE - 0.5;
  return 1 + SCORE_NOISE * ((((z >>> 16) & 0xff) / 128) - 1);
}

/** The fixed offsets of a cell's candidates, by cell id alone. */
export function candidateOffsets(cellId: number) {
  const x = new Float64Array(CANDIDATES);
  const y = new Float64Array(CANDIDATES);
  for (let k = 0; k < CANDIDATES; k++) place(cellId, k, x, y);
  return { x, y };
}

// An exclusion: a past-water epoch or an ice patch, and the box of 5′ cells it can change. `mask` is read when it goes live (an ice
// patch's pixels load when its epoch is first needed).
type Exclusion = { id: number; kind: number; mask: () => LakeMask | undefined; water: WaterPatch | null; col0: number; row0: number; col1: number; row1: number };
const REACH = 3; // cells: a spot's offset, its bilinear pixel and the ranking window are all within 2

/** Every exclusion of the layers, past water first; `tScale` and `wScale` are terrain and water pixels across one cell. */
function exclusionsOf({ pastWater, ice }: SiteLayers, tScale: number, wScale: number): Exclusion[] {
  const cellBox = (p: { x0: number; y0: number; width: number; height: number }, scale: number) =>
    [Math.floor(p.x0 / scale), Math.floor(p.y0 / scale), Math.ceil((p.x0 + p.width) / scale), Math.ceil((p.y0 + p.height) / scale)];
  const exclusion = (id: number, kind: number, boxes: number[][], mask: Exclusion['mask'], water: WaterPatch | null): Exclusion => ({
    id, kind, mask, water,
    col0: Math.min(...boxes.map((b) => b[0])) - REACH, row0: Math.min(...boxes.map((b) => b[1])) - REACH,
    col1: Math.max(...boxes.map((b) => b[2])) + REACH, row1: Math.max(...boxes.map((b) => b[3])) + REACH,
  });
  return [
    ...(pastWater?.epochs ?? []).map((e) =>
      exclusion(e.id, CAUSE_WATER, [cellBox(e.lake, tScale), ...(e.water ? [cellBox(e.water, wScale)] : [])], () => e.lake, e.water)),
    ...(ice?.patches ?? []).map((p) => exclusion(p.id, CAUSE_ICE, [cellBox(p, tScale)], () => ice!.masks.get(p.id), null)),
  ];
}

const INLAND = 255; // the sea state of a cell with no sea anywhere around it (a count is at most WINDOW²)
const WINDOW = 6; // terrain pixels around a cell: its own 2 × 2 and a ring of 2 (a spot's bilinear reach is one pixel)
const MAX_LIVE = 4; // exclusions in one cell at once: their ids (< 256) are the 32-bit cache key
// A cache entry: CANDIDATES bytes of ranked order, then these.
const SEA = CANDIDATES;
const DRY = CANDIDATES + 1;
const CAUSE = CANDIDATES + 2;
const ENTRY_BYTES = CANDIDATES + 3;

export function createSiteRanker(layers: SiteLayers, cellsAcross: number) {
  const { terrain, water } = layers;
  const { width: tw, height: th, depth, packed } = terrain;
  const tScale = tw / cellsAcross; // terrain pixels across one cell (2)
  const wScale = water.width / cellsAcross; // water pixels across one cell (1)
  const regions = exclusionsOf(layers, tScale, wScale);
  const inRegion = (r: Exclusion, row: number, col: number) => row >= r.row0 && row < r.row1 && col >= r.col0 && col < r.col1;

  // The exclusions in force for the current call. None outside every active one's region, so a cell there is ranked, and cached, exactly
  // as without the flags. `live` packs their ids a byte each: the cache key. Past-water epochs active together never share a cell
  // (lib/pastWater.test.ts); an ice patch can share one with a past-water epoch, and wet is then either.
  let live = NO_EPOCH;
  const liveMasks: LakeMask[] = [];
  const liveMaskKinds: number[] = []; // parallel to liveMasks
  let liveWater: WaterPatch | null = null;
  // The exclusions a call's `epochs` name, in `regions` order: filtered once per epochs list, not once per cell.
  let activeFor: Epochs | null = null;
  let active: Exclusion[] = [];
  // The units builder asks about one cell many times in a row (its spots, then each hamlet house): the last answer is kept. Without
  // this, lookups made a year's pass slower, in Safari's engine even the first one.
  let lastRow = -1;
  let lastCol = -1;
  let lastEpochs: Epochs | null = null;
  const setLive = (row: number, col: number, epochs: Epochs) => {
    if (row === lastRow && col === lastCol && epochs === lastEpochs) return;
    lastRow = row;
    lastCol = col;
    lastEpochs = epochs;
    if (epochs !== activeFor) {
      activeFor = epochs;
      active = regions.filter((r) => epochs.includes(r.id));
    }
    live = NO_EPOCH;
    liveMasks.length = 0;
    liveMaskKinds.length = 0;
    liveWater = null;
    let n = 0;
    for (const r of active) {
      if (n < MAX_LIVE && inRegion(r, row, col)) {
        live = live * 256 + r.id;
        n++;
        const m = r.mask();
        if (m) {
          liveMasks.push(m);
          liveMaskKinds.push(r.kind);
        }
        liveWater ??= r.water;
      }
    }
  };

  // --- reading the ground ---------------------------------------------------------------------------------------------------------
  const wrapX = (x: number, n: number) => (x < 0 ? x + n : x >= n ? x - n : x);
  const clampY = (y: number, n: number) => (y < 0 ? 0 : y >= n ? n - 1 : y);
  /** Wet share of one terrain pixel at `drop` metres below today's sea: its sea share if its sea is still under water, else 0. */
  const wetShare = (i: number, drop: number) => (depth[i] > drop ? shareOf[packed[i] >> 4] : 0);

  let touchedKinds = 0; // `cause` bits of the exclusion pixels read since it was last cleared
  /** 1 when a terrain pixel is in the modelled water or ice of an exclusion in force, else 0. */
  const modelledAt = (x: number, y: number) => {
    for (let i = 0; i < liveMasks.length; i++) {
      const lake = liveMasks[i];
      const c = x - lake.x0;
      const r = y - lake.y0;
      if (c >= 0 && r >= 0 && c < lake.width && r < lake.height && lake.wet[r * lake.width + c]) {
        touchedKinds |= liveMaskKinds[i];
        return 1;
      }
    }
    return 0;
  };

  // The candidate being measured: the one object the rules see. `sample` fills the ground under a point; the distances are read on demand.
  // Only whole numbers change from spot to spot: a decimal held between calls is allocated afresh each time it is written (slow here).
  let row = 0;
  let col = 0;
  let current = 0; // the candidate, its offset in ox, oy
  const spot: SpotFacts = { wet: 0, wetToday: false, modelled: false, slopeDeg: 0, noise: 1, waterM: waterAt, coastM: coastAt };

  let calm = false; // nothing around the surveyed cell can be wet: no sea under water in its window, no modelled layer in force

  /** Bilinear sea, lake and slope around the point (u, v) of the current cell, into `spot`. The four corners are written out: a loop
   * over shared corner arrays made a cold year clearly slower. */
  function sample(u: number, v: number, drop: number) {
    const px = (col + 0.5 + u) * tScale - 0.5;
    const py = (row + 0.5 - v) * tScale - 0.5;
    const fx0 = Math.floor(px);
    const fy0 = Math.floor(py);
    const fx = px - fx0;
    const fy = py - fy0;
    const xa = wrapX(fx0 | 0, tw);
    const xb = wrapX(xa + 1, tw);
    const rowA = clampY(fy0 | 0, th);
    const rowB = clampY((fy0 | 0) + 1, th);
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    const i00 = rowA * tw + xa;
    const i10 = rowA * tw + xb;
    const i01 = rowB * tw + xa;
    const i11 = rowB * tw + xb;
    const p00 = packed[i00];
    const p10 = packed[i10];
    const p01 = packed[i01];
    const p11 = packed[i11];
    spot.slopeDeg = w00 * slopeDegrees[p00 & 7] + w10 * slopeDegrees[p10 & 7] + w01 * slopeDegrees[p01 & 7] + w11 * slopeDegrees[p11 & 7];
    // Most of the land: with no lake at these pixels either, every water term below is zero.
    if (calm && !((p00 | p10 | p01 | p11) & 8)) {
      spot.wet = 0;
      spot.wetToday = false;
      spot.modelled = false;
      return;
    }
    const sea = w00 * wetShare(i00, drop) + w10 * wetShare(i10, drop) + w01 * wetShare(i01, drop) + w11 * wetShare(i11, drop);
    // `s`: the modelled layers at each corner; `own`: today's lakes alone; `lake`: either.
    const s00 = modelledAt(xa, rowA);
    const s10 = modelledAt(xb, rowA);
    const s01 = modelledAt(xa, rowB);
    const s11 = modelledAt(xb, rowB);
    const lake = (p00 & 8 || s00 ? w00 : 0) + (p10 & 8 || s10 ? w10 : 0) + (p01 & 8 || s01 ? w01 : 0) + (p11 & 8 || s11 ? w11 : 0);
    const own = (p00 & 8 ? w00 : 0) + (p10 & 8 ? w10 : 0) + (p01 & 8 ? w01 : 0) + (p11 & 8 ? w11 : 0);
    spot.wet = sea > lake ? sea : lake;
    spot.wetToday = sea >= WET_EDGE || own >= WET_EDGE;
    spot.modelled = w00 * s00 + w10 * s10 + w01 * s01 + w11 * s11 > 0;
  }

  /** The distance code of one 5′ cell: the live epoch's patch where it covers the cell, else the static image (the two agree at the
   * patch's edge). */
  const codeAt = (x: number, y: number) => {
    const patch = liveWater;
    if (patch) {
      const c = x - patch.x0;
      const r = y - patch.y0;
      if (c >= 0 && r >= 0 && c < patch.width && r < patch.height) return patch.code[r * patch.width + c];
    }
    return water.code[y * water.width + x];
  };

  /** Metres to fresh water at the candidate, between the four 5′ cell centres around it. */
  function waterAt() {
    const px = (col + 0.5 + ox[current]) * wScale - 0.5;
    const py = (row + 0.5 - oy[current]) * wScale - 0.5;
    const fx0 = Math.floor(px);
    const fy0 = Math.floor(py);
    const fx = px - fx0;
    const fy = py - fy0;
    const xa = wrapX(fx0 | 0, water.width);
    const xb = wrapX(xa + 1, water.width);
    const ya = clampY(fy0 | 0, water.height);
    const yb = clampY((fy0 | 0) + 1, water.height);
    return (1 - fx) * (1 - fy) * waterMetres[codeAt(xa, ya)] + fx * (1 - fy) * waterMetres[codeAt(xb, ya)]
      + (1 - fx) * fy * waterMetres[codeAt(xa, yb)] + fx * fy * waterMetres[codeAt(xb, yb)];
  }

  // The window of terrain pixels around the current cell, and the sea pixel centres in it (pixels at least half sea).
  let x0 = 0;
  let y0 = 0;
  const seaPixels = new Float32Array(WINDOW * WINDOW * 2);
  let seaCount = 0;
  let cos = 1; // of the cell's latitude

  /** Metres from the candidate to the nearest sea pixel of the window, Infinity when it has none. */
  function coastAt() {
    const px = (col + 0.5 + ox[current]) * tScale - 0.5;
    const py = (row + 0.5 - oy[current]) * tScale - 0.5;
    let best = Infinity;
    for (let s = 0; s < seaCount; s++) {
      const dx = (seaPixels[s * 2] - px) * cos;
      const dy = seaPixels[s * 2 + 1] - py;
      const d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    return Math.sqrt(best) * PIXEL_M;
  }

  /** The sea state around the cell at `drop`: how many window pixels have their sea under water, flagged INLAND when none has sea at any level.
   * One cell's sets of such pixels at two sea levels are nested, so an equal count is the same coast. */
  function readWindow(drop: number): number {
    x0 = ((col * tScale) | 0) - 2;
    y0 = ((row * tScale) | 0) - 2;
    let under = 0;
    let any = 0;
    for (let j = 0; j < WINDOW; j++) {
      const at = clampY(y0 + j, th) * tw;
      for (let i = 0; i < WINDOW; i++) {
        const d = depth[at + wrapX(x0 + i, tw)];
        any |= d;
        if (d > drop) under++;
      }
    }
    return any ? under : INLAND;
  }

  // --- ranking --------------------------------------------------------------------------------------------------------------------
  const ox = new Float64Array(CANDIDATES);
  const oy = new Float64Array(CANDIDATES);
  const factor = new Float64Array(CANDIDATES);
  const choose = spotChooser(CANDIDATES);
  let levelDrop = 0;

  /** Sets out the current cell for measuring at `drop`; `sea` is what `readWindow` returned for it. */
  function survey(cellId: number, drop: number, sea: number) {
    levelDrop = drop;
    seaCount = 0;
    // Most cells have no sea under water in their window, and then there are no sea pixels to look for: skipping the second read of
    // the window and the cosine is a large part of a cold year.
    const rows = sea === INLAND || sea === 0 ? 0 : WINDOW;
    calm = rows === 0 && liveMasks.length === 0;
    for (let j = 0; j < rows; j++) {
      const at = clampY(y0 + j, th) * tw;
      for (let i = 0; i < WINDOW; i++) {
        if (wetShare(at + wrapX(x0 + i, tw), drop) >= WET_EDGE) {
          seaPixels[seaCount * 2] = x0 + i;
          seaPixels[seaCount * 2 + 1] = y0 + j;
          seaCount++;
        }
      }
    }
    if (seaCount) cos = Math.cos((90 - (row + 0.5) * (360 / cellsAcross)) * Math.PI / 180);
    for (let k = 0; k < CANDIDATES; k++) factor[k] = place(cellId, k, ox, oy);
    touchedKinds = 0;
  }

  /** Candidate k of the surveyed cell, as the rules see it. */
  function measure(k: number) {
    current = k;
    sample(ox[k], oy[k], levelDrop);
    spot.noise = factor[k];
    return spot;
  }

  // --- cache ----------------------------------------------------------------------------------------------------------------------
  // slot[cellId] = entry + 1. An entry (ENTRY_BYTES of `bytes`, and in `keys` the exclusions it was ranked under) is valid while the
  // sea state around the cell and `live` are those.
  const slot = new Int32Array((cellsAcross * cellsAcross) / 2);
  let entries = 0;
  let bytes = new Uint8Array(1024 * ENTRY_BYTES);
  let keys = new Uint32Array(1024);
  const grow = () => {
    const b = new Uint8Array(bytes.length * 2); b.set(bytes); bytes = b;
    const k = new Uint32Array(keys.length * 2); k.set(keys); keys = k;
  };

  const spots: CellSpots = { x: new Float64Array(CANDIDATES), y: new Float64Array(CANDIDATES), dry: 0, unresolved: false };

  /** The cell's cache entry, ranked afresh if the coast or the exclusions around it changed. Leaves `row`, `col` and `live` set. */
  function entryFor(cellId: number, drop: number, epochs: Epochs): number {
    row = Math.floor(cellId / cellsAcross);
    col = cellId - row * cellsAcross;
    setLive(row, col, epochs);
    let e = slot[cellId] - 1;
    const same = e >= 0 && keys[e] === live;
    // A cell with no sea anywhere around it has one list at every sea level: nothing to re-read.
    if (same && bytes[e * ENTRY_BYTES + SEA] === INLAND) return e;
    const sea = readWindow(drop);
    if (same && bytes[e * ENTRY_BYTES + SEA] === sea) return e;
    if (e < 0) {
      if (entries === keys.length) grow();
      e = entries++;
      slot[cellId] = e + 1;
    }
    const at = e * ENTRY_BYTES;
    survey(cellId, drop, sea);
    const { usable, blamed } = choose(measure, bytes, at);
    bytes[at + SEA] = sea;
    bytes[at + DRY] = usable;
    bytes[at + CAUSE] = blamed ? touchedKinds : 0;
    keys[e] = live;
    return e;
  }

  function spotsFor(cellId: number, seaLevelM: number, count = CANDIDATES, epochs: Epochs = NO_EPOCHS) {
    const at = entryFor(cellId, Math.max(0, -seaLevelM), epochs) * ENTRY_BYTES;
    const n = Math.min(count, CANDIDATES);
    for (let s = 0; s < n; s++) {
      const k = bytes[at + s];
      place(cellId, k, ox, oy); // also straight after ranking: skipping it then made every later pass 30 % slower in Safari's engine
      spots.x[s] = ox[k];
      spots.y[s] = oy[k];
    }
    spots.dry = bytes[at + DRY];
    spots.cause = bytes[at + CAUSE];
    spots.unresolved = spots.cause !== 0;
    return spots;
  }

  return {
    spotsFor,
    isWet(cellId: number, x: number, y: number, seaLevelM: number, epochs: Epochs = NO_EPOCHS) {
      row = Math.floor(cellId / cellsAcross);
      col = cellId - row * cellsAcross;
      setLive(row, col, epochs);
      calm = false; // any point may be asked about, not only one of a surveyed cell
      sample(x, y, Math.max(0, -seaLevelM));
      return spot.wet >= WET_EDGE;
    },
    inScenario(cellId: number) {
      const r = Math.floor(cellId / cellsAcross);
      const c = cellId - r * cellsAcross;
      return regions.some((region) => inRegion(region, r, c));
    },
    // Debugging: why candidate `k` (its number in `candidateOffsets`) ranks where it does. `rank` 0 is the first group's spot, `used`:
    // a group may stand on it; `rule` claims it and orders it by `key` (lowest first) from the facts that follow.
    why(cellId: number, k: number, seaLevelM: number, epochs: Epochs = NO_EPOCHS) {
      const drop = Math.max(0, -seaLevelM);
      const at = entryFor(cellId, drop, epochs) * ENTRY_BYTES;
      const rank = bytes.subarray(at, at + CANDIDATES).indexOf(k);
      survey(cellId, drop, readWindow(drop)); // read again: the entry may have come from the cache
      const s = measure(k);
      const rule = SPOT_RULES[ruleOf(s)];
      const { wet, modelled, slopeDeg, noise } = s;
      return { rule: rule.name, rank, used: rank < bytes[at + DRY], key: rule.key(s), wet, modelled, slopeDeg, noise, waterM: s.waterM(), coastM: s.coastM(), cause: bytes[at + CAUSE] };
    },
    get size() {
      return entries;
    },
  } satisfies SiteRanker & Record<string, unknown>;
}
