import { coastalShare, filledPhoto, fillSea } from './landColours';

const W = 64;
const H = 32;
const SEA = [3, 5, 20];
const LAND = [110, 95, 60];
const ICE = [235, 238, 242];

/** A small Earth image: sea everywhere but where `at` gives another colour. */
function earth(at: (x: number, y: number) => number[] | null) {
  const rgba = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rgba.set(at(x, y) ?? SEA, (y * W + x) * 4);
  return { rgba, width: W, height: H };
}
const colour = (rgba: Uint8ClampedArray, x: number, y: number) => [...rgba.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];

/** A continent (x 10-39) with a one-pixel lake in it. */
const continent = (x: number, y: number) => (x >= 10 && x < 40 ? (x === 25 && y === 15 ? SEA : LAND) : null);

test('land colours reach out over the sea, and the photo itself is left alone', () => {
  const photo = earth(continent);
  const filled = filledPhoto(photo);
  expect(colour(filled.rgba, 41, 15)).toEqual(LAND);
  expect(colour(photo.rgba, 41, 15)).toEqual(SEA);
});

test('no sea colour is left, however far from land', () => {
  const filled = filledPhoto(earth(continent));
  for (let x = 40; x < W; x++) expect(Math.max(...colour(filled.rgba, x, 15))).toBeGreaterThan(50);
});

test('a lake keeps its water, in the photo and in an era image', () => {
  const photo = earth(continent);
  const { rgba, lakes } = filledPhoto(photo);
  expect(colour(rgba, 25, 15)).toEqual(SEA);

  const era = earth(continent);
  fillSea(era, lakes);
  expect(colour(era.rgba, 25, 15)).toEqual(SEA);
  expect(colour(era.rgba, 41, 15)).toEqual(LAND);
});

test('ice is not carried onto the coast beside it', () => {
  const photo = earth((x, y) => (y < 10 && x >= 10 && x < 40 ? ICE : continent(x, y)));
  const { rgba } = filledPhoto(photo);
  expect(colour(rgba, 41, 2)).not.toEqual(ICE);
});

test('the coastal share is 1 at sea, 0 well inland and 0 at a lake', () => {
  const filled = filledPhoto(earth(continent));
  const lonLat = (x: number, y: number): [number, number] => [((x + 0.5) / W) * 360 - 180, 90 - ((y + 0.5) / H) * 180];
  expect(coastalShare(filled, ...lonLat(50, 15))).toBe(1);
  expect(coastalShare(filled, ...lonLat(20, 15))).toBe(0);
  expect(coastalShare(filled, ...lonLat(25, 15))).toBe(0);
});
