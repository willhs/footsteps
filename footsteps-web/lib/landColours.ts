// Land colours up to the shore, for the close-up 3D ground (lib/eraGround.ts).
//
// The Earth images are ~20 km a pixel and the close-up's coast is ~300 m, so a narrow cape or a small island is often a sea pixel in the image.
// Coloured from it, that land was drawn in the sea's near-black (the Aegean, New Zealand, 2026-12-25: whole headlands black from zoom 8). Here the sea
// of an image is filled with the colours of the land beside it, once per image; the close-up asks these colours only for land (its water has
// its own). Lakes are left as they are: the elevation tiles do not mark them, so the image's dark water is what draws them.

/** Colours (0..255) no brighter than this are open water. Measured on the published Earth images: the sea is (3, 5, 20) and its shallows stay under 25;
 * the darkest rain forest (Congo, Borneo, Amazon) is above 30. */
const WATER_MAX_CHANNEL = 27;
/** Water of fewer connected pixels than this (~190,000 km² at the equator) is a lake, not the sea: Lake Superior is ~320, the Black Sea ~1,500. */
const LAKE_MAX_PIXELS = 500;
/** Land colours are carried this many pixels (~20 km each) out from the image's coast. */
const FILL_PIXELS = 6;
/** Land with no land pixel that near (an atoll, a sea mount bared in the Ice Age): a dry, sandy soil. */
const LONE_ISLAND: readonly [number, number, number] = [96, 88, 64];

/** An Earth image's pixels (RGBA, equirectangular). */
type Pixels = { rgba: Uint8ClampedArray; width: number; height: number };
/** The reference photo with its sea filled. `lakes`: 1 at its lakes' pixels. `coastal`: 1 where the photo's own pixel is sea or touches it. */
export type FilledPhoto = Pixels & { lakes: Uint8Array; coastal: Uint8Array };

/** Ice is not carried onto the coast beside it. */
const ICE_MIN_CHANNEL = 160;

// These run once per image over two million pixels, on the main thread while the viewer zooms: plain loops, no calls per pixel.

/** 1 at open water of any size. */
function waterOf({ rgba, width, height }: Pixels): Uint8Array {
  const water = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < water.length; i++, p += 4)
    if (rgba[p] <= WATER_MAX_CHANNEL && rgba[p + 1] <= WATER_MAX_CHANNEL && rgba[p + 2] <= WATER_MAX_CHANNEL) water[i] = 1;
  return water;
}

/** 1 at the pixels of small, separate waters. The water is taken as runs along each row, joined to the runs they touch in the row above (diagonals
 * count) and across the antimeridian. */
function lakesOf(water: Uint8Array, w: number, h: number): Uint8Array {
  const starts: number[] = [];
  const ends: number[] = [];
  const parent: number[] = [];
  const root = (run: number) => {
    while (parent[run] !== run) run = parent[run] = parent[parent[run]];
    return run;
  };
  const join = (a: number, b: number) => {
    parent[root(a)] = root(b);
  };

  let above = 0; // the first run of the row above
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const first = starts.length;
    for (let x = 0; x < w; x++) {
      if (!water[row + x]) continue;
      const run = starts.length;
      parent.push(run);
      starts.push(row + x);
      while (x < w && water[row + x]) x++;
      ends.push(row + x); // one past its last pixel
      while (above < first && ends[above] + w < starts[run]) above++;
      for (let k = above; k < first && starts[k] + w <= ends[run]; k++) join(k, run);
    }
    const last = starts.length - 1;
    if (last > first && starts[first] === row && ends[last] === row + w) join(first, last);
    above = first;
  }

  const sizes = new Int32Array(starts.length);
  for (let run = 0; run < starts.length; run++) sizes[root(run)] += ends[run] - starts[run];
  const lakes = new Uint8Array(w * h);
  for (let run = 0; run < starts.length; run++) if (sizes[root(run)] < LAKE_MAX_PIXELS) lakes.fill(1, starts[run], ends[run]);
  return lakes;
}

/** Steps to the eight pixels round one. At the map's east and west edges they reach the next row's far end: a pixel off, and no land is there. */
const around = (w: number) => [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];

