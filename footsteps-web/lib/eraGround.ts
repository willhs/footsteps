// The year's ground for the close-up 3D (lib/close3d.ts `Ground`), from the two era images either side of the year,
// the habitat lookup and, with `?terrain_tiles=1`, the colour pyramid's reference photo (lib/terrainDetail.ts).
// Called for every vertex of every ground tile (~17,000 per tile), so the samplers below avoid allocating.
import { cellOffset, decodePrecip, decodeTemp } from './habitat';
import type { Ground } from './close3d';
import { coastalShare, type FilledPhoto } from './landColours';
import { photoWeight, recolour, sampleDetail, WEIGHT_TAP_PX, type DetailPixels } from './terrainDetail';

type Rgb = [number, number, number];

/** The flat map's dimmed day colours (layers/TerrainReliefLayer.ts draws with the same), so people stay the brightest thing. */
export const TERRAIN_TINT: [number, number, number] = [230, 230, 235];
export const TERRAIN_DESATURATE = 0.1;

/** Bilinear colour (0..1) of an equirectangular w x h RGBA image at a point, written into `out`. */
export function sampleEraInto(out: Rgb, img: Uint8ClampedArray, w: number, h: number, lon: number, lat: number): Rgb {
  const fx = ((lon + 180) / 360) * w - 0.5;
  const fy = ((90 - lat) / 180) * h - 0.5;
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(fx)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(fy)));
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = Math.min(1, Math.max(0, fx - x0));
  const ty = Math.min(1, Math.max(0, fy - y0));
  const a = (y0 * w + x0) * 4;
  const b = (y0 * w + x1) * 4;
  const c = (y1 * w + x0) * 4;
  const d = (y1 * w + x1) * 4;
  for (let k = 0; k < 3; k++) out[k] = ((img[a + k] * (1 - tx) + img[b + k] * tx) * (1 - ty) + (img[c + k] * (1 - tx) + img[d + k] * tx) * ty) / 255;
  return out;
}

/** Bilinear colour (0..1) of an equirectangular w x h RGBA image at a point. */
export function sampleEra(img: Uint8ClampedArray, w: number, h: number, lon: number, lat: number): Rgb {
  return sampleEraInto([0, 0, 0], img, w, h, lon, lat);
}

/** The flat map's look (desaturate, then tint) on a 0..1 colour, as 0..255. */
export function baseLook(c: Rgb): Rgb {
  const grey = (c[0] + c[1] + c[2]) / 3;
  return [
    (c[0] + (grey - c[0]) * TERRAIN_DESATURATE) * TERRAIN_TINT[0],
    (c[1] + (grey - c[1]) * TERRAIN_DESATURATE) * TERRAIN_TINT[1],
    (c[2] + (grey - c[2]) * TERRAIN_DESATURATE) * TERRAIN_TINT[2],
  ];
}

/** The flat map's open sea (0..1, before the night shading): one colour, (3, 5, 20), in every Earth image (footstep-generator/terrain_image.py). */
export const FLAT_SEA = baseLook([3 / 255, 5 / 255, 20 / 255]).map((v) => v / 255) as Rgb;

/** The pixels of the two era images, read at every sample: whoever owns them may move them on to newer images, and a
 * superseded ground then reads those too, holding none of its own. */
export type EraImages = { lower: Uint8ClampedArray; upper: Uint8ClampedArray };

/** Weights are kept on a grid this many times finer than the era image's pixels, each way. */
const WEIGHT_STEPS_PER_PX = 4;

/** How far each era image (lower, upper) takes the photo's detail at a point. */
type WeightsAt = (lon: number, lat: number) => [number, number];

/** The photo weights of one ground tile: `photoWeight` averaged over the shader's five taps (TerrainDetailLayer), per era image. They change on
 * the era image's ~20 km grid, so each is worked out once per quarter era pixel and kept, not once per vertex. */
