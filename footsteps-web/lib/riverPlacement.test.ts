// Nothing the close-up stands on the ground is in a drawn river: each generator, run over a river, with the banks and without
// (`?rivers=0`), and the river itself still drawn. The layer classes need WebGL and are not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
jest.mock('../components/footsteps/layers/GridYearLayer', () => ({ __esModule: true, default: class {} }));
jest.mock('../components/footsteps/layers/cityLayers', () => ({ __esModule: true, cityLayers: () => [] }));
jest.mock('../components/footsteps/hooks/gridLoader', () => ({ __esModule: true }));
import { siteClose } from './campSiting';
import { hearthsForView } from './hearths';
import { NO_RIVERS, riverBanks } from './riverBanks';
import { decodeRivers, riversForTile, RIVER_WIDTH_M } from './rivers';
import { treesForTile } from './trees';
import { MARKET_REACH_M, townPlan } from './townPlan';
import { worldFrom } from './worldAt';
import type { Ground } from './close3d';
import { groupsInView } from '@/components/footsteps/layers/groupsInView';
import { drapeLand } from '@/components/footsteps/layers/fieldsDrape';
import type { LandPatch } from '@/components/footsteps/layers/fieldShapes';
import { peopleForGroups } from '@/components/footsteps/layers/peopleGen';
import { sheltersForGroups, sheltersForTown } from '@/components/footsteps/layers/shelters';
import { UnitKind } from '@/components/footsteps/layers/units';

// A 200 m river (scalerank 4) running due north along 10.01°E.
const rivers = decodeRivers({ version: 1, scale: 10_000, rivers: [[4, 100_100, 449_000, 0, 1_000, 0, 1_000]] });
const banks = riverBanks(rivers);
const HALF = RIVER_WIDTH_M[4] / 2;
const LAT = 45.01;
const mPerDegLon = 111_320 * Math.cos((LAT * Math.PI) / 180);
const fromLine = (lon: number) => Math.abs(lon - 10.01) * mPerDegLon;
/** How many points are in the drawn water (a metre's slack for the two metre scales). */
const wading = (points: readonly (readonly number[])[]) => points.filter(([lon]) => fromLine(lon) < HALF - 1).length;
const ground: Ground = { colourAt: () => [80, 100, 60], biomeAt: () => 4, tempAt: () => 18, precipAt: () => 800 };
// Every kind of group standing on the river's line.
const group = (kind: number, people: number) => ({ lon: 10.01, lat: LAT, kind, people, society: 65535 });
const groups = [group(UnitKind.Band, 30), group(UnitKind.Camp, 60), group(UnitKind.Village, 160)];

test.each(groups)('kind $kind: roofs, hearths, smoke and people keep out of the river, and nobody is lost', (g) => {
  const dry = { roofs: sheltersForGroups([g], 1000, null, banks), people: peopleForGroups([g], 1000, 'households', banks), smoke: hearthsForView([g], [], 1000, banks) };
  const wet = { roofs: sheltersForGroups([g], 1000, null), people: peopleForGroups([g], 1000, 'households'), smoke: hearthsForView([g], [], 1000) };
  expect(wading(wet.people.map((p) => p.position))).toBeGreaterThan(0); // without the check they stand in it
  expect(wading(wet.roofs.map((s) => s.position))).toBeGreaterThan(0);
  expect(wading(dry.roofs.map((s) => s.position))).toBe(0);
  expect(wading(dry.roofs.flatMap((s) => (s.hearth ? [s.hearth] : [])))).toBe(0);
  expect(wading(dry.smoke.map((h) => [h.lon, h.lat]))).toBe(0);
  expect(wading(dry.people.map((p) => p.position))).toBe(0);
  expect([dry.roofs.length, dry.people.length, dry.smoke.length]).toEqual([wet.roofs.length, wet.people.length, wet.smoke.length]);
});

test('loose hearth clusters (`?settlements=0`, other kinds of human) keep out too', () => {
  const people = peopleForGroups(groups, 1000, 'hearths', banks);
  expect(wading(peopleForGroups(groups, 1000, 'hearths').map((p) => p.position))).toBeGreaterThan(0);
  expect(wading(people.map((p) => p.position))).toBe(0);
});

test('a town on a river moves only far enough to keep its market dry; roofs and doorsteps keep out', () => {
  const [lon, lat] = siteClose(rivers, banks, 10.01, LAT, UnitKind.Glow);
  expect(fromLine(lon)).toBeGreaterThanOrEqual(HALF + MARKET_REACH_M - 1);
  expect(fromLine(lon)).toBeLessThan(2 * (HALF + MARKET_REACH_M) + 2);
  expect(townPlan(lon, lat, 20_000).market * Math.SQRT2).toBeLessThanOrEqual(MARKET_REACH_M);
  const town = { lon, lat, people: 20_000 };
  const roofs = sheltersForTown(town, 1800, null, banks);
  const all = sheltersForTown(town, 1800, null);
  expect(wading(all.map((s) => s.position))).toBeGreaterThan(0);
  expect(wading(roofs.map((s) => s.position))).toBe(0);
  expect(roofs.length).toBeGreaterThan(all.length * 0.8);
  const townGroup = { ...town, kind: UnitKind.Glow };
  const people = peopleForGroups([townGroup], 1800, 'households', banks);
  const before = peopleForGroups([townGroup], 1800, 'households');
  expect(wading(before.map((p) => p.position))).toBeGreaterThan(0);
  expect(wading(people.map((p) => p.position))).toBe(0);
  expect(people).toHaveLength(before.length);
  // They still live at a doorstep beside one of the town's lanes.
  for (const p of people) {
    expect(p.lane!.along).toBeGreaterThanOrEqual(p.lane!.market);
    expect(p.lane!.along).toBeLessThanOrEqual(p.lane!.edge);
  }
});

