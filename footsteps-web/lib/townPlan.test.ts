import {
  FAN_MAX_PEOPLE,
  DOORSTEP_SIDE_M,
  LANE_HALF_WIDTH_M,
  TOWN_MAX_DRAWN,
  clearOfLanes,
  doorstepOf,
  inTheWay,
  laneCount,
  nearestLane,
  onLane,
  townPeopleDrawn,
  townPlan,
  townRadius,
  townCoreRadius,
  townRoofSpot,
} from './townPlan';

/** The usual share of a town's roofs packed round the market; each town draws its own near it (`TownPlan.core`). */
const TOWN_CORE_SHARE = 0.45;

describe('townPeopleDrawn', () => {
  it('draws everyone in a small town and a thinned crowd in a big one, never over the cap', () => {
    expect(townPeopleDrawn(0)).toBe(0);
    expect(townPeopleDrawn(-5)).toBe(0);
    expect(townPeopleDrawn(80)).toBe(80);
    expect(townPeopleDrawn(160)).toBe(160);
    expect(townPeopleDrawn(10_000)).toBe(1200);
    expect(townPeopleDrawn(62_500)).toBe(TOWN_MAX_DRAWN);
    expect(townPeopleDrawn(5_000_000)).toBe(TOWN_MAX_DRAWN);
  });
  it('never draws fewer for a bigger town', () => {
    let last = 0;
    for (let p = 1; p < 200_000; p = Math.ceil(p * 1.1)) {
      const n = townPeopleDrawn(p);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
  });
});

describe('townPlan', () => {
  it('has more lanes for a bigger town', () => {
    expect(laneCount(2000)).toBe(4);
    expect(laneCount(20_000)).toBe(6);
    expect(laneCount(200_000)).toBe(8);
    const many = (pop: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((t) => townPlan(10 + t * 3.1, 20 + t * 1.7, pop).lanes.length);
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(many(200_000))).toBeGreaterThan(mean(many(2000)));
    for (const n of [...many(2000), ...many(200_000)]) {
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(9);
    }
  });
  it('lays towns out in different forms, each from its own seed', () => {
    const forms = new Set<string>();
    for (let t = 0; t < 60; t++) forms.add(townPlan(-60 + t * 2.3, -30 + t * 1.1, 10_000).form);
    expect([...forms].sort()).toEqual(['cross', 'fan', 'radial', 'street']);
  });
  it('lays a city of FAN_MAX_PEOPLE or more out all the way round its market, never as a fan', () => {
    const forms = new Set<string>();
    for (let t = 0; t < 60; t++) forms.add(townPlan(-60 + t * 2.3, -30 + t * 1.1, FAN_MAX_PEOPLE).form);
    expect([...forms].sort()).toEqual(['cross', 'radial', 'street']);
    // Rome in 100 CE drew a fan before 2026-12-20.
    expect(townPlan(12.4839, 41.89474, 450_000).form).not.toBe('fan');
    expect(townPlan(12.4839, 41.89474, 450_000).sector).toBeNull();
  });
  it('gives each lane its own reach, inside the town, and runs it past its last roofs', () => {
    let fans = 0;
    for (let t = 0; t < 40; t++) {
      // Under FAN_MAX_PEOPLE, so some of these towns are fans and their sector is checked.
      const plan = townPlan(5 + t * 1.3, 40 + t * 0.2, 15_000);
      expect(plan.reach).toHaveLength(plan.lanes.length);
      expect(plan.lengths).toHaveLength(plan.lanes.length);
      plan.lanes.forEach((_, i) => {
        expect(plan.reach[i]).toBeGreaterThan(plan.market);
        expect(plan.reach[i]).toBeLessThanOrEqual(plan.radius + 1e-9);
        expect(plan.lengths[i]).toBeGreaterThan(plan.reach[i]);
      });
      expect(plan.laneLength).toBe(Math.max(...plan.lengths));
      if (plan.form === 'fan') {
        fans++;
        // A fan town's lanes all leave the market on one side.
        const [start, span] = plan.sector!;
        for (const a of plan.lanes) expect((((a - start) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toBeLessThanOrEqual(span + 1e-9);
      }
    }
    expect(fans).toBeGreaterThan(0);
  });
  it('is the same every time for the same town', () => {
    expect(townPlan(31.2, 30.1, 40_000)).toEqual(townPlan(31.2, 30.1, 40_000));
    expect(townPlan(31.2, 30.1, 40_000).lanes).not.toEqual(townPlan(31.3, 30.1, 40_000).lanes);
  });
  it('keeps its lanes apart, so the roofs between them fit (about 17 degrees at the least)', () => {
    for (let t = 0; t < 200; t++) {
      const plan = townPlan(-120 + t * 1.7, -35 + (t * 7) % 70, [1500, 30_000, 450_000][t % 3]);
      const sorted = [...plan.lanes].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length; i++) {
        const d = ((sorted[(i + 1) % sorted.length] - sorted[i]) + Math.PI * 2) % (Math.PI * 2);
        expect(d).toBeGreaterThan(0.3);
      }
    }
  });
  it('runs its lanes past the last roofs into the fields', () => {
    const plan = townPlan(12.5, 41.9, 10_000);
    expect(plan.radius).toBe(townRadius(10_000));
    expect(plan.laneLength).toBeGreaterThan(plan.radius);
  });
});

describe('lanes', () => {
  const plan = townPlan(12.5, 41.9, 20_000);
  it('finds a point on a lane as on it', () => {
    const [x, y] = onLane(plan, 2, 300);
    const near = nearestLane(plan, x, y);
    expect(near.lane).toBe(2);
    expect(near.along).toBeCloseTo(300, 6);
    expect(near.across).toBeCloseTo(0, 6);
    expect(inTheWay(plan, x, y)).toBe(true);
  });
  it('moves any point out of the square and off the lanes, and leaves a clear point alone', () => {
    for (let k = 0; k < 2000; k++) {
      const a = k * 2.399963;
      const r = plan.radius * Math.sqrt((k + 0.5) / 2000);
      const [x, y] = clearOfLanes(plan, Math.cos(a) * r, Math.sin(a) * r, 3);
      expect(inTheWay(plan, x, y, 2.99)).toBe(false);
    }
    const [x, y] = onLane(plan, 0, 400, 40);
    expect(clearOfLanes(plan, x, y, 3)).toEqual([x, y]);
  });
});

describe('doorstepOf', () => {
  const plan = townPlan(31.2, 30.1, 50_000);
  it('puts each person in the lane by its edge, under no roof, between the market and the lane\'s last roofs', () => {
    for (const town of [plan, ...[0, 1, 2, 3, 4, 5, 6, 7].map((t) => townPlan(-20 + t * 9.7, 8 + t * 4.1, 40_000))])
      for (let i = 0; i < 600; i++) {
        const d = doorstepOf(town, i);
        const near = nearestLane(town, d.x, d.y);
        expect(near.lane).toBe(d.lane);
        expect(near.across).toBeGreaterThanOrEqual(DOORSTEP_SIDE_M[0] - 1e-9);
        expect(near.across).toBeLessThanOrEqual(DOORSTEP_SIDE_M[1] + 1e-9);
        expect(near.across).toBeLessThan(LANE_HALF_WIDTH_M);
        expect(inTheWay(town, d.x, d.y)).toBe(true);
        expect(d.along).toBeGreaterThanOrEqual(town.market);
        expect(d.along).toBeLessThanOrEqual(Math.max(town.market + 1, town.reach[d.lane]));
      }
  });
  it('uses every lane, and person i never depends on how many are drawn', () => {
    const lanes = new Set(Array.from({ length: 200 }, (_, i) => doorstepOf(plan, i).lane));
    expect(lanes.size).toBe(plan.lanes.length);
    expect(doorstepOf(plan, 17)).toEqual(doorstepOf(townPlan(31.2, 30.1, 50_000), 17));
  });
});

describe('townRoofSpot', () => {
  const plan = townPlan(12.483, 41.893, 450_000);
  const roofs = 2400;
  const spots = Array.from({ length: roofs }, (_, i) => townRoofSpot(plan, roofs, i, [0.5, 0.5]));

  it('packs a share of the roofs round the market, about 25 m apart', () => {
    const rc = townCoreRadius(plan, roofs);
    expect(rc).toBeGreaterThan(plan.market * 2 - 1e-9);
    expect(rc).toBeLessThan(plan.radius);
    const inCore = spots.filter(([x, y]) => Math.hypot(x, y) <= rc + 10).length;
    expect(inCore / roofs).toBeGreaterThanOrEqual(plan.core - 0.01);
    expect(Math.abs(plan.core - TOWN_CORE_SHARE)).toBeLessThan(0.16);
  });

  it('lines the lanes with the rest, out to the town edge, a few metres off the lane', () => {
    const rc = townCoreRadius(plan, roofs);
    const out = spots.slice(Math.round(roofs * plan.core));
    for (const [x, y] of out) {
      const { lane, along, across } = nearestLane(plan, x, y);
      expect(along).toBeGreaterThanOrEqual(rc - 20);
      expect(along).toBeLessThanOrEqual(Math.max(rc, plan.reach[lane]) + 20);
      expect(across).toBeGreaterThan(LANE_HALF_WIDTH_M);
      expect(across).toBeLessThan(LANE_HALF_WIDTH_M + 9);
    }
    // Every lane gets its rows.
    const lanes = new Set(out.map(([x, y]) => nearestLane(plan, x, y).lane));
    expect(lanes.size).toBe(plan.lanes.length);
  });

  it('keeps a small town whole: its core never runs past its edge', () => {
    const small = townPlan(30, 10, 1500);
    expect(townCoreRadius(small, 160)).toBeLessThanOrEqual(small.radius);
  });
});
