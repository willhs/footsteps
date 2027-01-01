/** @jest-environment node */
// Every number the settlement model gives a made-up world, compared with what `buildSettlementUnits` gave on 2026-12-27, before it was
// split into steps (task 0046). One hash per output array, so a failure names the array that changed. Never update the snapshot to
// get a refactor through; update it only when the map is meant to change.
import { createHash } from 'node:crypto';
import { seaLevelAt } from '@/lib/climate';
import type { Epochs } from '@/lib/pastWater';
import { WayOfLife } from '@/lib/waysOfLife';
import { sitesAt } from './siteRanking';
import { buildSettlementUnits } from './settlementUnits';
import { ICE, LAKE, SMALL, catalogOf, cellsOf, dwellingsOf, habitatOf, rankerOf } from './settlementUnits.testkit';
import { KIND_OF_WAY, UnitKind, type Units } from './units';

const cells = cellsOf(SMALL);
const farms = cellsOf(SMALL, [WayOfLife.Farmer]);
const ranker = rankerOf(SMALL);
const dwellings = dwellingsOf();
const habitat = habitatOf();
const BOTH = [LAKE, ICE];

const digest = (a: ArrayBufferView) => createHash('sha256').update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).digest('hex').slice(0, 16);
/** Each array as its hash, everything else as it is. */
const pinned = (units: Units) => Object.fromEntries(Object.entries(units).map(([key, v]) => [key, ArrayBuffer.isView(v) ? digest(v) : v]));

const CASES: Record<string, () => Units> = {
  'no ranked sites': () => buildSettlementUnits(cells, catalogOf(), 0, null),
  'no ranked sites, with dwellings': () => buildSettlementUnits(cells, catalogOf(), 0, null, null, dwellings),
  'no ranked sites, exclusions named': () => buildSettlementUnits(cells, catalogOf(), 0, null, null, null, BOTH),
  'ranked sites': () => buildSettlementUnits(cells, catalogOf(), 1900, null, ranker),
  'ranked sites, with dwellings': () => buildSettlementUnits(cells, catalogOf(), 1900, null, ranker, dwellings),
  'far foragers by climate': () => buildSettlementUnits(cells, catalogOf(), -7000, habitat, ranker, dwellings),
  'a past lake': () => buildSettlementUnits(cells, catalogOf(), -6000, habitat, ranker, dwellings, [LAKE]),
  'an ice sheet': () => buildSettlementUnits(cells, catalogOf(), -9000, habitat, ranker, dwellings, [ICE]),
  'a past lake and an ice sheet': () => buildSettlementUnits(cells, catalogOf(), -9000, habitat, ranker, null, BOTH),
  'a modelled year, low sea, ice': () => buildSettlementUnits(cells, catalogOf(), -21000, habitat, ranker, dwellings, [ICE]),
  'a modelled year, no ranked sites': () => buildSettlementUnits(cells, catalogOf(), -21000, habitat, null, dwellings),
  ...Object.fromEntries([['scattered', 5], ['hamlets', 6], ['villages', 7]].flatMap(([name, pattern]) => [
    [`all farms, ${name}`, () => buildSettlementUnits(farms, catalogOf(pattern as number), 1900, null, ranker, dwellings)],
    [`all farms, ${name}, no ranked sites`, () => buildSettlementUnits(farms, catalogOf(pattern as number), 1900, null)],
  ])),
};

test.each(Object.keys(CASES))('%s: every array as it was', (name) => {
  expect(pinned(CASES[name]())).toMatchSnapshot();
});

// The pin is worth what the made-up world covers.
test('the made-up world has every case the model tells apart', () => {
  const kinds = cells.ways.reduce((seen, way) => seen.add(KIND_OF_WAY[way as 0]), new Set<number>());
  expect(kinds.size).toBe(4);
  expect(cells.people.some((p) => p === 0)).toBe(true);
  const at = (year: number, epochs: Epochs) => {
    const here = sitesAt(ranker, { seaLevelM: seaLevelAt(year), exclusions: epochs });
    return Array.from(cells.cellIds, (id, i) => {
      const { dry, cause = 0 } = here.spotsFor(id);
      return { kind: KIND_OF_WAY[cells.ways[i] as 0], dry, cause, wetCentre: here.isWet(id, 0, 0), people: cells.people[i] };
    });
  };
  const count = <T>(list: T[], of: (item: T) => boolean) => list.filter(of).length;
  const today = at(1900, []);
  expect(count(today, (c) => c.kind === UnitKind.Glow && c.wetCentre && c.dry > 0 && c.people > 0)).toBeGreaterThan(3);
  expect(count(today, (c) => c.kind === UnitKind.Glow && c.wetCentre && c.dry === 0 && c.people > 0)).toBeGreaterThan(0);
  expect(count(today, (c) => c.kind === UnitKind.Band && c.dry > 0 && c.dry < 16 && c.people > 1000)).toBeGreaterThan(3); // groups stack
  for (const cause of [1, 2, 3]) expect(count(at(-9000, BOTH), (c) => c.cause === cause && c.people > 0)).toBeGreaterThan(0);
  const { counts } = CASES['ranked sites']();
  for (const n of counts) expect(n).toBeGreaterThan(20);
});
