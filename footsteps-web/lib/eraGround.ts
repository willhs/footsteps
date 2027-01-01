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

/** Bilinear colour (0..1) of a whole-world equirectangular w x h RGBA image at a point, written into `out`. Longitude
 * wraps, so the two sides of the 180 degree line meet; latitude stops at the top and bottom rows. */
export function sampleEraInto(out: Rgb, img: Uint8ClampedArray, w: number, h: number, lon: number, lat: number): Rgb {
  const fx = ((lon + 180) / 360) * w - 0.5;
  const fy = ((90 - lat) / 180) * h - 0.5;
  const xi = Math.floor(fx);
  const x0 = ((xi % w) + w) % w;
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(fy)));
  const x1 = (x0 + 1) % w;
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = fx - xi;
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

type WeightPair = [number, number];
type DetailSource = {
  ref: FilledPhoto;
  seaLevel: number;
  tile: DetailPixels;
  weightsAt: (lon: number, lat: number) => WeightPair;
};

/** photoWeight averaged over the shader's five taps (TerrainDetailLayer), per endpoint. It changes on the era image's
 * ~20 km grid, so it is cached once per quarter era pixel (`weights`, one cache per ground tile), not per vertex. */
function makePhotoWeights(era: EraImages, w: number, h: number, ref: FilledPhoto): (lon: number, lat: number) => WeightPair {
  const dx = (WEIGHT_TAP_PX * 360) / w;
  const dy = (WEIGHT_TAP_PX * 180) / h;
  const taps: ReadonlyArray<[number, number]> = [[0, 0], [dx, 0], [-dx, 0], [0, dy], [0, -dy]];
  const weights = new Map<number, WeightPair>();
  return (lon, lat) => {
    const qx = Math.round(((lon + 180) / 360) * w * 4);
    const qy = Math.round(((90 - lat) / 180) * h * 4);
    const key = qy * w * 4 + qx;
    let hit = weights.get(key);
    if (!hit) {
      const cl = (qx / (w * 4)) * 360 - 180;
      const ct = 90 - (qy / (h * 4)) * 180;
      let w0 = 0;
      let w1 = 0;
      for (const [ox, oy] of taps) {
        const rr = sampleEra(ref.rgba, ref.width, ref.height, cl + ox, ct + oy);
        w0 += photoWeight(sampleEra(era.lower, w, h, cl + ox, ct + oy), rr);
        w1 += photoWeight(sampleEra(era.upper, w, h, cl + ox, ct + oy), rr);
      }
      hit = [w0 / taps.length, w1 / taps.length];
      weights.set(key, hit);
    }
    return hit;
  };
}

/** Colour of one point (0..255): blends both era images (and optional pyramid detail) with the flat map's look. */
function makeColourAt(era: EraImages, w: number, h: number, f: number, detail?: DetailSource): (lon: number, lat: number) => Rgb {
  // Scratch colours: colourAt runs once per vertex, and its result is copied out before the next call.
  const lo: Rgb = [0, 0, 0];
  const hi: Rgb = [0, 0, 0];
  const invF = 1 - f;
  if (!detail) {
    return (lon, lat) => {
      sampleEraInto(lo, era.lower, w, h, lon, lat);
      sampleEraInto(hi, era.upper, w, h, lon, lat);
      return baseLook([lo[0] * invF + hi[0] * f, lo[1] * invF + hi[1] * f, lo[2] * invF + hi[2] * f]);
    };
  }
  const { ref, seaLevel, tile, weightsAt } = detail;
  return (lon, lat) => {
    sampleEraInto(lo, era.lower, w, h, lon, lat);
    sampleEraInto(hi, era.upper, w, h, lon, lat);
    const r = sampleEra(ref.rgba, ref.width, ref.height, lon, lat);
    const d = sampleDetail(tile, lon, lat);
    const [w0, w1] = weightsAt(lon, lat);
    // By the sea, the photo counts only where it is land itself (its alpha): its water would paint the land under it dark.
    const land = 1 - coastalShare(ref, lon, lat) * (1 - d[3]);
    const a = recolour(lo, r, d, seaLevel, w0 * land);
    const b = recolour(hi, r, d, seaLevel, w1 * land);
    return baseLook([a[0] * invF + b[0] * f, a[1] * invF + b[1] * f, a[2] * invF + b[2] * f]);
  };
}

/** Krapp biome, annual mean temperature (°C) and precipitation (mm) per 0.5° cell; byte 0 is no-data for climate. */
function makeHabitatLookups(habitat: Uint8ClampedArray): Pick<Ground, 'biomeAt' | 'tempAt' | 'precipAt'> {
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
  const ground: Ground = {
    colourAt: makeColourAt(era, w, h, f),
    ...makeHabitatLookups(habitat),
  };
  if (ref) {
    ground.withDetail = (tile) => ({
      ...ground,
      colourAt: makeColourAt(era, w, h, f, { ref, seaLevel, tile, weightsAt: makePhotoWeights(era, w, h, ref) }),
    });
  }
  return ground;
}
