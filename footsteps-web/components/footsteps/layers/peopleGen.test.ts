// Generation only; the layer class needs WebGL and is not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { type GroupInView, peopleForGroups, peopleForMorph, newPeopleCache, allotDrawn, standingPeople, MAX_PER_GROUP, MAX_PEOPLE } from './peopleGen';
import { describePerson, personCard, TOWN_NOTE } from './personCard';
import { footprintData, PRINTS } from './PeopleLayer';
import type { RiverBanks } from '@/lib/riverBanks';
import { UnitKind } from './units';
import { TOWN_MAX_DRAWN, doorstepOf, inTheWay, nearestLane, planSize, townPeopleDrawn, townPlan } from '@/lib/townPlan';

describe('people from head counts', () => {
  it('draws a thin cell\'s group as a typical band and includes an adult in every generated group', () => {
    expect(peopleForGroups([{ lon: 0, lat: 0, kind: UnitKind.Band, people: 0 }])).toEqual([]);
    // A unit under 15 people is still one whole group (units.ts): close in it is a typical band, not nothing.
    expect(peopleForGroups([{ lon: 0, lat: 0, kind: UnitKind.Band, people: 0.1 }])).toHaveLength(30);
    for (let i = 0; i < 200; i++) {
      const group = peopleForGroups([
        { lon: i / 100, lat: 20, kind: UnitKind.Band, people: 15 },
      ]);
      expect(group).toHaveLength(15);
      expect(group.some((p) => p.age >= 18)).toBe(true);
    }
  });
  const band = { lon: 35.5, lat: 32.1, kind: UnitKind.Band, people: 31 };
  const village = {
    lon: 31.2,
    lat: 30.0,
    kind: UnitKind.Village,
    people: 2400,
  };

  it('makes one person per head, capped per group; a town is its own thinned crowd', () => {
    const people = peopleForGroups([
      band,
      village,
      { lon: 0, lat: 0, kind: UnitKind.Glow, people: 50000 },
    ]);
    expect(people.filter((p) => p.groupKind === UnitKind.Band)).toHaveLength(
      31,
    );
    expect(people.filter((p) => p.groupKind === UnitKind.Village)).toHaveLength(
      MAX_PER_GROUP,
    );
    expect(people.filter((p) => p.groupKind === UnitKind.Glow)).toHaveLength(townPeopleDrawn(50000));
  });

  it('is deterministic for the same group', () => {
    const a = peopleForGroups([band]).map((p) => [
      p.age,
      p.role,
      ...p.position,
    ]);
    const b = peopleForGroups([band]).map((p) => [
      p.age,
      p.role,
      ...p.position,
    ]);
    expect(a).toEqual(b);
  });

  it('stays near its camp and has a plausible age mix', () => {
    const people = peopleForGroups([{ ...band, people: 150 }]);
    for (const p of people) {
      expect(Math.abs(p.position[0] - band.lon)).toBeLessThan(0.01);
      expect(Math.abs(p.position[1] - band.lat)).toBeLessThan(0.01);
    }
    const kids = people.filter((p) => p.age < 15).length / people.length;
    expect(kids).toBeGreaterThan(0.25);
    expect(kids).toBeLessThan(0.6);
  });

  it('describes a person plainly', () => {
    const d = describePerson(peopleForGroups([band])[0]);
    expect(d.title).toMatch(/^(A girl|A boy|A woman|A man), about \d+$/);
    expect(d.detail).toMatch(/in a band of about 31 people\. Footprints: [a-z ]+ \(imagined from era and climate\)\. Age drawn from the forager scenario\. Modelled age structure; individual speculative\.$/);
  });

  it('adds what they are doing now, labelled imagined, only when given the sun clock (?routine=1)', () => {
    const adult = peopleForGroups([band]).find((p) => p.age >= 18)!;
    const midnight = Date.UTC(2026, 2, 20, 0) - (band.lon / 15) * 3_600_000;
    const d = describePerson(adult, midnight);
    expect(d.detail).toContain('Now: asleep in the camp. Imagined: the pattern is modelled from time-use studies');
    expect(describePerson(adult).detail).not.toContain('Now:');
  });
});

