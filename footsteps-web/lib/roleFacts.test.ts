// The list of roles at places either side of its rules; lib/routineEras.test.ts walks every region and year against it.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { peopleForGroups, type Person } from '@/components/footsteps/layers/peopleGen';
import { UnitKind } from '@/components/footsteps/layers/units';
import { personCard } from '@/components/footsteps/layers/personCard';
import { describeState } from './routine';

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
