// The land of a few fixed scenes, patch for patch: a count of each kind and a fingerprint of every corner, line and colour, in order.
// A change to the fields code that should not change the picture must leave these as they are; one that should, updates them.
import { createHash } from 'node:crypto';
import { landPatches, type LandContext, type LandGroup, type LandTown } from './fields';
import { UnitKind } from './units';

const group = (kind: number, lon: number, lat: number, people = 300): LandGroup => ({
  lon, lat, kind, people, crop: 0.2, grazing: 0.4, cellShare: 0.7,
});
const town = (lon: number, lat: number, people: number): LandTown => ({ lon, lat, people, crop: 0.3, cellShare: 1 });

const WHEAT: LandContext = { crops: () => ['wheat', 'barley', 'ne_pulses'], herds: () => true };

const SCENES: Record<string, [LandGroup[], LandTown[], LandContext]> = {
  // Neighbours near enough to split the land and be joined by tracks, with a town beside them.
  villages: [
    [group(UnitKind.Village, 31.2, 30), group(UnitKind.Village, 31.215, 30.004, 900), group(UnitKind.Village, 31.2, 30.02, 60)],
    [town(31.24, 30.01, 8000)],
    WHEAT,
  ],
  swidden: [[group(UnitKind.Village, -60, -3), group(UnitKind.Village, -60.012, -3)], [], { crops: () => ['cassava', 'maize'] }],
  'no herds, no known crops': [[group(UnitKind.Village, 10, 45)], [], { crops: () => [], herds: () => false }],
  'camps and bands': [[group(UnitKind.Camp, 105, 47, 80), group(UnitKind.Band, 105.01, 47, 30), group(UnitKind.Camp, 105.02, 47, 200)], [], WHEAT],
  towns: [[], [town(12.5, 41.9, 1500), town(116.4, 39.9, 60000)], WHEAT],
};

const fingerprint = ([groups, towns, ctx]: (typeof SCENES)[string]) => {
  const patches = landPatches(groups, towns, ctx);
  const counts: Record<string, number> = {};
  for (const p of patches) counts[p.kind] = (counts[p.kind] ?? 0) + 1;
  // 1e-7 degrees is about a centimetre.
  const text = JSON.stringify(patches, (_, v) => (typeof v === 'number' ? Math.round(v * 1e7) / 1e7 : v));
  return { counts, hash: createHash('sha256').update(text).digest('hex').slice(0, 16) };
};

test('fixed scenes draw the same land', () => {
  expect(Object.fromEntries(Object.entries(SCENES).map(([name, scene]) => [name, fingerprint(scene)]))).toEqual({
    villages: { counts: { fallow: 573, field: 2006, garden: 349, market: 1, pasture: 312, path: 67 }, hash: '07aa929d28509448' },
    swidden: { counts: { fallow: 540, field: 1060, garden: 120, path: 6 }, hash: '999f6de24759eb73' },
    'no herds, no known crops': { counts: { fallow: 179, field: 503, garden: 60 }, hash: 'a05ddf7bcc13992c' },
    'camps and bands': { counts: { clearing: 10, corral: 28, grazed: 48 }, hash: '16a1ce6ac35e51e1' },
    towns: { counts: { fallow: 596, field: 2115, garden: 633, market: 2, pasture: 290, path: 63 }, hash: 'd4ff5202197537a7' },
  });
});