describe('group size on the card', () => {
  it('a thin cell reads as the typical group drawn, never "Band of 1"', () => {
    const [p] = peopleForGroups([{ lon: 8, lat: 46.55, kind: UnitKind.Band, people: 1 }]);
    expect(p.groupPeople).toBe(30);
    expect(personCard(p).facts.find((f) => f.label === 'Group')?.text).toBe('Band of 30');
  });
});

describe('people between two data years', () => {
  const at = { lon: 35.5, lat: 32.1 };
  const count = (m: ReturnType<typeof peopleForMorph>) => [m.steady, m.leaving, m.entering].map((p) => p.length);
  const key = (p: { position: [number, number]; age: number }) => `${p.position}|${p.age}`;

  it('keeps the people a group already has when it grows or shrinks; only the difference fades', () => {
    const grow = peopleForMorph([{ ...at, kind: UnitKind.Band, from: 40, to: 100 }]);
    expect(count(grow)).toEqual([40, 0, 60]);
    const shrink = peopleForMorph([{ ...at, kind: UnitKind.Band, from: 100, to: 40 }]);
    expect(count(shrink)).toEqual([40, 60, 0]);
    // the same 40 stand in the same places whichever way the years run
    expect(grow.steady.map(key)).toEqual(shrink.steady.map(key));
    // ...and are the first 40 of the larger group
    expect(peopleForGroups([{ ...at, kind: UnitKind.Band, people: 100 }]).slice(0, 40).map(key)).toEqual(
      grow.steady.map(key),
    );
  });

  it('cross-fades a way-of-life change: the old kind leaves, the new kind enters', () => {
    const change = peopleForMorph([
      { ...at, kind: UnitKind.Band, from: 30, to: 0 },
      { ...at, kind: UnitKind.Village, from: 0, to: 300 },
    ]);
    expect(count(change)).toEqual([0, 30, 160]);
    expect(change.leaving.every((p) => p.groupKind === UnitKind.Band)).toBe(true);
    expect(change.entering.every((p) => p.groupKind === UnitKind.Village)).toBe(true);
  });

  it('keeps a group that thins below 15 as a whole band, and fades one that is gone', () => {
    expect(count(peopleForMorph([{ ...at, kind: UnitKind.Band, from: 30, to: 5 }]))).toEqual([30, 0, 0]);
    expect(count(peopleForMorph([{ ...at, kind: UnitKind.Band, from: 30, to: 0 }]))).toEqual([0, 30, 0]);
  });

  it('at either end of the year fraction shows exactly the people of that year', () => {
    const groups = [
      { ...at, kind: UnitKind.Band, from: 40, to: 100 },
      { lon: 31.2, lat: 30, kind: UnitKind.Village, from: 0, to: 600 },
      { lon: 10, lat: 50, kind: UnitKind.Camp, from: 90, to: 0 },
    ];
    const m = peopleForMorph(groups);
    const early = peopleForGroups(groups.map((g) => ({ ...g, people: g.from })));
    const late = peopleForGroups(groups.map((g) => ({ ...g, people: g.to })));
    expect(m.steady.length + m.leaving.length).toBe(early.length);
    expect(m.steady.length + m.entering.length).toBe(late.length);
  });
});

describe('footprints', () => {
  it('gives each person PRINTS entries, person-major, that pick back to the person', () => {
    const people = peopleForGroups([{ lon: 10, lat: 45, kind: UnitKind.Band, people: 5 }]);
    const prints = footprintData(people);
    expect(prints).toHaveLength(people.length * PRINTS);
    prints.forEach((p, i) => expect(p).toBe(people[Math.floor(i / PRINTS)]));
  });
});

