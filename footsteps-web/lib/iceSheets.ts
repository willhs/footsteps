// Ice sheets at their dated extent (`?ice=1`, off by default until Will has reviewed it on prod). PaleoMIST 1.0 margins (Gowan et al. 2021,
// CC BY 4.0) baked by footstep-generator/ice_sheets.py into one mask patch per (epoch, region) on the 2.5′ world grid. Every consumer reads the
// same patches, so the flat overlay, the close-up ice surface, the groups' exclusion and the hover card cannot disagree.
// The RULE: a year shows the nearest native epoch (2.5 ka apart), never an interpolation; before 80 ka there is no reconstruction.
// See docs/ops/ice-sheets.md.
import manifestJson from '../public/ice/ice_sheets.json';
import {
  PIXELS_ACROSS, PIXELS_DOWN, lakeShareAt, type LakeMask, type Patch, type PeopleMode, type Unresolved,
} from './pastWater';
import { readDataImage } from './dataImage';
import { millionKm2, peopleNotDrawn } from './estimate';
import { loads } from './loadOnce';

export type IceRegion = 'Eurasia' | 'North_America' | 'Patagonia';
/** One (epoch, region) mask patch. `id` is unique across ice patches and past-water epochs (past water < 100), so one id names one exclusion. */
export type IcePatch = Patch & { id: number; region: IceRegion; file: string; bytes: number; sha256: string; pixels: number; area_km2: number };
/** A native epoch: its age (years BP), the calendar years nearest it (both ends inclusive) and its patches. Windows tile with no gaps. */
export type IceEpoch = { bp: number; ka: string; from_year: number; to_year: number; patches: IcePatch[] };
export type IceManifest = {
  label: string; source: { name: string; citation: string; dataset: string; licence: string }; evidence: string; rule: string; outside: string;
  regions: Record<IceRegion, string>; uncertainty: string[]; epochs: IceEpoch[]; bytes: number; digest: string;
};
export const ICE: IceManifest = manifestJson as unknown as IceManifest;

/** The epoch a calendar year shows, or null before the oldest window (no reconstruction). The 0 ka window runs past the present. */
export function iceEpochAt(year: number): IceEpoch | null {
  return ICE.epochs.find((e) => year >= e.from_year && year <= e.to_year) ?? null;
}

/** Years either side of an epoch window's edge over which the drawn ice hands over from one epoch to the next, so scrubbing
 * does not make the margins jump every 2.5 ka. The rest of each window (60 % of it) shows its epoch alone, and everything that
 * counts (the groups kept off the ice, the hover row, the note) still reads the nearest epoch: the hand-over is only drawn. */
export const ICE_HANDOVER_YEARS = 500;

/** What the ice overlay draws at `year`: the nearest epoch, and near a window edge the epoch across it with `share` (0..1)
 * of the way handed over to it (0.5 at the edge). Null before 80 ka. */
export function iceHandoverAt(year: number): { epoch: IceEpoch; other: IceEpoch | null; share: number } | null {
  const epoch = iceEpochAt(year);
  if (!epoch) return null;
  const i = ICE.epochs.indexOf(epoch);
  // Epochs are listed oldest first: the later window starts at to_year + 1, the earlier one ends at from_year - 1.
  const toLater = epoch.to_year + 0.5 - year;
  const toEarlier = year - (epoch.from_year - 0.5);
  const [other, gap] = toLater < toEarlier ? [ICE.epochs[i + 1], toLater] : [ICE.epochs[i - 1], toEarlier];
  if (!other || gap >= ICE_HANDOVER_YEARS) return { epoch, other: null, share: 0 };
  return { epoch, other, share: 0.5 * (1 - gap / ICE_HANDOVER_YEARS) };
}

/** The ice pictures to draw, older first, each with its opacity. `other` is the epoch `shown` is handing over to (`share`,
 * from iceHandoverAt). Both can be the same epoch while the nearest one loads and the last drawn stands in: it is drawn once. */
