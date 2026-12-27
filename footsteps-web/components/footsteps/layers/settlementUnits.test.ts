/** @jest-environment node */
// The settlement model step by step (settlementUnits.ts), then the rules that hold for a whole year. What the numbers are is pinned in
// settlementUnits.pin.test.ts; these say what they must mean.
import { seaLevelAt } from '@/lib/climate';
import { NO_SOCIETY } from '@/lib/dwellings';
import { rng } from '@/lib/rng';
import type { SettlementComponent } from '@/lib/settlements';
import { WayOfLife } from '@/lib/waysOfLife';
import { sitesAt } from './siteRanking';
import {
  buildSettlementUnits, countGroups, drawGroups, drawnFor, groupsIn, leaveOut, mixFinder, placeGroups, sharePeople,
  type Mix, type Placing, type YearSites,
} from './settlementUnits';
import { ICE, LAKE, SMALL, catalogOf, cellsOf, dwellingsOf, habitatOf, rankerOf } from './settlementUnits.testkit';
import { KIND_OF_WAY, UnitKind, groupSize, type UnitKindValue, type Units } from './units';

const cells = cellsOf(SMALL);
const ranker = rankerOf(SMALL);
const catalog = catalogOf();
const KINDS = Object.values(UnitKind);
const analog = (fields: Partial<SettlementComponent> = {}): SettlementComponent =>
  ({ society: 'villages', weight: 1, size: 30, moves: null, pattern: 7, mode: 'mobile', ...fields });
const mixOf = (...components: SettlementComponent[]): Mix => ({ components, weight: components.reduce((sum, c) => sum + c.weight, 0), size: 30 });
const sum = (values: ArrayLike<number>) => Array.from(values).reduce((a, b) => a + b, 0);

describe('step 1: how many groups', () => {
  it('holds people / size groups, at least one from a group\'s people up, and never more than the kind\'s ids', () => {
    expect([30, 44, 46, 90].map((people) => groupsIn(1, UnitKind.Band, people, 30))).toEqual([1, 1, 2, 3]);
    expect(KINDS.map((kind) => groupsIn(1, kind, 1e6, 30))).toEqual([20, 4, 1, 4]); // band, village, glow, camp
  });

  it('gives a thin cell a whole group or none, more often the more people it has; a town always glows', () => {
    const held = (people: number) => Array.from({ length: 4000 }, (_, id) => groupsIn(id, UnitKind.Camp, people, 30));
    expect(new Set(held(10))).toEqual(new Set([0, 1]));
    expect(sum(held(10)) / 4000).toBeCloseTo(1 / 3, 1);
    expect(sum(held(20)) / 4000).toBeCloseTo(2 / 3, 1);
    expect(groupsIn(1, UnitKind.Glow, 0.1, 30)).toBe(1);
  });

  it('counts by the cell\'s own mix, and gives empty cells nothing', () => {
    const size = (i: number) => (i % 2 ? 20 : 80);
    const { kinds, counts, mixes } = countGroups(cells, (i) => ({ ...mixOf(), size: size(i) }));
    for (let i = 0; i < cells.length; i++) {
      const kind = KIND_OF_WAY[cells.ways[i] as 0];
      expect(kinds[i]).toBe(kind);
      expect(counts[i]).toBe(cells.people[i] ? groupsIn(cells.cellIds[i], kind, cells.people[i], size(i)) : 0);
      expect(mixes[i] === undefined).toBe(cells.people[i] === 0);
    }
  });

  it('a mix\'s typical group is the weighted mean of its analogs, or the kind\'s own where nothing is recorded', () => {
    const find = mixFinder(cells, catalog, 0, null);
    const mixes = Array.from(cells.ways, (way, i) => ({ way, ...find(i) }));
    const several = mixes.find((m) => m.components.length === 5)!;
    expect(several.size).toBeCloseTo(0.2 * 25 + 0.3 * 45 + 0.2 * 120 + 0.1 * 200 + 0.2 * 18, 6);
    const unknown = mixes.filter((m) => !m.components.length);
    expect(unknown.length).toBeGreaterThan(0);
    for (const m of unknown) expect(m.size).toBe(groupSize(KIND_OF_WAY[m.way as 0]));
  });

  it('looks far foragers up by the climate of their own 0.5° cell, everyone else by their 5° box', () => {
    const pair = cellsOf({ across: 720, row0: 200, col0: 400, rows: 10, cols: 10 }, [WayOfLife.Forager]); // one 5° box
    const differing = (km: number) => {
      const boxes = catalogOf();
      for (const profiles of Object.values(boxes.regions)) profiles[WayOfLife.Forager].km = km;
      const find = mixFinder(pair, boxes, -7000, habitatOf());
      return new Set(Array.from(pair.ways, (_, i) => find(i).size)).size;
    };
    expect(differing(300)).toBe(1);
    expect(differing(2500)).toBeGreaterThan(1);
  });
});

