// Every part of the 3D figure of 98 made-up people, compared with what `avatarSpec` gave on 2026-12-27, before it was split
// into steps (task 0043). One random draw added or moved changes the later parts of every figure, and this is what says so.
// Never update the snapshot to get a refactor through; update it only when the look of the figures is meant to change.
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import type { Person } from '@/components/footsteps/layers/peopleGen';
import { portraitLooks } from './avatar';
import { avatarSpec, type AvatarSpec } from './avatarSpec';
import type { State } from './routine';

/** UnitKind in components/footsteps/layers/units.ts. */
const KIND = { forager: 0, farmer: 1, town: 2, herder: 3 };

const record = (fields: unknown) => ({ cell: { key: 'pin' }, era: { start: 0, label: '' }, fields }) as AtlasRecord;
const RECORDS = {
  modelled: record({
    clothing: { source: 'model', value: { garments: ['hooded parka'], materials: ['fur'], palette: ['#123456', '#654321', '#abcdef'] } },
    hair_adornment: { source: 'model', value: { styles: ['long loose hair', 'braids', 'topknot'], ornaments: ['bronze torc', 'cowrie shells', 'headband'], body_paint: 'red ochre' } },
    skin_hair: { source: 'model', value: { skin_palette: ['#8a5a3c', '#7a4a2c'], hair_palette: ['#101010', '#2a1d15'] } },
  }),
  sourced: record({
    clothing: { source: 'dplace', value: { garments: ['wool tunic', 'felt cap'], materials: ['wool'], palette: ['#8f3b2b', '#e2d6b8'] } },
    hair_adornment: { source: 'dplace', value: { styles: ['short cropped hair', 'covered with a scarf'], ornaments: ['bone pins', 'glass beads', 'earrings'], body_paint: 'none recorded' } },
  }),
  noStyles: record({ hair_adornment: { source: 'dplace', value: { styles: [], ornaments: ['feathers'], body_paint: 'white clay' } } }),
};

const trip = { activity: 'trip', distance: 900, legSeconds: 60, dist: 2000, bearing: 1 } as const;
const STATES: (State | null)[] = [
  null,
  { activity: 'asleep' },
  { activity: 'hearth' },
  { ...trip, trip: 'gathering', leg: 'there' },
  { ...trip, trip: 'fetching water', leg: 'back' },
];

type Scene = { at: [number, number]; year: number; way: keyof typeof KIND; roles: string[]; kindOfHuman?: Person['kindOfHuman']; rec?: keyof typeof RECORDS };
const SCENES: Record<string, Scene> = {
  'Neanderthals in Iberia': { at: [-3, 43.3], year: -60_000, way: 'forager', roles: ['toolmaker', 'hunter'], kindOfHuman: 'neanderthals' },
  'southern Africa, 70,000 BCE': { at: [21, -34], year: -70_000, way: 'forager', roles: ['gatherer', 'fisher'] },
  'Moravia, 25,000 BCE': { at: [16.6, 48.9], year: -25_000, way: 'forager', roles: ['hunter', 'tanner'], rec: 'modelled' },
  'Natufians, 11,000 BCE': { at: [35.2, 32.5], year: -11_000, way: 'forager', roles: ['forager', 'fire-keeper'], rec: 'noStyles' },
  'Anatolian farmers, 6000 BCE': { at: [32.8, 37.7], year: -6000, way: 'farmer', roles: ['farmer', 'potter'] },
  'Nile, 3000 BCE': { at: [32.6, 26.1], year: -3000, way: 'farmer', roles: ['potter', 'weaver'] },
  'Sumerian town, 2000 BCE': { at: [44.4, 32.5], year: -2000, way: 'town', roles: ['potter', 'builder'] },
  'steppe herders, 1500 BCE': { at: [65, 49], year: -1500, way: 'herder', roles: ['herder', 'milker'] },
  'Denmark, 1300 BCE': { at: [9, 55.5], year: -1300, way: 'farmer', roles: ['farmer', 'weaver'], rec: 'modelled' },
  'Gaul, 200 BCE': { at: [3, 47], year: -200, way: 'farmer', roles: ['farmer', 'shepherd'] },
  'Rome, 100 CE': { at: [12.5, 41.9], year: 100, way: 'town', roles: ['builder', 'weaver'], rec: 'sourced' },
  'Han China, 100 BCE': { at: [113, 34], year: -100, way: 'farmer', roles: ['farmer', 'potter'] },
  'Amazon, 1000 CE': { at: [-60, -4], year: 1000, way: 'forager', roles: ['fisher', 'gatherer'], rec: 'sourced' },
  'central Europe, 1200 CE': { at: [10, 50], year: 1200, way: 'farmer', roles: ['farmer', 'builder'] },
};