export function iceDraws<T extends { bp: number }>(shown: T | null, other: T | null, share: number): [T, number][] {
  if (!shown) return [];
  if (!other || other === shown || share <= 0) return [[shown, 1]];
  const draws: [T, number][] = [[shown, Math.min(1, 2 * (1 - share))], [other, Math.min(1, 2 * share)]];
  return draws.sort(([a], [b]) => b.bp - a.bp);
}

/** The patch ids in force at a year: what the site ranker takes with the past-water epochs. */
export function iceIds(year: number): number[] {
  return iceEpochAt(year)?.patches.map((p) => p.id) ?? [];
}

/** A patch's ice on the 2.5′ world grid (1 = ice), in the same shape as a past-water mask. */
export type IceMask = LakeMask & { id: number; region: IceRegion };
/** Every patch's place (from the manifest, known before any pixel loads) and the masks decoded so far, by id. The ranker reads both. */
export type IceLayers = { patches: readonly IcePatch[]; masks: Map<number, IceMask> };

/** A patch's mask from its decoded image (RGBA; red > 127 = ice), checked against the manifest. */
export function iceMaskFrom(p: IcePatch, img: { width: number; height: number; data: ArrayLike<number> }): IceMask {
  if (img.width !== p.width || img.height !== p.height) throw new Error(`Ice ${p.file}: ${img.width} x ${img.height}, manifest says ${p.width} x ${p.height}`);
  const wet = new Uint8Array(p.width * p.height);
  for (let i = 0; i < wet.length; i++) wet[i] = img.data[i * 4] > 127 ? 1 : 0;
  return { id: p.id, region: p.region, x0: p.x0, y0: p.y0, width: p.width, height: p.height, wet };
}

/** One store per page and thread: patches load an epoch at a time, when a year first needs it. */
export const iceLayers: IceLayers = { patches: ICE.epochs.flatMap((e) => e.patches), masks: new Map() };
const epochMasks = loads<number, IceMask[]>();
/** The masks of the epoch a year shows (fetched once; a failed fetch is retried by the next caller). Empty before 80 ka. */
export function loadIceAt(year: number, store: IceLayers = iceLayers): Promise<IceMask[]> {
  const epoch = iceEpochAt(year);
  if (!epoch) return Promise.resolve([]);
  return epochMasks.get(epoch.bp, () => Promise.all(epoch.patches.map(async (patch) => {
    const have = store.masks.get(patch.id);
    if (have) return have;
    const mask = iceMaskFrom(patch, await readDataImage(`/ice/${patch.file}`, 'Ice'));
    store.masks.set(patch.id, mask);
    return mask;
  })));
}

/** Ice share (0..1) around a point: `lakeShareAt`'s bilinear mix, the highest over the masks given. */
export function iceShareAt(masks: readonly IceMask[], lon: number, lat: number): number {
  let best = 0;
  for (const m of masks) {
    const s = lakeShareAt(m, lon, lat);
    if (s > best) best = s;
  }
  return best;
}

/** The mask under a point by its nearest pixel (the hover's test), or null. */
export function iceMaskAt(masks: readonly IceMask[], lon: number, lat: number): IceMask | null {
  const x = Math.floor(((lon + 180) / 360) * PIXELS_ACROSS);
  const y = Math.floor(((90 - lat) / 180) * PIXELS_DOWN);
  return masks.find((m) => x >= m.x0 && y >= m.y0 && x < m.x0 + m.width && y < m.y0 + m.height && m.wet[(y - m.y0) * m.width + (x - m.x0)] === 1) ?? null;
}

/** The overlay's look (layers/IceLayer.ts): ice white, just translucent enough to hint at the ground, and its blue-grey rim. */
export const ICE_FILL = [244, 248, 252, 240] as const;
export const ICE_EDGE = [120, 150, 182, 255] as const;
/** The margin runs where this share of the surroundings is ice: on a straight edge, exactly the mask's own. */
export const ICE_MARGIN_SHARE = 0.5;
/** Weights either side of a pixel, along each axis, of the average that takes the 2.5′ stairs out of the margin (a binomial, about
 * 1.2 pixels or 6 km wide: finer than the reconstruction's own error). */