describe('households (?settlements=1)', () => {
  const metres = (a: [number, number], b: [number, number], lat: number) =>
    Math.hypot((a[0] - b[0]) * 111_320 * Math.cos((lat * Math.PI) / 180), (a[1] - b[1]) * 111_320);
  const band: GroupInView = { lon: 35.5, lat: 32.1, kind: UnitKind.Band, people: 60 };
  const village: GroupInView = { lon: 31.2, lat: 30.0, kind: UnitKind.Village, people: 160 };
  const households = (g: GroupInView) => peopleForGroups([g], 1500, 'households');

  it('draws the same people, only standing elsewhere', () => {
    for (const g of [band, village]) {
      const plain = peopleForGroups([g], 1500);
      const homes = households(g);
      expect(homes).toHaveLength(plain.length);
      expect(homes.map((p) => [p.age, p.female, p.role, p.footwear])).toEqual(
        plain.map((p) => [p.age, p.female, p.role, p.footwear]),
      );
      expect(homes.map((p) => p.position)).not.toEqual(plain.map((p) => p.position));
    }
    // the default layout sets no household
    expect(peopleForGroups([band]).every((p) => p.household === undefined)).toBe(true);
  });

  it('packs people into households of 2-7 (about 4-5), in order, deterministically', () => {
    const a = households(village);
    const b = households(village);
    expect(a.map((p) => [p.household, ...p.position])).toEqual(b.map((p) => [p.household, ...p.position]));
    const sizes = new Map<number, number>();
    for (const p of a) sizes.set(p.household!, (sizes.get(p.household!) ?? 0) + 1);
    const all = [...sizes.entries()].sort((x, y) => x[0] - y[0]);
    // consecutive people share a household; every household but the last (cut by the group's size) is full-sized
    expect(a.map((p) => p.household)).toEqual([...a.map((p) => p.household)].sort((x, y) => x! - y!));
    for (const [, size] of all.slice(0, -1)) {
      expect(size).toBeGreaterThanOrEqual(2);
      expect(size).toBeLessThanOrEqual(7);
    }
    expect(a.length / all.length).toBeGreaterThan(3.8);
    expect(a.length / all.length).toBeLessThan(5.2);
  });

  it('keeps household members close together and households apart, round the group spot', () => {
    const people = households(village);
    const byHome = new Map<number, typeof people>();
    for (const p of people) byHome.set(p.household!, [...(byHome.get(p.household!) ?? []), p]);
    for (const members of byHome.values())
      for (const m of members) expect(metres(m.position, members[0].position, village.lat)).toBeLessThan(9);
    // household 0 stands at the group's spot
    expect(metres(byHome.get(0)![0].position, [village.lon, village.lat], village.lat)).toBeLessThan(10);
  });

  it('gives person i the same household and place whatever the group size (the morph contract)', () => {
    const small = households({ ...band, people: 30 });
    const large = households({ ...band, people: 120 });
    expect(large.slice(0, 30).map((p) => [p.household, ...p.position])).toEqual(small.map((p) => [p.household, ...p.position]));
    const grow = peopleForMorph([{ lon: band.lon, lat: band.lat, kind: UnitKind.Band, from: 40, to: 100 }], 1500, 'households');
    expect([grow.steady.length, grow.leaving.length, grow.entering.length]).toEqual([40, 0, 60]);
    expect(grow.steady.map((p) => p.household)).toEqual(households({ ...band, people: 100 }).slice(0, 40).map((p) => p.household));
  });
});

