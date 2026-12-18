import {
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
  TOWN_CORE_SHARE,
  townCoreRadius,
  townRoofSpot,
} from './townPlan';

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
    expect(townPlan(12.5, 41.9, 200_000).lanes).toHaveLength(8);
  });
  it('is the same every time for the same town', () => {
    expect(townPlan(31.2, 30.1, 40_000)).toEqual(townPlan(31.2, 30.1, 40_000));
    expect(townPlan(31.2, 30.1, 40_000).lanes).not.toEqual(townPlan(31.3, 30.1, 40_000).lanes);
  });
  it('spreads its lanes round the market, none closer than two thirds of an even gap', () => {
    for (const [lon, lat] of [[12.5, 41.9], [-99.1, 19.4], [116.4, 39.9], [3.1, 50.6]]) {
      const plan = townPlan(lon, lat, 30_000);
      const sorted = [...plan.lanes].sort((a, b) => a - b);
      const gap = (Math.PI * 2) / sorted.length;
      for (let i = 0; i < sorted.length; i++) {
        const d = ((sorted[(i + 1) % sorted.length] - sorted[i]) + Math.PI * 2) % (Math.PI * 2);
        expect(d).toBeGreaterThan(gap * 0.66);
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
  it('puts each person just beside a lane, between the market and the town edge', () => {
    for (let i = 0; i < 3000; i++) {
      const d = doorstepOf(plan, i);
      const near = nearestLane(plan, d.x, d.y);
      expect(near.across).toBeGreaterThan(LANE_HALF_WIDTH_M);
      expect(near.across).toBeLessThan(LANE_HALF_WIDTH_M + 3.5);
      expect(d.along).toBeGreaterThanOrEqual(plan.market);
      expect(d.along).toBeLessThanOrEqual(plan.radius);
    }
  });
  it('uses every lane, and person i never depends on how many are drawn', () => {
    const lanes = new Set(Array.from({ length: 50 }, (_, i) => doorstepOf(plan, i).lane));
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
    expect(inCore / roofs).toBeGreaterThanOrEqual(TOWN_CORE_SHARE - 0.01);
  });

  it('lines the lanes with the rest, out to the town edge, a few metres off the lane', () => {
    const rc = townCoreRadius(plan, roofs);
    const out = spots.slice(Math.round(roofs * TOWN_CORE_SHARE));
    for (const [x, y] of out) {
      const { along, across } = nearestLane(plan, x, y);
      expect(along).toBeGreaterThanOrEqual(rc - 20);
      expect(along).toBeLessThanOrEqual(plan.radius + 20);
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
