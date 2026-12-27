import meta from '../public/habitat_meta.json';
import { baseLook, FLAT_SEA, makeGround, sampleEraInto, type EraImages } from './eraGround';
import { cellOffset } from './habitat';
import type { FilledPhoto } from './landColours';
import type { DetailPixels } from './terrainDetail';

// Everything here is made up: tiny images whose answers can be worked out by hand.
type Rgb = [number, number, number];

const CHANNELS = 4; // RGBA
const DETAIL_PX = 256;

/** An RGBA image from one colour per pixel, row by row from the north-west. */
const image = (pixels: readonly Rgb[]) => new Uint8ClampedArray(pixels.flatMap((p) => [...p, 255]));
const plain = (colour: Rgb, count: number) => image(Array.from({ length: count }, () => colour));

/** The middle of a pixel of a w x h image of the whole Earth. */
const lonOf = (x: number, w: number) => ((x + 0.5) / w) * 360 - 180;
const latOf = (y: number, h: number) => 90 - ((y + 0.5) / h) * 180;

const near = (got: readonly number[], want: readonly number[]) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 9));
};

/** The drawn colour (0..255) of an image colour (0..255): `baseLook` has its own tests. */
const drawn = (c: readonly number[]) => baseLook([c[0] / 255, c[1] / 255, c[2] / 255]);
const mean = (a: readonly number[], b: readonly number[], t = 0.5) => a.map((v, i) => v * (1 - t) + b[i] * t);

describe('sampleEraInto', () => {
  const [W, H] = [4, 2];
  // North row, then south row.
  const north: Rgb[] = [[10, 20, 30], [50, 60, 70], [90, 100, 110], [130, 140, 150]];
  const south: Rgb[] = [[200, 10, 0], [210, 20, 0], [220, 30, 0], [230, 40, 0]];
  const img = image([...north, ...south]);
  const at = (lon: number, lat: number) => sampleEraInto([0, 0, 0], img, W, H, lon, lat).map((v) => v * 255);

  it('is the pixel itself at every pixel centre', () => {
    north.forEach((c, x) => near(at(lonOf(x, W), latOf(0, H)), c));
    south.forEach((c, x) => near(at(lonOf(x, W), latOf(1, H)), c));
  });

  it('is the average halfway between two pixels, across and down', () => {
    near(at(lonOf(1.5, W), latOf(0, H)), mean(north[1], north[2]));
    near(at(lonOf(1, W), latOf(0.5, H)), mean(north[1], south[1]));
    near(at(lonOf(1.5, W), latOf(0.5, H)), mean(mean(north[1], north[2]), mean(south[1], south[2])));
  });

  it('leans to the nearer pixel', () => {
    near(at(lonOf(1.25, W), latOf(0, H)), mean(north[1], north[2], 0.25));
  });

  it('keeps the edge row at both poles', () => {
    near(at(lonOf(1, W), 90), north[1]);
    near(at(lonOf(1, W), -90), south[1]);
  });

  it('does not join up at the 180 degree line: each side keeps its own edge pixel (what happens today)', () => {
    const lat = latOf(0, H);
    near(at(-180, lat), north[0]);
    near(at(180, lat), north[W - 1]);
    // They are the same place. An image that wrapped round would give both the average of the two edge pixels.
    expect(at(-180, lat)).not.toEqual(at(180, lat));
  });

  it('writes into the colour it is given', () => {
    const out: Rgb = [9, 9, 9];
    expect(sampleEraInto(out, img, W, H, lonOf(2, W), latOf(0, H))).toBe(out);
    near(out.map((v) => v * 255), north[2]);
  });
});

describe('baseLook', () => {
  it('only tints a grey', () => near(baseLook([0.5, 0.5, 0.5]), [115, 115, 117.5]));

  it('leaves black black', () => near(baseLook([0, 0, 0]), [0, 0, 0]));

  it('takes a tenth of the way to grey from a pure colour, then tints it', () => {
    // Pure red: its grey is 1/3, so red falls to 14/15 and the others rise to 1/30.
    near(baseLook([1, 0, 0]), [(14 / 15) * 230, 230 / 30, 235 / 30]);
    near(baseLook([0, 0, 1]), [230 / 30, 230 / 30, (14 / 15) * 235]);
  });
});

