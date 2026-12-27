import { CANDIDATES, createSiteRanker } from './siteRanking';
import { SPOT_RULES, SURE_DRY, WET_EDGE, coastPull, flatness, freshWaterPull, ruleOf, spotChooser, suitability, type SpotFacts } from './siteRules';

const facts = (f: Partial<SpotFacts> = {}): SpotFacts => ({
  wet: 0, wetToday: false, modelled: false, slopeDeg: 0, noise: 1, waterM: () => 0, coastM: () => Infinity, ...f,
});
const [dryLand, shore, water, covered] = SPOT_RULES;

test('flat, watered and coastal ground is better, and the noise scales it', () => {
  expect([flatness(0), flatness(3)]).toEqual([1, 0.5]);
  expect([freshWaterPull(0), freshWaterPull(3000)]).toEqual([1, 0.5]);
  expect([coastPull(0), coastPull(5000), coastPull(Infinity)]).toEqual([1.6, 1.3, 1]);
  expect(suitability(facts({ slopeDeg: 3, noise: 1.2, coastM: () => 0 }))).toBeCloseTo(0.5 * 1.6 * 1.2);
});

test('dry land: under the sure-dry share, the most suitable first, even where a modelled lake grazes it', () => {
  expect(dryLand.claims(facts({ wet: SURE_DRY - 0.001, modelled: true }))).toBe(true);
  expect(dryLand.claims(facts({ wet: SURE_DRY }))).toBe(false);
  expect(dryLand.key(facts())).toBeLessThan(dryLand.key(facts({ slopeDeg: 5 })));
  expect(dryLand.usable).toBe(true);
});

test('doubtful shore: mostly dry and no modelled layer on it, driest first', () => {
  expect(shore.claims(facts({ wet: WET_EDGE - 0.01 }))).toBe(true);
  expect(shore.claims(facts({ wet: WET_EDGE }))).toBe(false);
  expect(shore.claims(facts({ wet: 0.2, modelled: true }))).toBe(false);
  expect(shore.key(facts({ wet: 0.1 }))).toBeLessThan(shore.key(facts({ wet: 0.4 })));
  expect(shore.usable).toBe(true);
});

test('sea or lake: never usable, driest first', () => {
  expect(water.claims(facts({ wet: 1 }))).toBe(true);
  expect(water.claims(facts({ wet: 1, modelled: true }))).toBe(false);
  expect(water.key(facts({ wet: 0.6 }))).toBeLessThan(water.key(facts({ wet: 1 })));
  expect(water.usable).toBe(false);
});

test('modelled lake or ice: takes what is left, never usable; shares a last bit apart tie', () => {
  expect(covered.claims(facts({ wet: 0.2, modelled: true }))).toBe(true);
  expect(covered.key(facts({ wet: 0.2 }))).toBeLessThan(covered.key(facts({ wet: 1 })));
  expect(covered.key(facts({ wet: 0.9999999999999999 }))).toBe(covered.key(facts({ wet: 1 })));
  expect(covered.usable).toBe(false);
});

test('a spot belongs to the first rule in the list that claims it', () => {
  for (const wet of [0, SURE_DRY, 0.3, WET_EDGE, 1]) {
    for (const modelled of [false, true]) {
      const spot = facts({ wet, modelled });
      expect(ruleOf(spot)).toBe(SPOT_RULES.findIndex((rule) => rule.claims(spot)));
    }
  }
});

test('every key of a rule lies below every key of the next, so the sort needs only the key', () => {
  const lowest = SPOT_RULES.map(() => Infinity);
  const highest = SPOT_RULES.map(() => -Infinity);
  for (const wet of [0, SURE_DRY - 1e-9, SURE_DRY, 0.3, WET_EDGE - 1e-9, WET_EDGE, 0.9, 1, 1 + 1e-9]) {
    for (const modelled of [false, true]) {
      for (const slopeDeg of [0, 45]) {
        for (const metres of [0, 2_000_000]) {
          const spot = facts({ wet, modelled, slopeDeg, noise: 0.65, waterM: () => metres, coastM: () => metres });
          const r = ruleOf(spot);
          lowest[r] = Math.min(lowest[r], SPOT_RULES[r].key(spot));
          highest[r] = Math.max(highest[r], SPOT_RULES[r].key(spot));
        }
      }
    }
  }
  SPOT_RULES.slice(1).forEach((_, i) => expect(highest[i]).toBeLessThan(lowest[i + 1]));
});

