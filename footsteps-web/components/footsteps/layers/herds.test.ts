// Which herds stand where; HerdLayer (the drawing) needs WebGL and is checked in the browser.
jest.mock('@deck.gl/layers', () => ({
  ScatterplotLayer: class {
    constructor(public props: object) {}
  },
}));
import { worldFrom } from '@/lib/worldAt';
import type { FoodData } from '@/lib/food';
import { animalsAround } from '@/lib/waysOfLife';
import type { RiverBanks } from '@/lib/riverBanks';
import { corralOf, villageCore } from './fields';
import type { AreaPatch, Corner, LandPatch } from './fieldShapes';
import { herdFeature, herdOn } from './close3d/herdFeature';
import type { CloseUpContext, GroundTile } from './close3d/tileFeature';
import type { StandingAnimal } from './HerdLayer';
import herdAnimals from '@/lib/herdAnimals.json';
import { HERD_SIZE, HERD_SPECIES, herdSpecies, herdsForGroups, MAX_ANIMALS, type Animal } from './herds';
import { groupSeed } from './peopleGen';
import type { ShelterGroup } from './shelters';
import { UnitKind } from './units';

const group = (kind: number, lon = 105, lat = 47, people = 60): ShelterGroup => ({ lon, lat, kind, people, society: -1 });
const camp = (lon?: number, lat?: number) => group(UnitKind.Camp, lon, lat);
const village = (lon?: number, lat?: number) => group(UnitKind.Village, lon, lat, 200);
const sheep = { animalsAt: () => ['sheep'] };
const metres = (a: readonly number[], b: readonly number[]) =>
  Math.hypot((a[0] - b[0]) * 111_320 * Math.cos((b[1] * Math.PI) / 180), (a[1] - b[1]) * 111_320);

test('the same groups always give the same herds, whatever order the view lists them in', () => {
  const groups = [camp(105, 47), village(105.01, 47), camp(105.02, 47.01)];
  expect(herdsForGroups(groups, sheep)).toEqual(herdsForGroups([...groups].reverse(), sheep));
});

test('only herding camps and villages keep a herd: not forager bands, not towns', () => {
  expect(herdsForGroups([group(UnitKind.Band), group(UnitKind.Glow, 105, 47, 5000)], sheep)).toEqual([]);
  for (const [g, [least, most]] of [[camp(), HERD_SIZE.camp], [village(), HERD_SIZE.village]] as const) {
    const herd = herdsForGroups([g], sheep);
    expect(herd.length).toBeGreaterThanOrEqual(least);
    expect(herd.length).toBeLessThanOrEqual(most);
  }
});

test('a herd is one animal that had arrived; house animals and donkeys make no herd', () => {
  expect(herdsForGroups([camp(), village()], { animalsAt: () => ['dog', 'pig', 'chicken', 'turkey', 'guinea_pig', 'donkey'] })).toEqual([]);
  const herd = herdsForGroups([camp()], { animalsAt: () => ['dog', 'llama', 'guinea_pig'] });
  expect(new Set(herd.map((a) => a.species))).toEqual(new Set(['llama']));
  // By weight, over the places that have several: every herded one turns up, nothing else.
  const picks = Array.from({ length: 100 }, (_, i) => herdSpecies(['pig', 'sheep', 'cattle', 'horse'], i / 100));
  expect(new Set(picks)).toEqual(new Set(['sheep', 'cattle', 'horse']));
});

test('the food table says which animals had arrived by the year', () => {
  const food: FoodData = {
    version: 1, eras: [-10000, -5000, 1500, 1600],
    taxa: [{ id: 'llama', name: 'Llama', kind: 'animal' }, { id: 'sheep', name: 'Sheep', kind: 'animal' }, { id: 'maize', name: 'Maize', kind: 'crop' }],
    cells: { '-15,-75': { llama: [1, 'high', true], sheep: [3, 'high', true], maize: [1, 'high', true] } },
    biomes: {},
  };
  expect(animalsAround(food, -72, -13, -6000)).toEqual([]);
  expect(animalsAround(food, -72, -13, 1000)).toEqual(['llama']);
  expect(animalsAround(food, -72, -13, 1700)).toEqual(['llama', 'sheep']);
  // Before HYDE the table says nothing, so there is no herd.
  expect(animalsAround(food, -72, -13, -20000)).toEqual([]);
});

test('a camp pens some of its herd in the corral and grazes the rest just beyond it', () => {
  const g = camp();
  const corral = corralOf(g.lon, g.lat, groupSeed(g.lon, g.lat), g.people);
  const fromCorral = herdsForGroups([g], sheep).map((a) => metres(a.position, corral.centre));
  const penned = fromCorral.filter((d) => d < corral.ring);
  expect(penned.length).toBeGreaterThan(0);
  expect(fromCorral.length - penned.length).toBeGreaterThan(penned.length);
  expect(Math.max(...fromCorral)).toBeLessThan(120);
});

test("a village's animals graze past its houses, not among them", () => {
  for (let i = 0; i < 20; i++) {
    const g = village(105 + i * 0.02, 47);
    for (const a of herdsForGroups([g], sheep)) expect(metres(a.position, [g.lon, g.lat])).toBeGreaterThan(villageCore(Math.ceil(g.people / 4.5)) - 2);
  }
});