/** Fills the sea of an image, in place, with the land colours beside it. `lakes` (the reference photo's) are kept. */
export function fillSea(image: Pixels, lakes: Uint8Array): void {
  const { rgba, width, height } = image;
  const OTHER = 0; // lakes and ice: neither filled nor carried
  const LAND = 1;
  const SEA = 2;
  const QUEUED = 3;
  const state = waterOf(image);
  for (let i = 0, p = 0; i < state.length; i++, p += 4) {
    if (state[i]) state[i] = lakes[i] ? OTHER : SEA;
    else state[i] = rgba[p] >= ICE_MIN_CHANNEL && rgba[p + 1] >= ICE_MIN_CHANNEL && rgba[p + 2] >= ICE_MIN_CHANNEL ? OTHER : LAND;
  }
  const steps = around(width);

  /** The sea pixels beside pixel `i`, each queued once. */
  const queueBeside = (i: number, to: number[]) => {
    for (const step of steps) {
      if (state[i + step] !== SEA) continue;
      state[i + step] = QUEUED;
      to.push(i + step);
    }
  };
  let ring: number[] = [];
  for (let i = 0; i < state.length; i++) {
    if (state[i] !== LAND) continue;
    if (state[i - 1] >= SEA || state[i + 1] >= SEA || state[i - width] >= SEA || state[i + width] >= SEA) queueBeside(i, ring);
  }

  for (let reach = 0; reach < FILL_PIXELS && ring.length; reach++) {
    // Colours first, from the rings before this one; then the ring itself counts as land.
    for (const i of ring) {
      let [r, g, b, count] = [0, 0, 0, 0];
      for (const step of steps) {
        if (state[i + step] !== LAND) continue;
        const p = (i + step) * 4;
        r += rgba[p];
        g += rgba[p + 1];
        b += rgba[p + 2];
        count++;
      }
      rgba[i * 4] = r / count;
      rgba[i * 4 + 1] = g / count;
      rgba[i * 4 + 2] = b / count;
    }
    for (const i of ring) state[i] = LAND;
    const next: number[] = [];
    if (reach < FILL_PIXELS - 1) for (const i of ring) queueBeside(i, next);
    ring = next;
  }

  for (let i = 0; i < width * height; i++) {
    if (state[i] !== SEA) continue;
    rgba[i * 4] = LONE_ISLAND[0];
    rgba[i * 4 + 1] = LONE_ISLAND[1];
    rgba[i * 4 + 2] = LONE_ISLAND[2];
  }
}

const photos = new WeakMap<Uint8ClampedArray, FilledPhoto>();
/** The reference photo with its sea filled, made once per photo (the photo itself is left alone). */
export function filledPhoto(photo: Pixels): FilledPhoto {
  let filled = photos.get(photo.rgba);
  if (!filled) {
    const { width, height } = photo;
    const water = waterOf(photo);
    const lakes = lakesOf(water, width, height);
    const coastal = new Uint8Array(width * height);
    const steps = around(width);
    for (let i = 0; i < water.length; i++) {
      if (!water[i] || lakes[i]) continue;
      coastal[i] = 1;
      // The land pixels it touches; a sea pixel among sea has none.
      if (water[i - 1] && water[i + 1] && water[i - width] && water[i + width]) continue;
      for (const step of steps) if (water[i + step] === 0) coastal[i + step] = 1;
    }
    const rgba = photo.rgba.slice();
    fillSea({ rgba, width, height }, lakes);
    filled = { rgba, width, height, lakes, coastal };
    photos.set(photo.rgba, filled);
  }
  return filled;
}

/** 0..1: how much of the photo round a point is sea or shore, blended between its pixels like a colour. */
export function coastalShare({ coastal, width: w, height: h }: FilledPhoto, lon: number, lat: number): number {
  const fx = Math.min(w - 1, Math.max(0, ((lon + 180) / 360) * w - 0.5));
  const fy = Math.min(h - 1, Math.max(0, ((90 - lat) / 180) * h - 0.5));
  const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
  const [x1, y1] = [Math.min(w - 1, x0 + 1), Math.min(h - 1, y0 + 1)];
  const [tx, ty] = [fx - x0, fy - y0];
  const top = coastal[y0 * w + x0] * (1 - tx) + coastal[y0 * w + x1] * tx;
  const bottom = coastal[y1 * w + x0] * (1 - tx) + coastal[y1 * w + x1] * tx;
  return top * (1 - ty) + bottom * ty;
}