test('named cities are sited as well as cell groups', () => {
  const data = { attributes: { getPosition: { value: new Float32Array(0), size: 2 } }, info: { kind: [], people: [], fromPeople: [], society: [] } };
  const city = [{ id: 'paris', name: 'Paris', position: [10.01, LAT] as [number, number], people: 20_000 }];
  const scene = { y0: 1700, y1: 1800, data, citiesFrom: city, citiesTo: city } as unknown as Parameters<typeof groupsInView>[0];
  const sited = (lon: number, lat: number, kind: number) => siteClose(rivers, banks, lon, lat, kind);
  const [town] = groupsInView(scene, { west: 9.9, east: 10.1, south: 44.9, north: 45.1 }, 1, 1800, sited).towns;
  expect(fromLine(town.lon)).toBeGreaterThanOrEqual(HALF + MARKET_REACH_M - 1);
});

test('with `?rivers=0` a town stays at its spot', () => {
  expect(siteClose(rivers, NO_RIVERS, 10.01, LAT, UnitKind.Glow)).toEqual([10.01, LAT]);
});

const bbox = { west: 10, east: 10.02, south: 45, north: 45.02 };
const heights = new Float32Array(256 * 256).fill(100);

test('the river is still drawn, and the world built with banks has its own key', () => {
  const world = worldFrom({ seaLevel: 0, banks });
  expect(world.key).not.toBe(worldFrom({ seaLevel: 0 }).key);
  expect(world.wet(10.01, LAT, 100)).toBe(false);
  expect(riversForTile(rivers, heights, bbox, world, ground)).toEqual(riversForTile(rivers, heights, bbox, worldFrom({ seaLevel: 0 }), ground));
});

test('no tree stands in the river; elsewhere the trees are as they were', () => {
  const before = treesForTile(heights, bbox, [100, 100, 13], worldFrom({ seaLevel: 0 }), ground);
  const after = treesForTile(heights, bbox, [100, 100, 13], worldFrom({ seaLevel: 0, banks }), ground);
  expect(wading(before.map((t) => t.position))).toBeGreaterThan(0);
  expect(wading(after.map((t) => t.position))).toBe(0);
  expect(after).toEqual(before.filter((t) => !banks.inRiver(t.position[0], t.position[1])));
});

/** A rectangle from `west` to `east` (metres from the river's line), 100 m tall. */
const strip = (west: number, east: number, kind: 'field' | 'grazed' = 'field'): LandPatch => {
  const [w, e] = [10.01 + west / mPerDegLon, 10.01 + east / mPerDegLon];
  return { kind, corners: [[w, LAT], [e, LAT], [e, LAT + 0.0009], [w, LAT + 0.0009]], rgb: [200, 180, 90], wash: kind === 'grazed' };
};
/** Metres from the line of every drawn vertex of a tile's draped shapes (positions are degrees from the tile's south-west corner). */
const drawnFromLine = (land: ReturnType<typeof drapeLand>) => [...(land.solid?.indices ?? [])].map((i) => fromLine(bbox.west + land.solid!.positions[i * 3]));

test('no field patch or grazed wash lies in the river; a lane crosses it', () => {
  const world = worldFrom({ seaLevel: 0, banks });
  const fields = [strip(-600, 600)];
  expect(Math.min(...drawnFromLine(drapeLand(heights, bbox, 13, fields, worldFrom({ seaLevel: 0 }))))).toBeLessThan(HALF);
  const dry = drapeLand(heights, bbox, 13, fields, world);
  expect(dry.pieces).toBeGreaterThan(0);
  expect(Math.min(...drawnFromLine(dry))).toBeGreaterThanOrEqual(HALF - 1);
  // A field lying wholly in the water, narrower than a ground cell.
  expect(drapeLand(heights, bbox, 13, [strip(-10, 10)], world).pieces).toBe(0);
  const lane: LandPatch = { kind: 'path', line: [[10.01 - 300 / mPerDegLon, LAT], [10.01 + 300 / mPerDegLon, LAT]], rgb: [170, 150, 110], wash: false };
  expect(Math.min(...drawnFromLine(drapeLand(heights, bbox, 13, [lane], world)))).toBeLessThan(HALF);
  const washed = (w: typeof world) => [...(drapeLand(heights, bbox, 13, [strip(-600, 600, 'grazed')], w).paint?.weight ?? [])].filter((v) => v > 0).length;
  expect(washed(world)).toBeGreaterThan(0);
  expect(washed(world)).toBeLessThan(washed(worldFrom({ seaLevel: 0 })));
});
