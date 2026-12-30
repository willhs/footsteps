// The list of roles, and of the materials drawn, at places either side of its rules. lib/routineEras.test.ts and
// lib/thingEras.test.ts walk every region and year against it.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { peopleForGroups, type Person } from '@/components/footsteps/layers/peopleGen';
import { UnitKind } from '@/components/footsteps/layers/units';
import { personCard } from '@/components/footsteps/layers/personCard';
import { describeShelter, shelterSpec } from './dwellings';
import { FOOT, footwearFor } from './footwear';
import { describeState } from './routine';
import { wardrobeFor } from './wardrobe/choose';
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';

const TITICACA = [-69.5, -16] as const;
const ZAGROS = [46.5, 34] as const;

/** One camp, its ages drawn alike in every year, so that only what had arrived can tell the years apart. */
const camp = ([lon, lat]: readonly [number, number], year: number) =>
  peopleForGroups([{ lon, lat, kind: UnitKind.Camp, people: 160, ageStructure: 'early_farmer' }], year);
const roles = (people: Person[]) => new Set(people.map((p) => p.role));
const wordsOf = (people: Person[]) =>
  new Set(people.flatMap((p) => Array.from({ length: 48 }, (_, slot) => describeState(p, { activity: 'hearth' }, slot / 2))));

describe('a camp of llama herders', () => {
  it('has no shepherd or milker before the animals Europeans brought, and has both after', () => {
    expect([...roles(camp(TITICACA, 1000))]).toEqual(expect.arrayContaining(['herder', 'weaver', 'tanner']));
    expect(roles(camp(TITICACA, 1000))).not.toContain('shepherd');
    expect(roles(camp(TITICACA, 1000))).not.toContain('milker');
    expect([...roles(camp(TITICACA, 1700))]).toEqual(expect.arrayContaining(['shepherd', 'milker']));
  });

  it('makes them herders, the same each time, and leaves everyone else as they were', () => {
    const before = camp(TITICACA, 1000);
    const after = camp(TITICACA, 1700);
    expect(before.map((p) => p.role)).toEqual(after.map((p) => (p.role === 'shepherd' || p.role === 'milker' ? 'herder' : p.role)));
    expect(before.map((p) => [p.age, p.female, ...p.position])).toEqual(after.map((p) => [p.age, p.female, ...p.position]));
    expect(camp(TITICACA, 1000).map((p) => p.role)).toEqual(before.map((p) => p.role));
  });

  it('mends ropes, not tack, until there are horses', () => {
    expect([...wordsOf(camp(TITICACA, 1000))].join()).not.toContain('tack');
    expect(wordsOf(camp(TITICACA, 1000))).toContain('mending ropes in the camp');
    expect(wordsOf(camp(TITICACA, 1700))).toContain('mending tack in the camp');
  });
});

it('shows no goat on a herder’s card until there is a goat', () => {
  const icon = (place: readonly [number, number], year: number) =>
    personCard(camp(place, year).find((p) => p.role === 'herder')!).facts[0].icon;
  expect(icon(TITICACA, 1000)).toBe('herd-animal');
  expect(icon(TITICACA, 1700)).toBe('herder');
  expect(icon(ZAGROS, -8000)).toBe('herder');
});

// The map classes groups by data year, so a camp can be on screen a little before its herds' date.
it('gives a camp read before any herd animal had arrived gatherers, not herders', () => {
  const early = roles(camp(TITICACA, -8000));
  expect(early).toContain('gatherer');
  for (const herding of ['herder', 'shepherd', 'milker']) expect(early).not.toContain(herding);
});

// Sheep and goats came after the horses or cattle there; Japan has a claim for horses only.
it.each([
  ['the Sahara', [30, 18], -6000, -5000],
  ['Egypt', [31, 29], -6000, -5000],
  ['the North American plains', [-100, 40], 1700, 1800],
  ['Japan', [138, 36], 500, null],
] as const)('shows no sheep or goat in %s before its date', (_, place, early, later) => {
  const pictured = (year: number) => new Set(camp(place, year).map((p) => personCard(p).facts[0].icon));
  expect(pictured(early)).toContain('herd-animal');
  expect(pictured(early)).not.toContain('herder');
  expect(pictured(early)).not.toContain('shepherd');
  if (later !== null) expect([...pictured(later)]).toEqual(expect.arrayContaining(['herder', 'shepherd']));
});

it('keeps the shepherds and milkers of a camp where sheep were early', () => {
  expect([...roles(camp(ZAGROS, -8000))]).toEqual(expect.arrayContaining(['shepherd', 'milker']));
});

