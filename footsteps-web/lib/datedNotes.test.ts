// The notes about the year speak only of what is drawn and in view (lib/datedNotes.ts).
import { datedNotes } from './datedNotes';
import { pastWaterEpochs } from './pastWater';

const ALL_ON = { spread: true, pastwater: true, ice: true };
/** 6000 BCE: the climate-adjusted spread, a past-water epoch and an ice epoch all hold. */
const YEAR = -6000;
const seen = { water: pastWaterEpochs(YEAR), ice: true };
const nowhere = { water: [], ice: false };
const base = { year: YEAR, on: ALL_ON, mode: 'units' as const, grid: { adjusted: true }, unresolved: undefined, inView: seen };
const ids = (over: Partial<typeof base> | { grid: null }) => datedNotes({ ...base, ...over }).map((n) => n.id);

test('all three are said, in this order, while all three are drawn and in view', () => {
  expect(ids({})).toEqual(['spread', 'pastwater', 'ice']);
});

test('ice and lakes off screen are not spoken of', () => {
  expect(ids({ inView: nowhere })).toEqual(['spread']);
});

test('a look switched off is not spoken of, though its place is in view', () => {
  expect(ids({ on: { spread: false, pastwater: false, ice: false } })).toEqual([]);
  expect(ids({ on: { ...ALL_ON, ice: false } })).toEqual(['spread', 'pastwater']);
});

test('the spread note follows the people on screen: loading, adjusted, or HYDE’s own', () => {
  const label = (grid: { adjusted?: boolean } | null) => datedNotes({ ...base, grid, inView: nowhere })[0].label;
  expect(label(null)).toMatch(/loading$/);
  expect(label({ adjusted: true })).not.toMatch(/loading|unavailable/);
  expect(label({})).toMatch(/unavailable: showing HYDE's/);
});

test('a year that none of them changes says nothing', () => {
  expect(ids({ year: 1900, inView: { water: pastWaterEpochs(1900), ice: true } })).toEqual([]);
});
