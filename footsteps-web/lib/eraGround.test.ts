import meta from '../public/habitat_meta.json';
import { cellOffset } from './habitat';
import type { FilledPhoto } from './landColours';
import type { DetailPixels } from './terrainDetail';
import {
  baseLook,
  FLAT_SEA,
  makeGround,
  sampleEraInto,
  type EraImages,
} from './eraGround';

type Rgb = [number, number, number];

/** Independent copy of the flat map's desaturate (0.1) + tint ([230, 230, 235]) look on 0..1 RGB, as 0..255. */
function expectedLook(c: Rgb): Rgb {
  const grey = (c[0] + c[1] + c[2]) / 3;
  return [
    (c[0] + (grey - c[0]) * 0.1) * 230,
    (c[1] + (grey - c[1]) * 0.1) * 230,
    (c[2] + (grey - c[2]) * 0.1) * 235,
  ];
}

function expectRgbClose(actual: Rgb, expected: Rgb, digits = 6) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], digits));
}

function makeImage(w: number, h: number, fill: [number, number, number, number] = [0, 0, 0, 255]): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set(fill, i * 4);
  return rgba;
}

function setPixel(img: Uint8ClampedArray, w: number, x: number, y: number, rgb: [number, number, number], a = 255) {
  img.set([rgb[0], rgb[1], rgb[2], a], (y * w + x) * 4);
}

function makeHabitat(entries: Array<{ lon: number; lat: number; biome: number; temp: number; precip: number }>): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(meta.width * meta.height * 4);
  for (const e of entries) {
    const o = cellOffset(e.lon, e.lat);
    rgba.set([e.biome, e.temp, e.precip, 255], o);
  }
  return rgba;
}

function makeDetailTile(rgbaFill: [number, number, number, number]): DetailPixels {
  const rgba = makeImage(256, 256, rgbaFill);
  return { z: 3, x: 4, y: 3, rgba };
}

function makeFilledPhoto(w: number, h: number, rgb: [number, number, number], coastalValue = 0): FilledPhoto {
  return {
    rgba: makeImage(w, h, [rgb[0], rgb[1], rgb[2], 255]),
    width: w,
    height: h,
    lakes: new Uint8Array(w * h),
    coastal: new Uint8Array(w * h).fill(coastalValue),
  };
}

describe('sampleEraInto', () => {
  // 4 x 2 equirectangular image: pixel centres at lon = -135, -45, 45, 135; lat = 45, -45.
  const w = 4;
  const h = 2;
  const img = makeImage(w, h);
  setPixel(img, w, 0, 0, [255, 0, 0]);
  setPixel(img, w, 1, 0, [0, 255, 0]);
  setPixel(img, w, 2, 0, [0, 0, 255]);
  setPixel(img, w, 3, 0, [255, 255, 0]);
  setPixel(img, w, 0, 1, [255, 0, 255]);
  setPixel(img, w, 1, 1, [0, 255, 255]);
  setPixel(img, w, 2, 1, [100, 150, 200]);
  setPixel(img, w, 3, 1, [50, 100, 150]);

  it('writes the exact pixel colour at a pixel centre and returns the same out array', () => {
    const out: Rgb = [9, 9, 9];
    const ret = sampleEraInto(out, img, w, h, -45, 45);
    expect(ret).toBe(out);
    expectRgbClose(out, [0, 1, 0]);
  });

  it('blends halfway between two horizontal pixels', () => {
    const out: Rgb = [0, 0, 0];
    sampleEraInto(out, img, w, h, -90, 45);
    expectRgbClose(out, [0.5, 0.5, 0]);
  });

  it('blends halfway between two vertical pixels', () => {
    const out: Rgb = [0, 0, 0];
    sampleEraInto(out, img, w, h, -135, 0);
    expectRgbClose(out, [1, 0, 0.5]);
  });

  it('blends all four neighbours at a corner between four pixels', () => {
    const out: Rgb = [0, 0, 0];
    sampleEraInto(out, img, w, h, -90, 0);
    expectRgbClose(out, [0.5, 0.5, 0.5]);
  });

  it('clamps to the top and bottom rows at the north and south poles', () => {
    const north: Rgb = [0, 0, 0];
    const south: Rgb = [0, 0, 0];
    sampleEraInto(north, img, w, h, -45, 90);
    sampleEraInto(south, img, w, h, 45, -90);
    expectRgbClose(north, [0, 1, 0]);
    expectRgbClose(south, [100 / 255, 150 / 255, 200 / 255]);
  });

  it('clamps at 180 west and 180 east today, so the two sides of the 180 degree line do not meet', () => {
    const west: Rgb = [0, 0, 0];
    const east: Rgb = [0, 0, 0];
    sampleEraInto(west, img, w, h, -180, 45);
    sampleEraInto(east, img, w, h, 180, 45);
    // Pixel (0, 0) is red; pixel (3, 0) is yellow. Today fx clamps instead of wrapping modulo w.
    expectRgbClose(west, [1, 0, 0]);
    expectRgbClose(east, [1, 1, 0]);
    expect(west[1]).not.toBeCloseTo(east[1], 3);
  });
});