describe('towns', () => {
  const nile = { lon: 31.25, lat: 30.05 };
  const town = (people: number, at = nile): GroupInView => ({ ...at, kind: UnitKind.Glow, people });
  const metres = (p: { position: [number, number] }, at = nile): [number, number] => {
    const mLat = 111_320;
    const mLon = mLat * Math.max(0.2, Math.cos((at.lat * Math.PI) / 180));
    return [(p.position[0] - at.lon) * mLon, (p.position[1] - at.lat) * mLat];
  };

  it('draws townPeopleDrawn(people), never more than 3,000, everyone in a small town', () => {
    for (const n of [3, 80, 159, 400, 2_000, 10_000, 62_500, 120_000, 1_000_000]) {
      expect(peopleForGroups([town(n)])).toHaveLength(townPeopleDrawn(n));
    }
    expect(peopleForGroups([town(80)])).toHaveLength(80);
    expect(peopleForGroups([town(1_000_000)])).toHaveLength(TOWN_MAX_DRAWN);
    // A thin glow is its own few people, not a band's 30 (nominalPeople is for bands, camps and villages).
    const thin = peopleForGroups([town(3)]);
    expect(thin).toHaveLength(3);
    expect(thin[0].groupPeople).toBe(3);
  });

  it('puts everyone on a doorstep in a lane, and person i in the same place whatever the crowd', () => {
    const people = peopleForGroups([town(40_000)]);
    const plan = townPlan(nile.lon, nile.lat, 40_000);
    people.forEach((p, i) => {
      const d = doorstepOf(plan, i);
      const [x, y] = metres(p);
      expect(x).toBeCloseTo(d.x, 3);
      expect(y).toBeCloseTo(d.y, 3);
      // In the lane by its edge, under no roof (the roofs keep clear of the lanes).
      expect(nearestLane(plan, x, y).across).toBeLessThan(4);
      expect(p.lane!.bearing).toBe(plan.lanes[d.lane]);
      expect(p.lane!.along).toBeCloseTo(d.along, 6);
      expect(p.lane!.edge).toBe(plan.reach[d.lane]);
      expect(p.lane!.length).toBe(plan.lengths[d.lane]);
    });
    // Person i never depends on how many are drawn: thinned by the view's cap, the first 500 are the same people.
    const key = (p: { position: [number, number]; age: number; female: boolean; role: string }) => `${p.position}|${p.age}|${p.female}|${p.role}`;
    const fewer = peopleForMorph([{ ...nile, kind: UnitKind.Glow, from: 40_000, to: 40_000 }]).steady;
    expect(fewer.slice(0, 500).map(key)).toEqual(people.slice(0, 500).map(key));
  });

  it('gives town roles, many of them farmers', () => {
    const people = peopleForGroups([town(100_000)]);
    const roles = new Set(people.map((p) => p.role));
    for (const r of ['trader', 'farmer', 'porter', 'smith', 'water-carrier']) expect(roles).toContain(r);
    const adults = people.filter((p) => p.age >= 13 && p.age < 55);
    expect(adults.filter((p) => p.role === 'farmer').length / adults.length).toBeGreaterThan(0.15);
    expect(people.every((p) => p.household === undefined)).toBe(true);
  });

  it('keeps who is there when a town grows: steady, then entering; shrinking, leaving', () => {
    const count = (m: ReturnType<typeof peopleForMorph>) => [m.steady, m.leaving, m.entering].map((p) => p.length);
    const [a, b] = [4_000, 40_000];
    const na = townPeopleDrawn(a);
    const nb = townPeopleDrawn(b);
    const grow = peopleForMorph([{ ...nile, kind: UnitKind.Glow, from: a, to: b }]);
    expect(count(grow)).toEqual([na, 0, nb - na]);
    const shrink = peopleForMorph([{ ...nile, kind: UnitKind.Glow, from: b, to: a }]);
    expect(count(shrink)).toEqual([na, nb - na, 0]);
    const key = (p: { position: [number, number] }) => `${p.position}`;
    expect(grow.steady.map(key)).toEqual(peopleForGroups([town(b)]).slice(0, na).map(key));
    // A town that appears enters whole.
    expect(count(peopleForMorph([{ ...nile, kind: UnitKind.Glow, from: 0, to: a }]))).toEqual([0, 0, na]);
  });

  it('stands a growing or shrinking town\'s people on the plan of its larger year, the one its roofs and lanes use', () => {
    // 4,000 to 40,000 crosses the lane-count step at 5,000: a plan read at either end alone would put most people off the lanes.
    const plan = townPlan(nile.lon, nile.lat, planSize({ people: 4_000, planPeople: 40_000 }));
    for (const [from, to] of [[4_000, 40_000], [40_000, 4_000]]) {
      const m = peopleForMorph([{ ...nile, kind: UnitKind.Glow, from, to }]);
      for (const p of [...m.steady, ...m.leaving, ...m.entering]) expect(inTheWay(plan, ...metres(p))).toBe(true);
    }
  });

  it('says how many of how many on the card', () => {
    const p = peopleForGroups([town(120_000)]).find((q) => q.age >= 18)!;
    expect(p.groupPeople).toBe(120_000);
    expect(p.groupShown).toBe(3000);
    expect(describePerson(p).detail).toContain('in a town of about 120,000 people, 3,000 drawn.');
    const card = personCard(p);
    expect(card.facts.find((f) => f.label === 'Group')!.text).toBe('Town of 120,000, 3,000 drawn');
    expect(card.notes).toContain(TOWN_NOTE);
    // A small town is drawn whole: no "drawn".
    const small = peopleForGroups([town(90)])[0];
    expect(personCard(small).facts.find((f) => f.label === 'Group')!.text).toBe('Town of 90');
    // A band's card is as it was.
    expect(personCard(peopleForGroups([{ ...nile, kind: UnitKind.Band, people: 30 }])[0]).notes).not.toContain(TOWN_NOTE);
  });

  it('never drops bands or villages for town crowds: towns share what the cap leaves, each thinned alike', () => {
    const villages: GroupInView[] = Array.from({ length: 200 }, (_, k) => ({ lon: 30 + k * 0.01, lat: 29, kind: UnitKind.Village, people: 300 }));
    const towns: GroupInView[] = Array.from({ length: 20 }, (_, k) => town(100_000, { lon: 32 + k * 0.1, lat: 30 }));
    // Towns first in the list, as a view's cells might come.
    const people = peopleForGroups([...towns, ...villages]);
    expect(people.length).toBeLessThanOrEqual(MAX_PEOPLE);
    expect(people.filter((p) => p.groupKind === UnitKind.Village)).toHaveLength(200 * MAX_PER_GROUP);
    const perTown = new Map<string, number>();
    for (const p of people.filter((q) => q.groupKind === UnitKind.Glow)) perTown.set(`${p.home}`, (perTown.get(`${p.home}`) ?? 0) + 1);
    expect(perTown.size).toBe(20);
    const sizes = [...perTown.values()];
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(sizes[0]).toBe(Math.floor(((MAX_PEOPLE - 200 * MAX_PER_GROUP) / (20 * 3000)) * 3000));
    // And the card says what is drawn.
    expect(people.find((p) => p.groupKind === UnitKind.Glow)!.groupShown).toBe(sizes[0]);
    // Under the cap, nothing is thinned.
    expect(allotDrawn([[UnitKind.Glow, 3000, 3000], [UnitKind.Band, 30, 30]])).toEqual([[3000, 3000], [30, 30]]);
  });

});