it("FLAT_SEA is the images' sea colour (3, 5, 20) with the flat map's look, 0..1", () => {
  const grey = 28 / 3;
  near(FLAT_SEA, [
    ((3 * 0.9 + grey * 0.1) / 255) * (230 / 255),
    ((5 * 0.9 + grey * 0.1) / 255) * (230 / 255),
    ((20 * 0.9 + grey * 0.1) / 255) * (235 / 255),
  ]);
});

const [W, H] = [8, 4];
const noHabitat = new Uint8ClampedArray(meta.width * meta.height * CHANNELS);
const [LON, LAT] = [lonOf(3, W), latOf(1, H)];

describe('makeGround: the colour without a photo', () => {
  const LOWER: Rgb = [40, 80, 20];
  const UPPER: Rgb = [140, 120, 60];
  const groundAt = (f: number) =>
    makeGround({ lower: plain(LOWER, W * H), upper: plain(UPPER, W * H) }, W, H, f, noHabitat, null, 0);

  it('is the older image at f = 0, the newer at f = 1 and half of each at f = 0.5', () => {
    near(groundAt(0).colourAt(LON, LAT), drawn(LOWER));
    near(groundAt(1).colourAt(LON, LAT), drawn(UPPER));
    near(groundAt(0.5).colourAt(LON, LAT), drawn([90, 100, 40]));
  });

  it('is read at the point asked for', () => {
    const pixels: Rgb[] = Array.from({ length: W * H }, (_, i) => [i, 2 * i, 3 * i]);
    const ground = makeGround({ lower: image(pixels), upper: image(pixels) }, W, H, 0.5, noHabitat, null, 0);
    for (const [x, y] of [[0, 0], [5, 0], [2, 3], [7, 2]]) near(ground.colourAt(lonOf(x, W), latOf(y, H)), drawn(pixels[y * W + x]));
  });

  it('hands out a colour that the next call does not overwrite', () => {
    const pixels: Rgb[] = Array.from({ length: W * H }, (_, i) => [i, 2 * i, 3 * i]);
    const ground = makeGround({ lower: image(pixels), upper: image(pixels) }, W, H, 0, noHabitat, null, 0);
    const first = ground.colourAt(lonOf(1, W), latOf(1, H));
    ground.colourAt(lonOf(6, W), latOf(3, H));
    near(first, drawn(pixels[W + 1]));
  });

  it('reads the new pixels when its era images are swapped', () => {
    const images: EraImages = { lower: plain(LOWER, W * H), upper: plain(UPPER, W * H) };
    const ground = makeGround(images, W, H, 0.5, noHabitat, null, 0);
    ground.colourAt(LON, LAT);
    images.lower = plain([10, 10, 10], W * H);
    near(ground.colourAt(LON, LAT), drawn([75, 65, 35]));
    images.upper = plain([30, 50, 70], W * H);
    near(ground.colourAt(LON, LAT), drawn([20, 30, 40]));
  });

  it('has no detail to offer without a photo', () => expect(groundAt(0).withDetail).toBeUndefined());
});

describe('makeGround: biome, temperature and rain', () => {
  const habitat = new Uint8ClampedArray(meta.width * meta.height * CHANNELS);
  const put = (lon: number, lat: number, bytes: [biome: number, temp: number, rain: number]) => habitat.set(bytes, cellOffset(lon, lat));
  put(30.25, 10.25, [12, 141, 128]);
  put(30.75, 10.25, [28, 1, 1]); // the lowest value each can hold: a value, not "no data"
  put(31.25, 10.25, [21, 0, 0]);
  put(-179.75, 0.25, [7, 101, 255]);
  const pixels = plain([1, 1, 1], W * H);
  const ground = makeGround({ lower: pixels, upper: pixels }, W, H, 0, habitat, null, 0);

  it('reads the biome code of the cell, 0 where there is none', () => {
    expect(ground.biomeAt(30.25, 10.25)).toBe(12);
    expect(ground.biomeAt(30.01, 10.49)).toBe(12); // anywhere in the half-degree cell
    expect(ground.biomeAt(30.75, 10.25)).toBe(28);
    expect(ground.biomeAt(60, 60)).toBe(0);
  });

  it('decodes the temperature: 0.5 degrees a step from -50', () => {
    expect(ground.tempAt(30.25, 10.25)).toBe(20);
    expect(ground.tempAt(30.75, 10.25)).toBe(-50);
  });

  it('decodes the rain: a log scale up to 10,000 mm', () => {
    expect(ground.precipAt(30.25, 10.25)).toBeCloseTo(10001 ** 0.5 - 1, 6); // byte 128 is half way up the scale
    expect(ground.precipAt(30.75, 10.25)).toBe(0);
    expect(ground.precipAt(-179.75, 0.25)).toBeCloseTo(10000, 6);
  });

  it('gives null for temperature and rain where the byte is 0 (no data), and still the biome', () => {
    expect(ground.tempAt(31.25, 10.25)).toBeNull();
    expect(ground.precipAt(31.25, 10.25)).toBeNull();
    expect(ground.biomeAt(31.25, 10.25)).toBe(21);
  });

  it('is one cell at 180 east and 180 west, unlike the colour', () => {
    expect(ground.biomeAt(180, 0.25)).toBe(7);
    expect(ground.biomeAt(-180, 0.25)).toBe(7);
    expect(ground.tempAt(180, 0.25)).toBe(0);
  });
});