describe('step 2: which cells are left out', () => {
  const FIVE = { ...cells, length: 5, cellIds: Uint32Array.of(0, 1, 2, 3, 4), people: Float32Array.of(100, 200, 400, 800, 0) };
  /** Cells 0-4: ice, water, both, nothing in the way, and an empty one under both. */
  const CAUSES = [2, 1, 3, 0, 3];
  const here = (excluded: (id: number) => boolean): YearSites => ({
    excluded, isWet: () => false,
    spotsFor: (id) => ({ x: new Float64Array(1), y: new Float64Array(1), dry: CAUSES[id] ? 0 : 1, unresolved: CAUSES[id] > 0, cause: CAUSES[id] }),
  });

  it('empties the cells ice or water covers, and tallies them once in all and once for each cause', () => {
    const counts = Uint8Array.of(1, 2, 3, 4, 0);
    expect(leaveOut(FIVE, counts, here(() => true))).toEqual({
      groups: 6, people: 700, ice: { groups: 4, people: 500 }, water: { groups: 5, people: 600 },
    });
    expect(Array.from(counts)).toEqual([0, 0, 0, 4, 0]);
  });

  it('leaves alone every cell no exclusion in force can reach', () => {
    const counts = Uint8Array.of(1, 2, 3, 4, 0);
    expect(leaveOut(FIVE, counts, here((id) => id === 1)).groups).toBe(2);
    expect(Array.from(counts)).toEqual([1, 0, 3, 4, 0]);
  });
});

describe('step 3: each group\'s analog, size and way of moving', () => {
  it('draws analogs by weight, and copies the group\'s layout and society from its analog', () => {
    const mix = mixOf(analog({ society: 'homesteads', pattern: 5, weight: 3 }), analog({ society: 'nomads', pattern: 6, weight: 1 }));
    let scattered = 0;
    for (let id = 0; id < 500; id++) {
      const { layouts, societies } = drawGroups(id, 4, mix, dwellingsOf(), drawnFor(4));
      expect(layouts).toHaveLength(4);
      layouts.forEach((layout, c) => {
        if (layout === 'dispersed') scattered++;
        expect(societies[c]).toBe(layout === 'dispersed' ? 2 : NO_SOCIETY); // 'nomads' are not in the dwelling table
      });
    }
    expect(scattered / 2000).toBeCloseTo(0.75, 1);
    expect(drawGroups(1, 1, mix, null, drawnFor(1)).societies[0]).toBe(NO_SOCIETY);
  });

  it('sizes have a long tail: never under the analog\'s own size, mostly near it, at most eight times it', () => {
    const sizes = Array.from({ length: 5000 }, (_, id) => drawGroups(id, 1, mixOf(analog()), null, drawnFor(1)).sizes[0] / 30).sort((a, b) => a - b);
    expect(sizes[0]).toBeGreaterThanOrEqual(1);
    expect(sizes[2500]).toBeCloseTo(2 ** 0.8, 1); // the median of the tail
    expect(sizes[4999]).toBe(8);
  });

  it.each<[string, Partial<SettlementComponent>, number]>([
    ['settled', { mode: 'settled', moves: 12 }, 0],
    ['gathering for a season', { mode: 'aggregation', moves: 12 }, 0.1],
    ['six moves a year', { moves: 6 }, 0.5],
    ['many moves a year', { moves: 40 }, 1],
    ['never moves', { moves: 0 }, 0],
    ['moves not recorded', { moves: null }, 0.5],
  ])('how much a group moves: %s', (_name, fields, mobility) => {
    expect(drawGroups(9, 1, mixOf(analog(fields)), null, drawnFor(1)).mobility[0]).toBe(mobility);
  });

  it('with nothing recorded a group is settled, of no known society', () => {
    const { layouts, societies, mobility } = drawGroups(9, 2, mixOf(), dwellingsOf(), drawnFor(2));
    expect([layouts, Array.from(societies), Array.from(mobility)]).toEqual([['nucleated', 'nucleated'], [NO_SOCIETY, NO_SOCIETY], [0, 0]]);
  });

  it('takes two numbers a group from the cell\'s analog stream: which analog, then how large', () => {
    const { sizes, layouts } = drawGroups(8, 3, mixOf(analog({ pattern: 5 }), analog({ pattern: 6 })), null, drawnFor(3));
    const next = rng(8 * 2654435761);
    for (let c = 0; c < 3; c++) {
      expect(layouts[c]).toBe(next() * 2 <= 1 ? 'dispersed' : 'hamlet');
      expect(sizes[c]).toBe(30 * Math.min(8, (1 - next()) ** -0.8));
    }
  });

  it('draws group by group, so more groups leave the earlier ones as they were, also in reused arrays', () => {
    const mix = mixOf(analog({ size: 20 }), analog({ size: 90, pattern: 6 }));
    const used = drawGroups(3, 20, mix, null, drawnFor(20));
    const few = drawGroups(8, 3, mix, null, used);
    expect(few.layouts).toHaveLength(3);
    const many = drawGroups(8, 7, mix, null, drawnFor(7));
    expect(Array.from(few.sizes.slice(0, 3))).toEqual(Array.from(many.sizes.slice(0, 3)));
    expect(few.layouts).toEqual(many.layouts.slice(0, 3));
  });
});