it('keeps the shepherds where the sheep claims have a gap: no claim is not no sheep', () => {
  // South India and New Zealand have no sheep claim, and plenty of sheep.
  for (const place of [[77, 14], [172, -43.6]] as const) expect(roles(camp(place, 1900))).toContain('shepherd');
});

/** The materials the people of a place wear in a year, over every outfit their row has. */
const clothes = ([lon, lat]: readonly [number, number], year: number, way: 'farmer' | 'town' = 'farmer') =>
  new Set(
    Array.from({ length: 24 }, (_, i) => (i + 0.5) / 24).flatMap((roll) =>
      [true, false].map((female) => wardrobeFor({ year, lon, lat, way, female, age: 30, otherHuman: false, roll }).outfit.material),
    ),
  );

it.each([
  ['farmer in Mongolia', 'wool', [103, 47], 'farmer', -4000, -2000],
  ['farmer in New Zealand', 'wool', [172, -42], 'farmer', 1500, 1850],
  ['town dweller in New Zealand', 'linen', [172, -42], 'town', 1500, 1850],
] as const)('dresses no %s in %s before its date', (_, cloth, place, way, early, later) => {
  expect(clothes(place, early, way).size).toBeGreaterThan(0);
  expect(clothes(place, early, way)).not.toContain(cloth);
  expect(clothes(place, later, way)).toContain(cloth);
});

it.each([
  ['north New Zealand', [175, -37]],
  ['south New Zealand', [171, -44]],
] as const)('dresses farmers and town people in %s in plant fibre before wool and linen, never hides', (_, place) => {
  for (const way of ['farmer', 'town'] as const) expect([...clothes(place, 1500, way)]).toEqual(['fibre']);
});

// New Zealand flax is native: the atlas's "flax" there is not Old World linen.
it.each([
  ['north New Zealand', 175, -37],
  ['south New Zealand', 171, -44],
] as const)("keeps the atlas's flax cloak in %s, but not a linen one", (_, lon, lat) => {
  const worn = (garment: string, material: string, way: 'forager' | 'farmer' | 'town', female: boolean) => {
    const rec = { fields: { clothing: { source: 'model', value: { garments: [garment], materials: [material] } } } } as unknown as AtlasRecord;
    return wardrobeFor({ year: 1500, lon, lat, way, female, age: 30, otherHuman: false, roll: 0.5 }, rec).outfit;
  };
  for (const way of ['forager', 'farmer', 'town'] as const)
    for (const female of [true, false]) {
      expect(worn('flax cloak', 'flax', way, female).label).toBe('Flax cloak');
      expect(worn('cloak', 'flax', way, female).label).toBe('Cloak');
      expect(worn('linen cloak', 'flax linen', way, female).label).not.toMatch(/linen/i);
    }
});

it('dresses no farmer in Japan in wool before any animal it could come from', () => {
  // The claim tables have horses alone there, late.
  expect(clothes([138, 36], -3000)).not.toContain('wool');
});

it('leaves the linen of the Nile and the camelid wool of Cusco as they were', () => {
  expect([...clothes([32.6, 26.1], -3000)]).toEqual(['linen']);
  expect(clothes([-72, -13.5], -2000)).toContain('wool');
});

it.each([
  ['goat-hair tent in the Sahara', [10, 22], 'hair', -6000, -5000, /goats/],
  ['felt yurt in Mongolia', [103, 47], 'felt', -4000, -3000, /wool/],
] as const)('pitches no %s before its animals, and says why', (_, [lon, lat], cover, early, later, why) => {
  const tent = (year: number) => shelterSpec(null, { lon, lat, year, kind: UnitKind.Camp });
  expect(tent(early)).toMatchObject({ shape: 'cone', material: 'hides', instead: cover });
  expect(describeShelter(tent(early), null, null).evidence).toMatch(why);
  expect(tent(later).material).toBe(cover);
  expect(describeShelter(tent(later), null, null).evidence).not.toMatch(why);
});

it('puts no stitched shoes on a warm-country farmer in the Americas before Europeans', () => {
  const shoes = (lon: number, lat: number, year: number) =>
    new Set(Array.from({ length: 24 }, (_, i) => footwearFor({ year, lon, lat, kind: UnitKind.Village, age: 30, roll: (i + 0.5) / 24 })));
  expect(shoes(-99, 19, 1000)).not.toContain(FOOT.shoes);
  expect(shoes(-99, 19, 1000)).toContain(FOOT.sandals);
  expect(shoes(-99, 19, 1800)).toContain(FOOT.shoes);
  expect(shoes(12.5, 36, 1000)).toContain(FOOT.shoes);
});