describe('makeGround: the colour with a photo', () => {
  const PHOTO: Rgb = [40, 60, 25];
  const ERA: Rgb = [60, 72, 35]; // the photo times (1.5, 1.2, 1.4): in the range the photo's detail is trusted in
  const DETAIL: Rgb = [50, 50, 30];
  const DETAILED: Rgb = [75, 60, 42]; // the detail times the same
  const PAINTED: Rgb = [255, 255, 255]; // far brighter than the photo: painted ice, which takes no detail

  /** A photo of one colour that is all coast or all inland. */
  const photo = (coast: 0 | 1): FilledPhoto => ({
    rgba: plain(PHOTO, W * H), width: W, height: H,
    lakes: new Uint8Array(W * H), coastal: new Uint8Array(W * H).fill(coast),
  });
  /** One detail tile over the whole map. `land`: its alpha, 0..255. */
  const detail = (land: number, colour = DETAIL): DetailPixels => {
    const rgba = new Uint8ClampedArray(DETAIL_PX * DETAIL_PX * CHANNELS);
    for (let i = 0; i < rgba.length; i += CHANNELS) rgba.set([...colour, land], i);
    return { z: 0, x: 0, y: 0, rgba };
  };
  const era = (lower: Rgb = ERA, upper: Rgb = ERA): EraImages => ({ lower: plain(lower, W * H), upper: plain(upper, W * H) });
  const groundOf = (images: EraImages, f = 0, coast: 0 | 1 = 0, sea = 0) => makeGround(images, W, H, f, noHabitat, photo(coast), sea);

  it("inland: the photo's detail in the era's colours, whatever its alpha", () => {
    const ground = groundOf(era());
    near(ground.withDetail!(detail(255)).colourAt(LON, LAT), drawn(DETAILED));
    near(ground.withDetail!(detail(0)).colourAt(LON, LAT), drawn(DETAILED));
  });

  it('by the coast: the photo counts only as far as it is land itself', () => {
    const ground = groundOf(era(), 0, 1);
    near(ground.withDetail!(detail(255)).colourAt(LON, LAT), drawn(DETAILED));
    near(ground.withDetail!(detail(0)).colourAt(LON, LAT), drawn(ERA));
    near(ground.withDetail!(detail(102)).colourAt(LON, LAT), drawn(mean(ERA, DETAILED, 102 / 255)));
  });

  it("on a shelf bared by a low sea: no detail where today's photo is sea", () => {
    near(groundOf(era(), 0, 0, -120).withDetail!(detail(0)).colourAt(LON, LAT), drawn(ERA));
    near(groundOf(era(), 0, 0, -120).withDetail!(detail(255)).colourAt(LON, LAT), drawn(DETAILED));
  });

  it('blends the two images after each has taken its own share of the photo', () => {
    const images = era(ERA, PAINTED);
    near(groundOf(images, 0).withDetail!(detail(255)).colourAt(LON, LAT), drawn(DETAILED));
    near(groundOf(images, 1).withDetail!(detail(255)).colourAt(LON, LAT), drawn(PAINTED));
    near(groundOf(images, 0.5).withDetail!(detail(255)).colourAt(LON, LAT), drawn(mean(DETAILED, PAINTED)));
  });

  it('leaves the ground itself plain, and keeps its lookups', () => {
    const ground = groundOf(era());
    const detailed = ground.withDetail!(detail(255));
    near(ground.colourAt(LON, LAT), drawn(ERA));
    expect(detailed.biomeAt).toBe(ground.biomeAt);
    expect(detailed.tempAt).toBe(ground.tempAt);
    expect(detailed.precipAt).toBe(ground.precipAt);
  });

  describe("the photo's weight", () => {
    // Photo-derived up to column 3, painted from column 4 on. The weight is the mean of five taps: the point, and 0.75 of a pixel to each side.
    const PAINTED_FROM = 4;
    const half = image(Array.from({ length: W * H }, (_, i) => (i % W < PAINTED_FROM ? ERA : PAINTED)));
    const images = (): EraImages => ({ lower: half, upper: half });

    it('fades over five taps: one of them reaches the painted ground beside it', () => {
      const ground = groundOf(images()).withDetail!(detail(255));
      near(ground.colourAt(lonOf(2, W), LAT), drawn(DETAILED)); // every tap on photo ground
      near(ground.colourAt(lonOf(3, W), LAT), drawn(mean(ERA, DETAILED, 4 / 5)));
      near(ground.colourAt(lonOf(4, W), LAT), drawn(PAINTED));
    });

    it('looks north and south as well', () => {
      const rows = image(Array.from({ length: W * H }, (_, i) => (i < 2 * W ? ERA : PAINTED)));
      const ground = groundOf({ lower: rows, upper: rows }).withDetail!(detail(255));
      near(ground.colourAt(LON, latOf(1, H)), drawn(mean(ERA, DETAILED, 4 / 5)));
      near(ground.colourAt(LON, latOf(0, H)), drawn(DETAILED));
    });

    it('is worked out once per quarter pixel and tile: a swap changes the colours, not a weight already known', () => {
      const swapped = era(ERA, ERA);
      const ground = groundOf(swapped);
      const before = ground.withDetail!(detail(255));
      near(before.colourAt(LON, LAT), drawn(DETAILED));
      swapped.lower = plain(PAINTED, W * H);
      // The old weight (1) still lets the detail in: 255 x 50 / 40 is past white in every channel.
      near(before.colourAt(LON, LAT), drawn([255, 255 * (50 / 60), 255]));
      near(before.colourAt(LON + 360 / W / 10, LAT), drawn([255, 255 * (50 / 60), 255])); // the same quarter pixel
      near(before.colourAt(LON + 360 / W / 4, LAT), drawn(PAINTED)); // the next one
      near(ground.withDetail!(detail(255)).colourAt(LON, LAT), drawn(PAINTED)); // another tile
    });
  });
});