// Timed by scripts/time-people.mjs (not here: Jest runs this code several times slower than a browser does).
describe('a rebuild after a pan (PeopleCache)', () => {
  type Groups = Parameters<typeof peopleForMorph>[0];
  const villages: Groups = Array.from({ length: 4 }, (_, k) => ({ lon: 31 + k * 0.05, lat: 30, kind: UnitKind.Village, from: 100, to: 300 }));
  const towns: Groups = Array.from({ length: 18 }, (_, k) => ({ lon: 32 + k * 0.1, lat: 30, kind: UnitKind.Glow, from: 95_000, to: 100_000 }));
  const everyone = (m: ReturnType<typeof peopleForMorph>) => [...m.steady, ...m.leaving, ...m.entering];
  /** Everything but the ids, which only say which build a group first came into view in. */
  const looks = (m: ReturnType<typeof peopleForMorph>) =>
    Object.values(m).map((part) => part.map((p) => Object.fromEntries(Object.entries(p).filter(([key]) => key !== 'id'))));
  const ids = (people: { id: number }[]) => people.map((p) => p.id);

  it('keeps the people of the groups still in view, the same objects, and matches a build from scratch', () => {
    const cache = newPeopleCache();
    const first = everyone(peopleForMorph(villages.slice(0, 3), 1500, 'households', undefined, cache));
    const panned = peopleForMorph(villages.slice(1), 1500, 'households', undefined, cache);
    expect(looks(panned)).toEqual(looks(peopleForMorph(villages.slice(1), 1500, 'households')));
    const before = new Set(first);
    expect(everyone(panned).filter((p) => before.has(p))).toHaveLength(2 * MAX_PER_GROUP);
    expect(new Set(ids(everyone(panned))).size).toBe(everyone(panned).length);
  });

  it('follows a town\'s thinning: fewer drawn, then more than were ever made', () => {
    const cache = newPeopleCache();
    // Under the cap the towns are drawn in full; with more towns in view than it holds, each is thinner.
    for (const count of [15, 18, 13]) {
      const groups = towns.slice(0, count);
      expect(looks(peopleForMorph(groups, 1500, 'hearths', undefined, cache))).toEqual(looks(peopleForMorph(groups, 1500)));
    }
  });

  it('starts again when the year, the layout or the rivers change', () => {
    const cache = newPeopleCache();
    const banks: RiverBanks = { key: 'test', inRiver: () => false, ashore: (lon, lat) => [lon + 0.001, lat] };
    const builds = [[1500, 'households', undefined], [-5000, 'households', undefined], [-5000, 'hearths', undefined], [-5000, 'hearths', banks]] as const;
    for (const [year, layout, rivers] of builds) {
      expect(looks(peopleForMorph(villages, year, layout, rivers, cache))).toEqual(looks(peopleForMorph(villages, year, layout, rivers)));
    }
  });
});