/** The choice for a cell of these spots: the order, and what may be used. */
function choose(spots: Partial<SpotFacts>[]) {
  const order = new Uint8Array(spots.length + 2); // written at an offset, as the ranker's cache does
  const { usable, blamed } = spotChooser(spots.length)((k) => facts(spots[k]), order, 2);
  return { order: Array.from(order.subarray(2)), usable, blamed };
}

test('spots rank by rule, then key, ties in their own order; only the best usable rule is used', () => {
  expect(choose([{ wet: 1 }, { wet: 0.3 }, { slopeDeg: 9 }, {}, { wet: 0.2, modelled: true }, { wet: 1 }])).toEqual({
    order: [3, 2, 1, 0, 5, 4], usable: 2, blamed: false, // the shore spot 1 is not used while there is dry land
  });
  expect(choose([{ wet: 1 }, { wet: 0.3 }, { wet: 0.1 }])).toEqual({ order: [2, 1, 0], usable: 2, blamed: false });
  expect(choose([{ wet: 1, wetToday: true }, { wet: 0.7, wetToday: true }])).toEqual({ order: [1, 0], usable: 0, blamed: false });
});

test('a cell with nothing usable is blamed on the modelled layer when it covers every spot, or took ground above today\'s water', () => {
  const sea = { wet: 1, wetToday: true };
  expect(choose([sea, { wet: 0.6, modelled: true }]).blamed).toBe(true);
  expect(choose([sea, { wet: 1, modelled: true, wetToday: true }]).blamed).toBe(false);
  // Looks wrong, kept (it changes what is counted as under ice): covered all over, it is blamed even when it is all sea anyway.
  expect(choose([{ ...sea, modelled: true }, { ...sea, modelled: true }]).blamed).toBe(true);
});

test('why: the rule, key and facts behind one spot', () => {
  // flat land with no sea; the east pixel column of cell 14 (row 1, column 6) is a lake
  const packed = new Uint8Array(16 * 8);
  for (const y of [2, 3]) packed[y * 16 + 13] = 8;
  const ranker = createSiteRanker(
    { terrain: { width: 16, height: 8, depth: new Uint8Array(16 * 8), packed }, water: { width: 8, height: 4, code: new Uint8Array(32) } },
    8,
  );
  const { dry } = ranker.spotsFor(14, 0);
  const all = Array.from({ length: CANDIDATES }, (_, k) => ranker.why(14, k, 0));
  expect(all.map((r) => r.rank).sort((a, b) => a - b)).toEqual(Array.from({ length: CANDIDATES }, (_, i) => i));
  expect(all.filter((r) => r.used)).toHaveLength(dry);
  const best = all.find((r) => r.rank === 0)!;
  expect(best).toMatchObject({ rule: 'dry land', used: true, wet: 0, waterM: 0, coastM: Infinity, cause: 0 });
  expect(best.key).toBe(-suitability(facts({ noise: best.noise, slopeDeg: best.slopeDeg })));
  expect(all.find((r) => r.rank === CANDIDATES - 1)).toMatchObject({ rule: 'sea or lake', used: false });
});

/** A ranker of a flat 8 x 4 cell world with no sea; the east pixel column of cell 14 (row 1, column 6) is a lake. */
function smallWorld(cellsAcross = 8) {
  const [width, height] = [cellsAcross * 2, cellsAcross];
  const packed = new Uint8Array(width * height);
  for (const y of [2, 3]) packed[y * width + 13] = 8;
  return createSiteRanker(
    { terrain: { width, height, depth: new Uint8Array(width * height), packed }, water: { width: cellsAcross, height: cellsAcross / 2, code: new Uint8Array((cellsAcross * cellsAcross) / 2) } },
    cellsAcross,
  );
}

test('a lake is wet when asked straight after ranking a cell with no water near it', () => {
  const ranker = smallWorld();
  ranker.spotsFor(2, 0);
  expect(ranker.isWet(14, 0.4, 0, 0)).toBe(true);
});

test('a cached cell keeps its order after the cache grows', () => {
  const ranker = smallWorld(64);
  const cells = 1500; // more than the cache first holds (1024)
  const first = Array.from(ranker.spotsFor(0, 0).x);
  for (let cell = 1; cell < cells; cell++) ranker.spotsFor(cell, 0);
  expect(ranker.size).toBe(cells);
  expect(Array.from(ranker.spotsFor(0, 0).x)).toEqual(first);
});