it('pins the exact colours of a made-up world, plain and with detail', () => {
  // A photo of mixed pixels, two era images made from it as terrain_image.py makes them (photo x a slow ratio), with some ice and sea.
  const [w, h] = [16, 8];
  const noise = (i: number, salt: number) => ((i * 7919 + salt * 104729) % 997) / 997;
  const photoPixels = Array.from({ length: w * h }, (_, i): Rgb => [30 + 90 * noise(i, 1), 40 + 80 * noise(i, 2), 15 + 50 * noise(i, 3)]);
  const eraPixels = (salt: number) =>
    photoPixels.map((p, i): Rgb => {
      if (noise(i, salt) < 0.1) return [235, 238, 242];
      if (noise(i, salt) > 0.9) return [3, 5, 20];
      const ratio = 0.5 + noise(i, salt + 1);
      return [p[0] * ratio, p[1] * ratio, p[2] * ratio];
    });
  const ref: FilledPhoto = {
    rgba: image(photoPixels), width: w, height: h,
    lakes: new Uint8Array(w * h), coastal: Uint8Array.from({ length: w * h }, (_, i) => (noise(i, 9) < 0.4 ? 1 : 0)),
  };
  const tile: DetailPixels = {
    z: 0, x: 0, y: 0,
    rgba: Uint8ClampedArray.from({ length: DETAIL_PX * DETAIL_PX * CHANNELS }, (_, i) => 20 + 200 * noise(i, 5)),
  };
  const images: EraImages = { lower: image(eraPixels(11)), upper: image(eraPixels(13)) };
  const ground = makeGround(images, w, h, 0.3, noHabitat, ref, -40);
  const detailed = ground.withDetail!(tile);
  const POINTS = 24;
  const points = Array.from({ length: POINTS }, (_, i) => [-180 + 360 * noise(i, 21), 90 - 180 * noise(i, 22)] as const);
  expect(points.map(([lon, lat]) => ({ plain: ground.colourAt(lon, lat).join(' '), detail: detailed.colourAt(lon, lat).join(' ') }))).toMatchSnapshot();
});