describe('baseLook', () => {
  it('leaves grey untouched apart from the terrain tint', () => {
    expectRgbClose(baseLook([0.5, 0.5, 0.5]), [115, 115, 117.5]);
  });

  it('keeps black at zero', () => {
    expect(baseLook([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it('desaturates a pure colour toward its grey average and applies the tint', () => {
    expectRgbClose(baseLook([1, 0, 0]), [214 + 2 / 3, 7 + 2 / 3, 7 + 5 / 6]);
  });
});

describe('FLAT_SEA', () => {
  it('is the flat map open sea (3, 5, 20) after baseLook, scaled to 0..1', () => {
    expectRgbClose(FLAT_SEA, [0.012851467, 0.019218249, 0.068424965], 8);
  });
});

describe('makeGround', () => {
  const w = 4;
  const h = 2;

  it('blends the two era images at f = 0, 1, and 0.5', () => {
    const era: EraImages = {
      lower: makeImage(w, h, [60, 120, 180, 255]),
      upper: makeImage(w, h, [180, 60, 60, 255]),
    };
    const habitat = makeHabitat([]);
    const g0 = makeGround(era, w, h, 0, habitat, null, 0);
    const g1 = makeGround(era, w, h, 1, habitat, null, 0);
    const gHalf = makeGround(era, w, h, 0.5, habitat, null, 0);

    expectRgbClose(g0.colourAt(0, 0), expectedLook([60 / 255, 120 / 255, 180 / 255]));
    expectRgbClose(g1.colourAt(0, 0), expectedLook([180 / 255, 60 / 255, 60 / 255]));
    expectRgbClose(gHalf.colourAt(0, 0), expectedLook([120 / 255, 90 / 255, 120 / 255]));
    expect(g0.withDetail).toBeUndefined();
  });

  it('reads biome, temperature, and precipitation from the habitat image, returning null for no-data bytes', () => {
    const habitat = makeHabitat([
      { lon: 10, lat: 20, biome: 12, temp: 141, precip: 255 },
      { lon: 30, lat: 20, biome: 0, temp: 0, precip: 0 },
    ]);
    const era: EraImages = { lower: makeImage(w, h), upper: makeImage(w, h) };
    const ground = makeGround(era, w, h, 0, habitat, null, 0);

    expect(ground.biomeAt(10, 20)).toBe(12);
    expect(ground.tempAt(10, 20)).toBe(20);
    expect(ground.precipAt(10, 20)).toBeCloseTo(10_000, 3);

    expect(ground.biomeAt(30, 20)).toBe(0);
    expect(ground.tempAt(30, 20)).toBeNull();
    expect(ground.precipAt(30, 20)).toBeNull();
  });

  it('reads new pixels when its era images are swapped', () => {
    const era: EraImages = {
      lower: makeImage(w, h, [50, 50, 50, 255]),
      upper: makeImage(w, h, [50, 50, 50, 255]),
    };
    const ground = makeGround(era, w, h, 0.5, makeHabitat([]), null, 0);
    expectRgbClose(ground.colourAt(0, 0), expectedLook([50 / 255, 50 / 255, 50 / 255]));

    era.lower = makeImage(w, h, [100, 100, 100, 255]);
    era.upper = makeImage(w, h, [200, 200, 200, 255]);
    expectRgbClose(ground.colourAt(0, 0), expectedLook([150 / 255, 150 / 255, 150 / 255]));
  });

  describe('withDetail', () => {
    it('applies photo detail inland when era images match the reference photo', () => {
      const era: EraImages = {
        lower: makeImage(w, h, [80, 120, 60, 255]),
        upper: makeImage(w, h, [80, 120, 60, 255]),
      };
      const ref = makeFilledPhoto(w, h, [80, 120, 60], 0);
      const tile = makeDetailTile([120, 180, 90, 255]);
      const habitat = makeHabitat([{ lon: 10, lat: 20, biome: 4, temp: 121, precip: 1 }]);

      const detailed = makeGround(era, w, h, 0.5, habitat, ref, 0).withDetail!(tile);

      // era == ref => photoWeight = 1, coastalShare = 0 => output is the detail colour after baseLook.
      expectRgbClose(detailed.colourAt(10, 20), expectedLook([120 / 255, 180 / 255, 90 / 255]));
      // Habitat lookups stay attached to the detailed ground.
      expect(detailed.biomeAt(10, 20)).toBe(4);
      expect(detailed.tempAt(10, 20)).toBe(10);
      expect(detailed.precipAt(10, 20)).toBe(0);
    });

    it('keeps the era colour over coastal water in the photo (alpha = 0), while inland applies it', () => {
      const era: EraImages = {
        lower: makeImage(w, h, [80, 120, 60, 255]),
        upper: makeImage(w, h, [80, 120, 60, 255]),
      };
      const tile = makeDetailTile([20, 30, 80, 0]);
      const habitat = makeHabitat([]);

      const coastal = makeGround(era, w, h, 0, habitat, makeFilledPhoto(w, h, [80, 120, 60], 1), 0).withDetail!(tile);
      const inland = makeGround(era, w, h, 0, habitat, makeFilledPhoto(w, h, [80, 120, 60], 0), 0).withDetail!(tile);

      // By the coast with photo alpha = 0, land factor is 0 so the era colour is preserved.
      expectRgbClose(coastal.colourAt(10, 20), expectedLook([80 / 255, 120 / 255, 60 / 255]));
      // Inland with seaLevel = 0 and the same alpha = 0 tile, land factor is 1 so detail replaces it.
      expectRgbClose(inland.colourAt(10, 20), expectedLook([20 / 255, 30 / 255, 80 / 255]));
    });

    it('uses separate photo weights for lower and upper eras and averages the five taps', () => {
      // 8 x 4 grid: pixel is 45° x 45°, WEIGHT_TAP_PX = 0.75 => tap offset = 33.75°.
      const dw = 8;
      const dh = 4;
      const lower = makeImage(dw, dh, [100, 100, 100, 255]);
      // Paint pixel (3, 1) white so only the +dx tap from (-67.5, 22.5) hits ice (weight 0).
      setPixel(lower, dw, 3, 1, [255, 255, 255]);
      // Upper era is painted white everywhere (weight 0 against non-ice ref).
      const upper = makeImage(dw, dh, [255, 255, 255, 255]);
      const ref = makeFilledPhoto(dw, dh, [100, 100, 100], 0);
      const tile = makeDetailTile([200, 100, 50, 255]);

      const detailed = makeGround({ lower, upper }, dw, dh, 0.5, makeHabitat([]), ref, 0).withDetail!(tile);

      // Lower: 4 of 5 taps have photoWeight 1, +dx tap has photoWeight 0 => w0 = 0.8.
      //   recolour([100,100,100], [100,100,100], [200,100,50,255], 0, 0.8) = [180, 100, 60] / 255.
      // Upper: all 5 taps have photoWeight 0 => stays [255, 255, 255] / 255.
      // f = 0.5 => [217.5, 177.5, 157.5] / 255.
      expectRgbClose(detailed.colourAt(-67.5, 22.5), expectedLook([217.5 / 255, 177.5 / 255, 157.5 / 255]));
    });

    it('reuses cached weights for the same quarter-pixel while reading new era pixels after a swap', () => {
      const era: EraImages = {
        lower: makeImage(w, h, [100, 100, 100, 255]),
        upper: makeImage(w, h, [100, 100, 100, 255]),
      };
      const ref = makeFilledPhoto(w, h, [100, 100, 100], 0);
      const tile = makeDetailTile([50, 50, 50, 255]);

      const detailed = makeGround(era, w, h, 0, makeHabitat([]), ref, 0).withDetail!(tile);
      // Warm cache: w0 = 1, ratio = 1, recoloured = detail (50 / 255).
      expectRgbClose(detailed.colourAt(10, 20), expectedLook([50 / 255, 50 / 255, 50 / 255]));

      // Swap era.lower to painted white (photoWeight would be 0 if recomputed, keeping 255 / 255 = 1).
      // With cached w0 = 1, recolour uses ratio = 255/100 and detail = 50/255 => 127.5 / 255 = 0.5.
      era.lower = makeImage(w, h, [255, 255, 255, 255]);
      // Same quarter-pixel hits the cache (0.5); a distant quarter-pixel computes w0 = 0 (1.0).
      expectRgbClose(detailed.colourAt(10, 20), expectedLook([0.5, 0.5, 0.5]));
      expectRgbClose(detailed.colourAt(-120, -40), expectedLook([1, 1, 1]));
    });
  });
});