test('no more than the cap in a view, in whole herds', () => {
  const groups = Array.from({ length: 200 }, (_, i) => camp(100 + i * 0.05, 45));
  const herd = herdsForGroups(groups, sheep);
  expect(herd.length).toBeLessThanOrEqual(MAX_ANIMALS);
  expect(herd.length).toBeGreaterThan(MAX_ANIMALS - HERD_SIZE.camp[1]);
});

test('nothing stands in a drawn river', () => {
  const g = camp();
  // A river covering everything east of the camp.
  const banks = { key: 'r', inRiver: (lon: number) => lon > g.lon, ashore: (lon: number, lat: number) => [lon, lat] } as RiverBanks;
  const herds = Array.from({ length: 8 }, (_, i) => camp(105 + i * 0.1, 47));
  expect(herdsForGroups(herds, { ...sheep, banks: { ...banks, inRiver: () => true } })).toEqual([]);
  expect(herdsForGroups([g], { ...sheep, banks }).every((a) => a.position[0] <= g.lon)).toBe(true);
});

test('on the ground: nothing in the sea, in past water or on ice, or so near that it would wander in', () => {
  const bbox = { west: 0, south: 0, east: 0.02, north: 0.02 };
  const heights = new Float32Array(256 * 256).fill(50);
  const animal = (lon: number): Animal => ({ species: 'sheep', position: [lon, 0.01], rgb: [0, 0, 0], heading: 0, seed: 0.5 });
  const animals = [animal(0.005), animal(0.00999), animal(0.015)];
  const lons = (world: ReturnType<typeof worldFrom>) => herdOn(heights, bbox, animals, world).map((a) => a.position[0]);
  expect(lons(worldFrom({ seaLevel: 0 }))).toEqual([0.005, 0.00999, 0.015]);
  expect(lons(worldFrom({ seaLevel: 100 }))).toEqual([]);
  // Ice east of 0.01°: the one a metre short of its edge is left out too.
  expect(lons(worldFrom({ seaLevel: 0, ice: { key: 'i', shareAt: (lon) => (lon > 0.01 ? 1 : 0) } }))).toEqual([0.005]);
  expect(lons(worldFrom({ seaLevel: 0, lake: { key: 'l', levelAt: (lon: number) => (lon > 0.01 ? 60 : null) } as never }))).toEqual([0.005]);
  // Outside the tile: another tile's to draw.
  expect(herdOn(heights, bbox, [animal(0.05)], worldFrom({ seaLevel: 0 }))).toEqual([]);
});

test("a village's herd grazes its pasture or resting strip, not its crops", () => {
  const g = village();
  const metre = 1 / 111_320;
  const strip = (kind: 'field' | 'fallow', east: number): LandPatch => {
    const x = g.lon + east * metre;
    const corners: [Corner, Corner, Corner, Corner] = [[x, g.lat], [x + 60 * metre, g.lat], [x + 60 * metre, g.lat + 120 * metre], [x, g.lat + 120 * metre]];
    return { kind, corners, rgb: [0, 0, 0], wash: false };
  };
  const herd = herdsForGroups([g], { ...sheep, land: [strip('field', 100), strip('fallow', 300)] });
  expect(herd.length).toBeGreaterThan(0);
  const [, , ne, nw] = (strip('fallow', 300) as AreaPatch).corners;
  for (const a of herd) {
    expect(a.position[0]).toBeGreaterThan(nw[0]);
    expect(a.position[0]).toBeLessThan(ne[0]);
    expect(a.position[1]).toBeGreaterThan(g.lat);
    expect(a.position[1]).toBeLessThan(ne[1]);
  }
  // With no strip in reach it grazes past its houses, as with no land drawn.
  expect(herdsForGroups([g], { ...sheep, land: [strip('field', 100), strip('fallow', 5000)] })).toEqual(herdsForGroups([g], sheep));
});

test('a tile draws its standing herd only from the herd zoom (lib/closeUp.ts HERD_ZOOM), fading in, and nothing with no animals', () => {
  const standing: StandingAnimal[] = [{ species: 'sheep', position: [0.01, 0.01, 51], rgb: [0, 0, 0], heading: 0, seed: 0.5 }];
  const tile = { id: 't' } as GroundTile;
  const drawn = (zoom: number) => {
    const ctx = { zoom, light: null, inherited: [], subLayerProps: (id: string) => ({ id }) } as unknown as CloseUpContext;
    return herdFeature({ key: 'h', animals: [] })
      .layers(tile, standing, ctx)
      .map((layer) => (layer as unknown as { props: { id: string; data: unknown; opacity: number } }).props);
  };
  expect(drawn(14)).toEqual([]);
  const [fading] = drawn(15.5);
  expect([fading.id, fading.data, fading.opacity]).toEqual(['t-herds', standing, 0.5]);
  expect(drawn(17).map((p) => p.opacity)).toEqual([1]);
  const wants = (animals: Animal[]) => herdFeature({ key: 'h', animals }).wants?.(tile, {} as CloseUpContext);
  expect([wants([]), wants([{ ...standing[0], position: [0.01, 0.01] }])]).toEqual([false, true]);
});

test('every animal that makes a place herding country is drawn in herds, but the donkey (a pack animal, kept singly)', () => {
  expect(herdAnimals.filter((id) => !(id in HERD_SPECIES))).toEqual(['donkey']);
  expect(Object.keys(HERD_SPECIES).filter((id) => !herdAnimals.includes(id))).toEqual([]);
});