describe('step 4: the cell\'s people over its groups', () => {
  it('shares by size, writes only its own groups, and adds up to the cell\'s count', () => {
    const people = new Float32Array(5).fill(-1);
    sharePeople(100, Float64Array.of(1, 3, 6, 99), 3, people, 1); // the fourth size is an earlier cell's
    expect(Array.from(people)).toEqual([-1, 10, 30, 60, -1]);
    const uneven = new Float32Array(20);
    sharePeople(98_765, Float64Array.from({ length: 20 }, (_, c) => 1 + c / 7), 20, uneven, 0);
    expect(sum(uneven)).toBeCloseTo(98_765, 2);
  });
});

describe('step 5: where each group goes', () => {
  const at = (kind: UnitKindValue, layouts: Placing['layouts']): Placing => ({ cellId: 77, kind, lon: 10, lat: 20, cellDeg: 2, layouts });
  /** Three spots, the first two dry. */
  const here = (isWet: YearSites['isWet'] = () => false, dry = 2): YearSites => ({
    excluded: () => false, isWet, spotsFor: () => ({ x: Float64Array.of(0.1, 0.2, 0.3), y: Float64Array.of(-0.1, -0.2, -0.3), dry }),
  });
  const place = (cell: Placing, sites: YearSites | null) => {
    const out = new Float32Array(cell.layouts.length * 2 + 2);
    placeGroups(cell, sites, out, 1);
    expect([out[0], out[1]]).toEqual([0, 0]); // another cell's
    return Array.from(out.slice(2), (v) => Math.round(v * 1e4) / 1e4);
  };

  it('bands take the ranked spots in order and stack on the dry ones, or on the least wet one when none is dry', () => {
    const three = at(UnitKind.Band, ['nucleated', 'hamlet', 'dispersed']); // a band's analog may name a farm layout: it is not used
    expect(place(three, here())).toEqual([10.2, 19.8, 10.4, 19.6, 10.2, 19.8]);
    expect(place(three, here(() => true, 0))).toEqual([10.2, 19.8, 10.2, 19.8, 10.2, 19.8]);
  });

  it('farmers follow their layout: a hamlet\'s second house stands by its first, a village on the next spot', () => {
    const [x0, , hamlet] = place(at(UnitKind.Village, ['hamlet', 'hamlet']), here());
    expect(Math.abs(hamlet - x0)).toBeLessThan(0.05 * 2 + 1e-4);
    expect(place(at(UnitKind.Village, ['nucleated', 'nucleated']), here()).slice(2)).toEqual([10.4, 19.6]);
  });

  it('a town keeps to its cell\'s centre, unless that is under water', () => {
    const town = at(UnitKind.Glow, ['nucleated']);
    expect(place(town, null)).toEqual([10, 20]);
    expect(place(town, here())).toEqual([10, 20]);
    expect(place(town, here((_, x, y) => x === 0 && y === 0))).toEqual([10.2, 19.8]);
  });

  it('without ranked sites, groups gather by turns in two clusters inside the cell, and more of them move none', () => {
    const near = (a: number[], b: number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    let apart = 0;
    for (let cellId = 0; cellId < 200; cellId++) {
      const all = place({ ...at(UnitKind.Band, Array(6).fill('nucleated')), cellId }, null);
      const p = Array.from({ length: 6 }, (_, c) => all.slice(c * 2, c * 2 + 2));
      for (const [x, y] of p) expect(Math.max(Math.abs(x - 10), Math.abs(y - 20))).toBeLessThan(1);
      for (const c of [2, 3, 4, 5]) expect(near(p[c], p[c % 2])).toBeLessThanOrEqual(0.3 * 0.9 * 2 + 1e-3);
      apart += near(p[0], p[1]);
      expect(place({ ...at(UnitKind.Band, Array(3).fill('nucleated')), cellId }, null)).toEqual(all.slice(0, 6));
    }
    expect(apart / 200).toBeGreaterThan(0.4); // degrees, in cells of 2: two groups of one cluster are about 0.25 apart
  });

  it('takes the cell\'s two clusters from its place stream first (x, y, x, y), then x and y group by group', () => {
    const next = rng(77 * 2246822519 + 7);
    const clusters = [next(), next(), next(), next()].map((v) => (v - 0.5) * 0.65);
    const expected = [0, 1, 2, 3, 4, 5].map((v) => (v % 2 ? 20 : 10) + (clusters[v % 4] + (next() - 0.5) * 0.3) * 2 * 0.9);
    place(at(UnitKind.Camp, ['nucleated', 'nucleated', 'nucleated']), null).forEach((v, k) => expect(v).toBeCloseTo(expected[k], 3));
  });
});

describe('a whole year', () => {
  const EPOCHS = [LAKE, ICE];
  const YEARS: [string, number, () => Units, number[]][] = [
    ['today\'s sea', 1900, () => buildSettlementUnits(cells, catalog, 1900, null, ranker), []],
    ['a lower sea, a lake and ice', -9000, () => buildSettlementUnits(cells, catalog, -9000, habitatOf(), ranker, null, EPOCHS), EPOCHS],
    ['all farms, hamlets', 1900, () => buildSettlementUnits(cellsOf(SMALL, [WayOfLife.Farmer]), catalogOf(6), 1900, null, ranker), []],
  ];
  const cellAt = new Map(Array.from(cells.cellIds, (id, i) => [id, i]));
  const cellOf = (units: Units, u: number) => cellAt.get(units.ids[u] >>> 5)!;

  it.each(YEARS)('%s: a cell with groups holds its people or one whole group, and ids are unique and in order', (_name, _year, build) => {
    const units = build();
    const held = new Map<number, number[]>();
    for (let u = 0; u < units.length; u++) held.set(cellOf(units, u), [...(held.get(cellOf(units, u)) ?? []), units.people[u]]);
    let thin = 0;
    for (const [i, groups] of held) {
      const total = sum(groups);
      if (total > cells.people[i] * (1 + 1e-6)) {
        expect(groups).toHaveLength(1); // a thin cell's whole group
        thin++;
      } else expect(total / cells.people[i]).toBeCloseTo(1, 5);
    }
    expect(thin).toBeGreaterThan(5);
    expect(new Set(units.ids).size).toBe(units.length);
    expect(units.ids).toEqual(units.ids.slice().sort());
    expect(sum(units.counts)).toBe(units.length);
    // Each kind has its own ids in a cell, so a cell that changes its way of life never passes one kind's id to another.
    const slots = [[0, 19], [20, 23], [24, 24], [25, 28]]; // band, village, glow, camp
    units.ids.forEach((id, u) => {
      const [from, to] = slots[units.kind[u]];
      expect((id & 31) >= from && (id & 31) <= to).toBe(true);
    });
  });

  it.each(YEARS)('%s: no group is in the sea, a lake or the ice when its cell has a dry spot', (_name, year, build, epochs) => {
    const units = build();
    const here = sitesAt(ranker, { seaLevelM: seaLevelAt(year), exclusions: epochs });
    let shore = 0;
    for (let u = 0; u < units.length; u++) {
      const i = cellOf(units, u);
      const { dry } = here.spotsFor(cells.cellIds[i]);
      if (!dry) continue;
      if (dry < 16) shore++;
      const x = (units.positions[u * 2] - cells.positions[i * 2]) / cells.cellDeg;
      const y = (units.positions[u * 2 + 1] - cells.positions[i * 2 + 1]) / cells.cellDeg;
      expect(here.isWet(cells.cellIds[i], x, y)).toBe(false);
    }
    expect(shore).toBeGreaterThan(50);
  });

  it('counts what it leaves out only when an exclusion is named', () => {
    expect(YEARS[0][2]().unresolved).toBeUndefined();
    const { unresolved } = YEARS[1][2]();
    expect(unresolved!.groups).toBeGreaterThan(0);
    expect(unresolved!.ice!.groups + unresolved!.water!.groups).toBeGreaterThan(unresolved!.groups); // some cells are under both
    expect(buildSettlementUnits(cells, catalog, 0, null, null, null, EPOCHS).unresolved)
      .toEqual({ groups: 0, people: 0, ice: { groups: 0, people: 0 }, water: { groups: 0, people: 0 } });
  });
});
