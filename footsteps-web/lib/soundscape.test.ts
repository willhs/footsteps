import { heard, mixFor, VOICES, type Scene } from './soundscape';

/** Standing in a forager camp in a temperate forest at noon. */
const CAMP: Scene = {
  zoom: 17, sun: 0.8, morning: false, surface: 'land', tempC: 11, precipMm: 800, biome: 'Temperate deciduous forest',
  group: { way: 'band', metres: 0 }, waterM: Infinity, herdM: Infinity,
};
const NIGHT = { sun: -0.6 };

it('has only the wind from high up', () => {
  const mix = mixFor({ ...CAMP, zoom: 8, waterM: 0, herdM: 0 });
  expect(VOICES.filter((v) => mix[v] > 0)).toEqual(['wind']);
});

it('has birds and work by day, crickets and a louder fire by night', () => {
  const day = mixFor(CAMP);
  const night = mixFor({ ...CAMP, ...NIGHT });
  expect([day.birds > 0.2, day.knapping > 0.5, day.crickets]).toEqual([true, true, 0]);
  expect([night.birds, night.knapping, night.crickets > 0.5]).toEqual([0, 0, true]);
  expect(night.fire).toBeGreaterThan(day.fire * 2);
});

it('is loudest with birds at dawn', () => {
  expect(mixFor({ ...CAMP, sun: 0.1, morning: true }).birds).toBeGreaterThan(mixFor(CAMP).birds * 1.5);
  expect(mixFor({ ...CAMP, sun: 0.1, morning: false }).birds).toBeLessThan(mixFor(CAMP).birds * 1.1);
});

it('grows quieter with distance: the fire, the river, the herd', () => {
  expect(mixFor({ ...CAMP, group: { way: 'band', metres: 600 } }).fire).toBeLessThan(0.01);
  expect(mixFor({ ...CAMP, waterM: 0 }).water).toBe(1);
  expect(mixFor({ ...CAMP, waterM: 200 }).water).toBeLessThan(0.2);
  expect(mixFor({ ...CAMP, herdM: 70 }).hooves).toBeGreaterThan(mixFor({ ...CAMP, herdM: 400 }).hooves);
});

it('pounds grain in a farming village and knaps stone in a band', () => {
  const village = mixFor({ ...CAMP, group: { way: 'village', metres: 0 } });
  expect([village.pounding > 0.5, village.knapping]).toEqual([true, 0]);
  expect(mixFor(CAMP).pounding).toBe(0);
});

it('has no birds, crickets or leaves on the ice, in the bitter cold or out at sea', () => {
  const alive = (s: Partial<Scene>) => { const m = mixFor({ ...CAMP, ...s }); return m.birds + m.crickets + m.leaves; };
  expect(alive({ surface: 'ice', biome: null, tempC: null, precipMm: null })).toBe(0);
  expect(alive({ surface: 'sea', biome: null })).toBe(0);
  expect(mixFor({ ...CAMP, tempC: -16 }).birds).toBe(0);
});

it('keeps every level from 0 to 1, knowing nothing or everything', () => {
  for (const s of [CAMP, { ...CAMP, waterM: 0, herdM: 0, surface: 'sea' as const }, { ...CAMP, tempC: null, precipMm: null, biome: null, group: null }]) {
    for (const v of VOICES) {
      expect(mixFor(s)[v]).toBeGreaterThanOrEqual(0);
      expect(mixFor(s)[v]).toBeLessThanOrEqual(1);
    }
  }
});

it('says what is heard, loudest first', () => {
  const quiet = mixFor({ ...CAMP, zoom: 8 });
  expect(heard(quiet)).toBe('Wind');
  expect(heard({ ...quiet, wind: 0.2, fire: 0.9, birds: 0.5, water: 0.05 })).toBe('A fire, birds, wind');
  expect(heard({ ...quiet, wind: 0 })).toBe('Almost nothing');
});
