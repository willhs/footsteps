import { UnitKind } from '../layers/units';
import { unitsOf } from './unitFixtures';
import { buildUnitMorph } from './unitMorph';
import { sliceUnits, WORLD } from './unitRegion';

// A 8×4 world of 45° cells; ten bands in each of four places.
const width = 8;
const cell = (row: number, col: number) => row * width + col;
const units = unitsOf([cell(1, 0), cell(1, 3), cell(1, 7), cell(2, 4)].map((c) => ({ cell: c, kind: UnitKind.Band, count: 10 })));
const cellsOf = (u: ReturnType<typeof sliceUnits>) => [...new Set(Array.from(u.ids, (id) => Math.floor(id / 32)))];

test('keeps only units whose cell is inside the region, in id order', () => {
  const slice = sliceUnits(units, width, { west: -45, south: -40, east: 30, north: 40 });
  expect(cellsOf(slice)).toEqual([cell(1, 3), cell(2, 4)]);
  expect(slice.length).toBe(20);
  expect(slice.counts[0]).toBe(20);
  expect(sliceUnits(units, width, WORLD).length).toBe(units.length);
});

test('wraps across the antimeridian and stays sorted so years can be merged', () => {
  const slice = sliceUnits(units, width, { west: 150, south: 0, east: 200, north: 80 });
  expect(cellsOf(slice)).toEqual([cell(1, 0), cell(1, 7)]);
  const ids = Array.from(slice.ids);
  expect(ids).toEqual([...ids].sort((a, b) => a - b));
  expect(buildUnitMorph(slice, slice).length).toBe(slice.length);
});