/** The seven people of every scene. Children and elders keep the role the app gives them. */
const FOLK: { who: string; age: number; female: boolean; role?: string }[] = [
  { who: 'small girl', age: 3, female: true, role: 'child' },
  { who: 'boy', age: 9, female: false, role: 'child' },
  { who: 'youth', age: 16, female: false },
  { who: 'woman', age: 27, female: true },
  { who: 'man', age: 34, female: false },
  { who: 'old woman', age: 58, female: true, role: 'elder' },
  { who: 'old man', age: 76, female: false, role: 'elder' },
];

const PEOPLE = Object.entries(SCENES).flatMap(([place, s], i) =>
  FOLK.map(({ who, age, female, role }, j) => {
    const person: Person = {
      id: j + 1,
      position: [s.at[0] + j * 0.013, s.at[1] + i * 0.007],
      age,
      ageStructure: 'forager',
      home: [0, 0],
      member: j,
      female,
      role: role ?? s.roles[j % s.roles.length],
      groupKind: KIND[s.way],
      groupPeople: 300,
      color: [0, 0, 0, 255],
      radius: 6,
      footwear: 0,
      gait: ((i * FOLK.length + j) * 0.618) % 1,
      kindOfHuman: s.kindOfHuman,
    };
    const rec = s.rec ? RECORDS[s.rec] : null;
    const looks = portraitLooks(person, s.year, person.position[1], rec);
    return { name: `${place}: ${who}`, spec: avatarSpec(person, looks, { year: s.year, rec, state: STATES[(i + j) % STATES.length] }) };
  }),
);

it.each(PEOPLE)('$name', ({ spec }) => {
  expect(spec).toMatchSnapshot();
});

/** A pin sees only what its people have, so they must between them have every look the steps can give. */
it('the people cover every kind of figure', () => {
  const seen = (of: (s: AvatarSpec) => unknown) => new Set(PEOPLE.flatMap(({ spec }) => of(spec)));
  expect(PEOPLE.length).toBeGreaterThanOrEqual(60);
  expect(seen((s) => s.ageBand)).toEqual(new Set(['child', 'adult', 'elder']));
  expect(seen((s) => s.body)).toEqual(new Set(['male', 'female']));
  expect(seen((s) => s.hair)).toEqual(new Set(['long', 'buns', 'parted', 'buzzed', 'buzzed_female']));
  expect(seen((s) => s.hairExtra)).toEqual(new Set([null, 'braids', 'topknot']));
  expect(seen((s) => s.outfit.head)).toEqual(new Set(['none', 'hood', 'cap', 'headcloth']));
  expect(seen((s) => s.ornaments)).toEqual(new Set(['shell-beads', 'beads', 'headband', 'pin', 'torc', 'earrings']));
  for (const part of ['beard', 'paint', 'hairIsWrap'] as const) expect(seen((s) => s[part])).toEqual(new Set([true, false]));
  for (const material of ['fur', 'hide', 'linen', 'wool']) expect(seen((s) => s.outfit.material)).toContain(material);
  for (const loop of ['doze', 'walk', 'dig', 'knap']) expect(seen((s) => s.loop)).toContain(loop);
});
