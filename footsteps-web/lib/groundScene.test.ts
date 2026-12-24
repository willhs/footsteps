import meta from '../public/habitat_meta.json';
import { GLACIAL_END, SCENE_IDS, eraFor, groundImageUrl, groundView, landscapeOf, sceneFor } from './groundScene';
import type { HabitatCell } from './habitat';
import { hoverCardRows } from './hoverCard';
import { WayOfLife } from './waysOfLife';

const land = (biome: string, tempC: number | null = 5): HabitatCell => ({ surface: 'land', biome, tempC, precipMm: 500 });
const sea: HabitatCell = { surface: 'sea', biome: null, tempC: null, precipMm: null };
const ice: HabitatCell = { surface: 'ice', biome: null, tempC: -20, precipMm: 100 };

test('every land biome of the habitat lookup has a landscape', () => {
  const names = Object.entries(meta.biomes)
    .filter(([id]) => Number(id) !== meta.iceBiome)
    .map(([, name]) => name);
  expect(names.filter((n) => landscapeOf(land(n)) === null)).toEqual([]);
});

test('sea and unnamed land have no scene', () => {
  expect(sceneFor(sea, -20_000, null)).toBeNull();
  expect(sceneFor(null, -20_000, null)).toBeNull();
  expect(sceneFor({ surface: 'land', biome: null, tempC: null, precipMm: null }, 0, null)).toBeNull();
});

test('era: farming and herding win where people live by them; otherwise the Ice Age ends at GLACIAL_END', () => {
  expect(eraFor(1500, WayOfLife.Farmer)).toBe('farming');
  expect(eraFor(1500, WayOfLife.Herder)).toBe('herding');
  expect(eraFor(1500, WayOfLife.Urban)).toBe('farming');
  expect(eraFor(1500, WayOfLife.Forager)).toBe('holocene');
  expect(eraFor(GLACIAL_END - 1, null)).toBe('glacial');
  expect(eraFor(GLACIAL_END, null)).toBe('holocene');
});

test('picks the exact painted scene, else the nearest era, never another landscape', () => {
  expect(sceneFor(land('Shrub tundra'), -30_000, null)?.id).toBe('tundra-glacial');
  expect(sceneFor(land('Temperate deciduous forest'), 800, WayOfLife.Farmer)?.id).toBe('temperate-forest-farming');
  // no farming rainforest painted: the warm-period one stands in
  const rain = sceneFor(land('Tropical evergreen forest'), 800, WayOfLife.Farmer);
  expect(rain).toMatchObject({ id: 'rainforest-holocene', era: 'holocene' });
  // no Ice Age rainforest either
  expect(sceneFor(land('Tropical evergreen forest'), -40_000, null)?.id).toBe('rainforest-holocene');
  expect(sceneFor(ice, 500, null)?.id).toBe('ice-glacial');
});

test('every painted scene is reachable from some spot', () => {
  const reachable = new Set<string>();
  for (const [id, name] of Object.entries(meta.biomes)) {
    if (Number(id) === meta.iceBiome) continue;
    for (const [time, way] of [[-40_000, null], [-5000, null], [800, WayOfLife.Farmer], [800, WayOfLife.Herder]] as const) {
      const s = sceneFor(land(name), time, way);
      if (s) reachable.add(s.id);
    }
  }
  reachable.add(sceneFor(ice, -20_000, null)!.id);
  expect([...SCENE_IDS].filter((id) => !reachable.has(id))).toEqual([]);
});

test('the view names the facts it came from, and says when it used a nearby era', () => {
  const v = groundView({ time: -40_000, habitat: land('Shrub tundra', -11.6), way: WayOfLife.Forager });
  expect(v).toEqual({ scene: 'tundra-glacial', basis: ['Shrub tundra', '−11.6 °C', 'foraging'] });
  const far = groundView({ time: 1200, habitat: land('Tropical evergreen forest', 26.4), way: WayOfLife.Farmer });
  expect(far).toMatchObject({ scene: 'rainforest-holocene', basis: ['Tropical evergreen forest', '26.4 °C', 'farming'], note: 'Nearest picture: warm-period' });
  // empty land claims no way of life
  expect(groundView({ time: -40_000, habitat: land('Desert', 20), way: null })?.basis).toEqual(['Desert', '20.0 °C']);
  expect(groundView({ time: 0, habitat: sea, way: null })).toBeNull();
});

test('picture urls are versioned', () => {
  expect(groundImageUrl('tundra-glacial', 3)).toBe('/ground/tundra-glacial.webp?v=3');
});

// Architecture review 2026-12, bug A: the picture asked its own rule about HYDE's land use on a coarser cell, so hovering herders often showed
// foragers above a row that said Herding.
test.each([
  ['foragers', WayOfLife.Forager, 'steppe-holocene', 'foraging', 'Foraging'],
  ['farmers', WayOfLife.Farmer, 'steppe-farming', 'farming', 'Farming'],
  ['herders', WayOfLife.Herder, 'steppe-herding', 'herding', 'Herding'],
  ['townspeople', WayOfLife.Urban, 'steppe-farming', 'farming', 'Town or city'],
])('the picture, its caption and the card\'s row show %s where the map does', (_, way, scene, word, row) => {
  const habitat = land('Temperate grassland');
  expect(groundView({ time: 1000, habitat, way })).toEqual({ scene, basis: ['Temperate grassland', '5.0 °C', word] });
  // The land use around the cell only fills in the row's percentages.
  for (const landUse of [{ crop: 0, grazing: 0 }, { crop: 0.5, grazing: 0 }, { crop: 0, grazing: 0.5 }]) {
    const rows = hoverCardRows({ time: 1000, habitat, today: null, landUse, people: { count: 40, source: 'hyde', cellDeg: 360 / 4320, way } });
    expect(rows.find((r) => r.id === 'life')?.text).toBe(row);
  }
});
