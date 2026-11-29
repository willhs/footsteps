/** @jest-environment node */
// The groups built for a view alone must be the very groups the whole map gives those cells, or they would jump when the
// whole map arrives. Real settlement catalog, made-up cells.
import fs from 'node:fs';
import path from 'node:path';
import { yearUnits, type GridData } from './gridData';
import { sliceUnits, type Region } from './unitRegion';
import type { SettlementCatalog } from '@/lib/settlements';
import { WayOfLife } from '@/lib/waysOfLife';

const catalog: SettlementCatalog = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../public/settlements.json'), 'utf8'));
const WIDTH = 4320;
const CELL = 360 / WIDTH;
const WAYS = [WayOfLife.Forager, WayOfLife.Farmer, WayOfLife.Herder, WayOfLife.Urban];

/** Every `step`th cell of a box, with a mix of ways of life and head counts. */
function world(west: number, east: number, south: number, north: number, step = 3): GridData {
  const ids: number[] = [];
  for (let row = Math.floor((90 - north) / CELL); row < (90 - south) / CELL; row += step)
    for (let col = Math.floor((west + 180) / CELL); col < (east + 180) / CELL; col += step) ids.push(row * WIDTH + col);
  return {
    length: ids.length,
    cellIds: Uint32Array.from(ids),
    positions: Float32Array.from(ids.flatMap((id) => [-180 + ((id % WIDTH) + 0.5) * CELL, 90 - (Math.floor(id / WIDTH) + 0.5) * CELL])),
    people: Float32Array.from(ids, (id) => 40 + (id % 900)),
    ways: Uint8Array.from(ids, (id) => WAYS[id % WAYS.length]),
    cellDeg: CELL,
    total: 0,
  };
}

const data = world(-2, 28, 28, 57); // Europe and North Africa round Rome, several 5° boxes each way

test.each<[string, Region]>([
  ['cut through the middle of profile boxes', { west: 11.3, south: 40.7, east: 13.9, north: 42.6 }],
  ['on box edges', { west: 10, south: 40, east: 15, north: 45 }],
])('a view %s has the same groups as the whole map', (_, region) => {
  const inputs = { year: -1000, data, settlement: { catalog, habitat: null } };
  const whole = sliceUnits(yearUnits(inputs).units, WIDTH, region);
  const view = yearUnits(inputs, region);
  const cut = sliceUnits(view.units, WIDTH, region);
  expect(whole.length).toBeGreaterThan(50);
  expect(cut).toEqual(whole);
  // Only the view's cells were built.
  expect(view.units.length).toBe(whole.length);
  expect(view.cities).toEqual(yearUnits(inputs).cities);
});

test('a view across the antimeridian keeps both sides, in id order', () => {
  const both = world(-180, -170, -20, -10);
  const east = world(170, 180, -20, -10);
  const ids = [...both.cellIds, ...east.cellIds].sort((a, b) => a - b);
  const merged: GridData = {
    ...both,
    length: ids.length,
    cellIds: Uint32Array.from(ids),
    positions: Float32Array.from(ids.flatMap((id) => [-180 + ((id % WIDTH) + 0.5) * CELL, 90 - (Math.floor(id / WIDTH) + 0.5) * CELL])),
    people: Float32Array.from(ids, (id) => 40 + (id % 900)),
    ways: Uint8Array.from(ids, (id) => WAYS[id % WAYS.length]),
  };
  const region = { west: 177, south: -17, east: 183, north: -13 };
  const inputs = { year: -1000, data: merged, settlement: { catalog, habitat: null } };
  const whole = sliceUnits(yearUnits(inputs).units, WIDTH, region);
  expect(whole.length).toBeGreaterThan(0);
  expect(sliceUnits(yearUnits(inputs, region).units, WIDTH, region)).toEqual(whole);
});
