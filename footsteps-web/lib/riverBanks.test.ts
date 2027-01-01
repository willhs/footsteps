import { NO_RIVERS, riverBanks } from './riverBanks';
import { decodeRivers, RIVER_WIDTH_M } from './rivers';

// A river running due north along 10.5°E through 50°N, scalerank 4 (200 m wide).
const rivers = decodeRivers({ version: 1, scale: 10_000, rivers: [[4, 105_000, 499_000, 0, 2_000]] });
const banks = riverBanks(rivers);
const mPerDegLon = 111_320 * Math.cos((50 * Math.PI) / 180);
const east = (metres: number) => 10.5 + metres / mPerDegLon;
const metresEast = (lon: number) => (lon - 10.5) * mPerDegLon;
const HALF = RIVER_WIDTH_M[4] / 2;

test('a point is in the river within half its drawn width of the line, plus the margin asked', () => {
  expect(banks.inRiver(east(0), 50)).toBe(true);
  expect(banks.inRiver(east(HALF - 1), 50)).toBe(true);
  expect(banks.inRiver(east(-(HALF - 1)), 50)).toBe(true);
  expect(banks.inRiver(east(HALF + 1), 50)).toBe(false);
  expect(banks.inRiver(east(HALF + 9), 50, 10)).toBe(true);
  expect(banks.inRiver(east(HALF + 11), 50, 10)).toBe(false);
});

test('a point in the water goes to the bank on its own side; a dry one stays', () => {
  const [a] = banks.ashore(east(30), 50);
  expect(metresEast(a)).toBeGreaterThan(HALF);
  expect(metresEast(a)).toBeLessThan(2 * HALF);
  const [b] = banks.ashore(east(-30), 50, 10);
  expect(metresEast(b)).toBeLessThan(-(HALF + 10));
  expect(banks.ashore(east(500), 50)).toEqual([east(500), 50]);
});

test('a point right on the line still gets ashore', () => {
  const [lon, lat] = banks.ashore(10.5, 50, 5);
  expect(banks.inRiver(lon, lat, 5)).toBe(false);
});

test('where the far side of one bank is another river, the point goes on past it', () => {
  // Two 200 m rivers 250 m apart: their water and a 20 m margin leave no gap between them.
  const step = Math.round((250 / mPerDegLon) * 10_000);
  const two = riverBanks(decodeRivers({ version: 1, scale: 10_000, rivers: [[4, 105_000, 499_000, 0, 2_000], [4, 105_000 + step, 499_000, 0, 2_000]] }));
  const [lon, lat] = two.ashore(east(40), 50, 40);
  expect(two.inRiver(lon, lat, 40)).toBe(false);
});

test('one object per loaded file, and with no rivers nothing is in one', () => {
  expect(riverBanks(rivers)).toBe(banks);
  expect(NO_RIVERS.inRiver(10.5, 50, 100)).toBe(false);
  expect(NO_RIVERS.ashore(10.5, 50, 100)).toEqual([10.5, 50]);
});