const SMOOTHING = [1, 6, 15, 20, 15, 6, 1].map((w) => w / 64);
/** RGBA pixels of a patch's overlay: in red, green and blue the share of ice round each pixel, 0..255; opaque. Past the patch's
 * border its last pixels carry on. */
export function iceCoverPixels(m: IceMask): Uint8ClampedArray<ArrayBuffer> {
  const { width: w, height: h, wet } = m;
  const reach = (SMOOTHING.length - 1) / 2;
  const clampTo = (x: number, n: number) => Math.min(n - 1, Math.max(0, x));
  const across = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += SMOOTHING[k + reach] * wet[y * w + clampTo(x + k, w)];
      across[y * w + x] = sum;
    }
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += SMOOTHING[k + reach] * across[clampTo(y + k, h) * w + x];
      const share = Math.round(sum * 255);
      out.set([share, share, share, 255], (y * w + x) * 4);
    }
  return out;
}

/** A patch's bounds in degrees [west, south, east, north]. */
export function iceBounds(p: Patch): [number, number, number, number] {
  const deg = 360 / PIXELS_ACROSS;
  return [-180 + p.x0 * deg, 90 - (p.y0 + p.height) * deg, -180 + (p.x0 + p.width) * deg, 90 - p.y0 * deg];
}

const REGION_NAME: Record<IceRegion, string> = { Eurasia: 'Eurasia', North_America: 'North America', Patagonia: 'Patagonia' };
const BASIS_SHORT: Record<IceRegion, string> = {
  Eurasia: 'after DATED-1, most credible',
  North_America: 'PaleoMIST margin compilation',
  Patagonia: 'after Ehlers et al. 2011 and GLIMS',
};
/** The hover line for a point on ice: "Ice sheet (PaleoMIST 1.0, 22.5 ka)" and where its line comes from. */
export function iceHoverRow(epoch: IceEpoch, region: IceRegion): { text: string; detail: string } {
  const half = epoch.bp === 0 ? 'present' : `nearest 2.5 ka epoch`;
  return {
    text: `Ice sheet (${ICE.source.name}, ${epoch.ka} ka)`,
    detail: `${REGION_NAME[region]}: ${BASIS_SHORT[region]} · ${half}, edges step, not interpolated`,
  };
}

/** The status line: the epoch drawn; the title says what the groups did. Null before 80 ka (no reconstruction), for today's ice, and when no ice
 * is drawn in the mapped regions. The caller shows it only with enough ice on screen to see (hooks/useScenariosInView.ts). */
export function iceNote(year: number, mode: PeopleMode, all: Unresolved | undefined): { label: string; title: string } | null {
  const unresolved = all && (all.ice ?? all); // only the groups the ice kept off, not modelled water's
  const epoch = iceEpochAt(year);
  // The present-day epoch (about 700 CE on) is today's ice, which anyone expects to see: no note.
  if (!epoch || epoch.bp === 0 || !epoch.patches.length) return null;
  const basis =`Dated margins (on unless ?ice=0). ${ICE.source.name} (${ICE.source.citation}; ${ICE.source.licence}). Rule: ${ICE.rule} ${ICE.uncertainty.join(' ')}`;
  const area = epoch.patches.reduce((s, p) => s + p.area_km2, 0);
  const head = `Ice sheets: ${ICE.source.name}, ${epoch.ka} ka`;
  const drawn = `Drawn: ${epoch.patches.map((p) => `${REGION_NAME[p.region]} ${millionKm2(p.area_km2, 2)}`).join(', ') || 'no ice in these regions'} (${millionKm2(area, 1)}).`;
  if (mode === 'grid') return { label: head, title: `Grid shows people per cell and places nobody, so cells under the ice keep their people on the map. ${drawn} ${basis}` };
  if (!unresolved) return { label: head, title: `Groups are not being kept off the ice yet: still loading, or the settlement model or ranked sites are off. ${drawn} ${basis}` };
  const placed = unresolved.groups
    ? `Across the whole map (not only this view), ${peopleNotDrawn(unresolved.people)} not drawn: ice leaves no open ground in their grid cell to put them on. They are still counted in the totals.`
    : 'Every group is placed off the ice.';
  return { label: head, title: `${placed} ${drawn} ${basis}` };
}