function photoWeights(era: EraImages, w: number, h: number, ref: FilledPhoto): WeightsAt {
  const across = w * WEIGHT_STEPS_PER_PX;
  const down = h * WEIGHT_STEPS_PER_PX;
  const dx = (WEIGHT_TAP_PX * 360) / w;
  const dy = (WEIGHT_TAP_PX * 180) / h;
  const taps = [[0, 0], [dx, 0], [-dx, 0], [0, dy], [0, -dy]];
  const known = new Map<number, [number, number]>();

  return (lon, lat) => {
    const qx = Math.round(((lon + 180) / 360) * across);
    const qy = Math.round(((90 - lat) / 180) * down);
    const key = qy * across + qx;
    const hit = known.get(key);
    if (hit) return hit;

    const [cl, ct] = [(qx / across) * 360 - 180, 90 - (qy / down) * 180];
    let lower = 0;
    let upper = 0;
    for (const [ox, oy] of taps) {
      const r = sampleEra(ref.rgba, ref.width, ref.height, cl + ox, ct + oy);
      lower += photoWeight(sampleEra(era.lower, w, h, cl + ox, ct + oy), r);
      upper += photoWeight(sampleEra(era.upper, w, h, cl + ox, ct + oy), r);
    }
    const weights: [number, number] = [lower / taps.length, upper / taps.length];
    known.set(key, weights);
    return weights;
  };
}

/** What one ground tile's colours take their detail from. */
type PhotoDetail = { ref: FilledPhoto; tile: DetailPixels; weightsAt: WeightsAt; seaLevel: number };

/** The colour of one point: the two era images blended (`f`, 0 = lower, 1 = upper), each first given its share of the photo's detail if there is
 * one, then the flat map's look. */
function pointColour(era: EraImages, w: number, h: number, f: number): (lon: number, lat: number, photo?: PhotoDetail) => Rgb {
  // Scratch colours: this runs once per vertex, and its result is copied out before the next call.
  const lo: Rgb = [0, 0, 0];
  const hi: Rgb = [0, 0, 0];
  return (lon, lat, photo) => {
    sampleEraInto(lo, era.lower, w, h, lon, lat);
    sampleEraInto(hi, era.upper, w, h, lon, lat);
    let a: Rgb = lo;
    let b: Rgb = hi;
    if (photo) {
      const { ref, tile, weightsAt, seaLevel } = photo;
      const r = sampleEra(ref.rgba, ref.width, ref.height, lon, lat);
      const d = sampleDetail(tile, lon, lat);
      const [lower, upper] = weightsAt(lon, lat);
      // By the sea, the photo counts only where it is land itself (its alpha): its water would paint the land under it dark.
      const land = 1 - coastalShare(ref, lon, lat) * (1 - d[3]);
      a = recolour(lo, r, d, seaLevel, lower * land);
      b = recolour(hi, r, d, seaLevel, upper * land);
    }
    return baseLook([a[0] * (1 - f) + b[0] * f, a[1] * (1 - f) + b[1] * f, a[2] * (1 - f) + b[2] * f]);
  };
}

/** Biome, temperature and rain of the 0.5° cell a point is in, from the habitat image's three channels. A 0 there is "no data" for the last two. */
function habitatLookups(habitat: Uint8ClampedArray): Pick<Ground, 'biomeAt' | 'tempAt' | 'precipAt'> {
  return {
    biomeAt: (lon, lat) => habitat[cellOffset(lon, lat)],
    tempAt: (lon, lat) => {
      const b = habitat[cellOffset(lon, lat) + 1];
      return b ? decodeTemp(b) : null;
    },
    precipAt: (lon, lat) => {
      const b = habitat[cellOffset(lon, lat) + 2];
      return b ? decodePrecip(b) : null;
    },
  };
}

/** What the close-up 3D ground needs to know about the year: its Earth colour (the two era images
 * blended, with the flat map's tint), Krapp biome and temperature per 0.5° cell. With the reference photo
 * (`ref`, lib/terrainDetail.ts) it can also take a pyramid tile's detail, as the flat map's tiles do. The colours are land's: the photo's sea is
 * filled (lib/landColours.ts), and the era images' by whoever hands them over. */
export function makeGround(
  era: EraImages, w: number, h: number, f: number, habitat: Uint8ClampedArray,
  ref: FilledPhoto | null, seaLevel: number,
): Ground {
  const colourOf = pointColour(era, w, h, f);
  const ground: Ground = { colourAt: (lon, lat) => colourOf(lon, lat), ...habitatLookups(habitat) };
  if (ref)
    ground.withDetail = (tile) => {
      const photo: PhotoDetail = { ref, tile, weightsAt: photoWeights(era, w, h, ref), seaLevel };
      return { ...ground, colourAt: (lon, lat) => colourOf(lon, lat, photo) };
    };
  return ground;
}
