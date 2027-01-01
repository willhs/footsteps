import { coreAreaFactors, gatheringStrength, inCoreAreaAt, periodWeights, studiedAt } from './coreAreas';
import table from './coreAreas.json';

const PERIOD_IDS = table.periods.map((period) => period.id); // in periodWeights' order
const MODEL_YEARS = Array.from({ length: 90 }, (_, i) => -100_000 + i * 1000); // every modelled image
const GLACIAL_MAXIMUM = -20_000;

// 0.5° apart over Europe, everyone equally spread: only the areas can make a pattern.
const positions: number[] = [];
for (let lat = 36.25; lat < 60; lat += 0.5) for (let lon = -13.75; lon < 40; lon += 0.5) positions.push(lon, lat);
const even = new Float64Array(positions.length / 2).fill(10);

/** The people after gathering in a year. */
function gathered(year: number, people = even): Float64Array {
  const out = Float64Array.from(people);
  const result = coreAreaFactors(year, positions, people);
  result?.cells.forEach((cell, k) => (out[cell] *= result.factors[k]));
  return out;
}
const sum = (values: Float64Array) => values.reduce((a, b) => a + b, 0);
const at = (lon: number, lat: number, people: Float64Array) => {
  let best = 0;
  const gap = (i: number) => Math.hypot(positions[i * 2] - lon, positions[i * 2 + 1] - lat);
  for (let i = 1; i < people.length; i++) if (gap(i) < gap(best)) best = i;
  return people[best];
};

test('the Dordogne is a core area at the glacial maximum; Brittany is studied but is not one', () => {
  expect(inCoreAreaAt(1.0, 44.95, 'glacial_maximum')).toBeGreaterThan(0.8); // Les Eyzies
  expect(inCoreAreaAt(-1.7, 48.1, 'glacial_maximum')).toBe(0); // Rennes
  expect(studiedAt(-1.7, 48.1)).toBe(1);
  expect(studiedAt(37.6, 55.75)).toBe(0); // Moscow: not in the study
});

test('people gather in the core areas and thin out between them; places outside the study are untouched', () => {
  const people = gathered(GLACIAL_MAXIMUM);
  expect(at(1.0, 44.95, people)).toBeGreaterThan(30); // from 10
  expect(at(-1.7, 48.1, people)).toBeLessThan(3);
  expect(at(37.6, 55.75, people)).toBe(10);
});

test('Europe keeps its number of people in every modelled year, and nobody is negative', () => {
  for (const year of MODEL_YEARS) {
    const people = gathered(year);
    expect(sum(people) / sum(even)).toBeCloseTo(1, 10);
    expect(Math.min(...people)).toBeGreaterThanOrEqual(0);
  }
});

test('the areas change with the climate: a central Rhineland camp area is empty at the coldest and full in the warming', () => {
  const [lon, lat] = [7.4, 50.4]; // Gönnersdorf and Andernach
  expect(inCoreAreaAt(lon, lat, 'glacial_maximum')).toBeLessThan(0.1);
  expect(inCoreAreaAt(lon, lat, 'late_glacial_warm')).toBeGreaterThan(0.8);
  expect(at(lon, lat, gathered(-12_000))).toBeGreaterThan(at(lon, lat, gathered(GLACIAL_MAXIMUM)));
});

test('one period holds, two cross-fade, and the weights always sum to 1', () => {
  const weightsBy = (year: number) => Object.fromEntries(periodWeights(year).map((w, i) => [PERIOD_IDS[i], w]));
  expect(weightsBy(GLACIAL_MAXIMUM).glacial_maximum).toBe(1);
  expect(weightsBy(-60_000).aurignacian).toBe(1); // the first areas also serve the years before them
  expect(weightsBy(-15_050)).toMatchObject({ glacial_maximum: 0.5, late_glacial_warm: 0.5 }); // 17,000 BP, halfway over the gap
  expect(weightsBy(-9_000).younger_dryas).toBe(1);
  for (const year of MODEL_YEARS) expect(periodWeights(year).reduce((a, b) => a + b)).toBeCloseTo(1, 12);
});

test('scrubbing has no jumps: from one image to the next at most a third of the people move', () => {
  for (const year of MODEL_YEARS.slice(1)) {
    const [before, after] = [gathered(year - 1000), gathered(year)];
    const moved = after.reduce((total, n, i) => total + Math.abs(n - before[i]), 0) / 2;
    expect(moved / sum(even)).toBeLessThan(1 / 3);
  }
});

test('the gathering loosens toward HYDE, which is drawn as it is', () => {
  expect(gatheringStrength(-14_000)).toBe(1);
  expect(gatheringStrength(-12_000)).toBe(0.5);
  expect(gatheringStrength(-10_000)).toBe(0);
  expect(coreAreaFactors(-10_000, positions, even)).toBeNull();
});

test('with nobody in any core area, or nobody anywhere, nothing changes', () => {
  const north = even.map((n, i) => (positions[i * 2 + 1] > 57 ? n : 0));
  expect(Array.from(gathered(GLACIAL_MAXIMUM, north))).toEqual(Array.from(north));
  expect(coreAreaFactors(GLACIAL_MAXIMUM, positions, even.map(() => 0))).toBeNull();
});