describe('who stands on the close-up ground (standingPeople)', () => {
  const nile = { lon: 31.25, lat: 30.05 };
  const morph = (kind: number, from: number, to: number) => peopleForMorph([{ ...nile, kind, from, to }], -3000, 'households');
  const westOf = (shore: number) => (lon: number) => lon < shore;

  it('is the same object when everyone does', () => {
    const people = morph(UnitKind.Village, 200, 200);
    expect(standingPeople(people, () => false)).toBe(people);
  });

  it('leaves out a household whose home is in water, even its members on the dry side, and keeps no one in water', () => {
    const wet = westOf(nile.lon);
    const { steady } = morph(UnitKind.Village, 160, 160);
    const left = standingPeople({ steady, leaving: [], entering: [] }, wet).steady;
    expect(left.length).toBeGreaterThan(0);
    expect(left.filter((p) => wet(p.position[0]) || wet(p.dwelling![0]))).toEqual([]);
    expect(steady.some((p) => !wet(p.position[0]) && wet(p.dwelling![0]))).toBe(true);
  });

  it.each([
    ['growing', 40_000, 60_000],
    ['shrinking', 60_000, 40_000],
    ['gone by the later year', 60_000, 0],
  ])('takes those left out off a %s town\'s "N drawn"', (_, from, to) => {
    const people = morph(UnitKind.Glow, from, to);
    const left = standingPeople(people, westOf(nile.lon));
    // Those drawn at the end the card's figure is read at: the later year, or the earlier for a town gone by then.
    const counted = to > 0 ? [...left.steady, ...left.entering] : left.leaving;
    expect(counted.length).toBeLessThan(townPeopleDrawn(to || from));
    expect(new Set([...left.steady, ...left.leaving, ...left.entering].map((p) => p.groupShown))).toEqual(new Set([counted.length]));
  });
});
