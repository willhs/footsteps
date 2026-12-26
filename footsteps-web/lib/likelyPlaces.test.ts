import { likelyPlaceFactors, likelyPlaces, refugeStrength } from './likelyPlaces';

const WIDTH = 4320; // the drawn 5′ grid
const MODEL_YEARS = Array.from({ length: 90 }, (_, i) => -100_000 + i * 1000); // every modelled image
const GLACIAL_MAXIMUM = -20_000;

const cellOf = (lon: number, lat: number) => Math.floor((90 - lat) * 12) * WIDTH + Math.floor((lon + 180) * 12);

/** Every fourth 5′ cell of a box, everyone equally spread: only the likely places can make a pattern. */
function box(west: number, south: number, east: number, north: number): number[] {
  const cells: number[] = [];
  for (let lat = north - 1 / 24; lat > south; lat -= 1 / 3) for (let lon = west + 1 / 24; lon < east; lon += 1 / 3) cells.push(cellOf(lon, lat));
  return cells;
}
const africa = box(10, -20, 40, 10);
const even = new Float64Array(africa.length).fill(10);
const nowhereMapped = new Float64Array(africa.length);

const sum = (values: ArrayLike<number>) => Array.from(values).reduce((a, b) => a + b, 0);
const gathered = (year: number, people = even) => {
  const factors = likelyPlaceFactors(year, africa, WIDTH, people, nowhereMapped);
  return people.map((n, i) => n * (factors ? factors[i] : 1));
};
const moved = (a: Float64Array, b: Float64Array) => a.reduce((total, n, i) => total + Math.abs(n - b[i]), 0) / 2 / sum(a);

test('people gather: half of them on a small part of the land, and the total is kept in every modelled year', () => {
  const people = gathered(GLACIAL_MAXIMUM);
  const sorted = Array.from(people).sort((a, b) => b - a);
  let [held, cells] = [0, 0];
  while (held < sum(people) / 2) held += sorted[cells++];
  expect(cells / sorted.length).toBeLessThan(0.08); // evenly spread it would be 0.5
  for (const year of MODEL_YEARS) {
    const now = gathered(year);
    expect(sum(now) / sum(even)).toBeCloseTo(1, 10);
    expect(Math.min(...now)).toBeGreaterThanOrEqual(0);
  }
});

test('the places change with the climate and come back with it', () => {
  // Sea level −126 m at the glacial maximum, −76 m at both 44,000 and 12,000 BCE (climate_series.json).
  const cold = likelyPlaces(GLACIAL_MAXIMUM, africa, WIDTH);
  const milder = likelyPlaces(-44_000, africa, WIDTH);
  const milderAgain = likelyPlaces(-12_000, africa, WIDTH);
  const apart = (a: Float64Array, b: Float64Array) => a.reduce((total, n, i) => total + Math.abs(n - b[i]), 0) / (sum(a) + sum(b));
  expect(apart(cold, milder)).toBeGreaterThan(0.4);
  expect(apart(milder, milderAgain)).toBeLessThan(0.15);
});

test('scrubbing has no jumps: from one image to the next at most half of the people move', () => {
  const steps = MODEL_YEARS.slice(1).map((year) => moved(gathered(year - 1000), gathered(year)));
  expect(Math.max(...steps)).toBeLessThan(0.5);
});

test('people stay within reach: Africa and Australia do not exchange anyone', () => {
  const australia = box(130, -30, 145, -18);
  const cells = [...africa, ...australia];
  const people = new Float64Array(cells.length).fill(10);
  const factors = likelyPlaceFactors(GLACIAL_MAXIMUM, cells, WIDTH, people, new Float64Array(cells.length))!;
  expect(sum(factors.slice(0, africa.length)) / africa.length).toBeCloseTo(1, 10);
});

test('Australia’s named refuges are likely while they were occupied, and only as likely as anywhere after', () => {
  const murray = [cellOf(142, -34)];
  expect(likelyPlaces(GLACIAL_MAXIMUM, murray, WIDTH)[0]).toBeGreaterThan(0.8);
  expect(likelyPlaces(-14_000, murray, WIDTH)[0]).toBeGreaterThan(0.8);
  expect(refugeStrength(-23_050)).toBe(1); // 25,000 years ago
  expect(refugeStrength(-24_550)).toBeCloseTo(0.5);
  expect(refugeStrength(-40_000)).toBe(0);
});

test('mapped Europe is left out, and HYDE’s years are drawn as they are', () => {
  const everywhereMapped = new Float64Array(africa.length).fill(1);
  const factors = likelyPlaceFactors(GLACIAL_MAXIMUM, africa, WIDTH, even, everywhereMapped)!;
  expect(factors.every((factor) => factor === 1)).toBe(true);
  expect(likelyPlaceFactors(-10_000, africa, WIDTH, even, nowhereMapped)).toBeNull();
});
