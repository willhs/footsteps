// Individual people, imagined from head counts. At street-level zoom each band,
// camp, village and town in view becomes its people (a town as a thinned crowd along
// its lanes, lib/townPlan.ts): how many comes from HYDE; age, sex
// and role are drawn from a modelled age structure for the group's way of life
// (lib/demography.ts, research 0006); where they stand in camp is illustrative. Generation is deterministic per group, so the same
// people appear every time you look at the same place.
// Their card's words are in personCard.ts and their drawing in PeopleLayer.ts.
import { BAND_SIZE, CAMP_SIZE, MIN_GROUP_PEOPLE, UnitKind, VILLAGE_SIZE } from './units';
import { isChild, isElder, isInfant } from '@/lib/ageBands';
import { ageDraws, ageStructureFor, sampleLivingAge, type AgeStructureId } from '@/lib/demography';
import { footwearFor } from '@/lib/footwear';
import { gaitSeed } from '@/lib/gait';
import { NO_RIVERS, type RiverBanks } from '@/lib/riverBanks';
import { rng } from '@/lib/rng';
import { hadAt, roleFor, type Need } from '@/lib/roleFacts';
import { wayWord } from './units';
import { HOUSEHOLD_RADIUS_M, HOUSEHOLD_SPACING_M, ROUND_THE_HEARTH_M, ashoreHousehold, hearthOf, householdsOf, offsetByMetres, stands, type Household, type Wet } from './households';
import type { OtherHuman } from '@/lib/otherHumans';
import { NO_SOCIETY } from '@/lib/dwellings';
import { TOWN_MAX_DRAWN, laneHomeOf, planSize, townPeopleDrawn, townPlan, type LaneHome } from '@/lib/townPlan';

export type Person = {
  id: number;
  position: [number, number];
  age: number;
  /** Which modelled age structure the age was drawn from (lib/demography.ts). The age itself is speculative. */
  ageStructure: AgeStructureId;
  female: boolean;
  role: string;
  groupKind: number; // UnitKind.Band | Village | Camp | Glow (a town)
  /** Their group's head count as the card gives it: a band's, camp's or village's as drawn (`nominalPeople`), a town's real one. */
  groupPeople: number;
  /** A town only: how many of its people are drawn (a thinned crowd, lib/townPlan.ts `townPeopleDrawn`, and less when the
   * view holds many towns: `allotDrawn`). The card says "N drawn". */
  groupShown?: number;
  /** A town only: the lane they live on and how far along it (lib/townPlan.ts), so the routine walks them along it. */
  lane?: LaneHome;
  color: [number, number, number, number];
  radius: number; // footprint half-length, pixels
  footwear: number; // index into FOOTWEAR (imagined, lib/footwear.ts)
  gait: number; // hash in [0, 1) of their spot: sets how they walk (lib/gait.ts), shared with the shader
  /** Index of their household within the group; set only with `households`. Imagined layout. */
  household?: number;
  /** That household's size (households.ts), imagined. */
  householdSize?: number;
  /** Where that household's dwelling stands (layers/shelters.ts): they go with it (households.ts `stands`). */
  dwelling?: [number, number];
  /** The analog society their group was drawn from, as `Units.society` (settlement model only; lib/theirGroup.ts). */
  society?: number;
  /** Their group's own spot, where its unit mark is (never moved by river siting or layout), and their index in it.
   * Together they say who this is across zooms and pans, which `id` and `position` do not (lib/nameBook.ts). */
  home: [number, number];
  member: number;
  /** A camp only: no animal to ride or harness had reached it, so no tack to mend (lib/routineFacts.ts `WITHOUT_MOUNT`). */
  noMount?: true;
  /** Only llamas or reindeer, or no herd animal, had reached it: a herder's card shows no goat (layers/personCard.ts). */
  noFlock?: true;
  /** Another kind of human (lib/otherHumans.ts); unset for Homo sapiens. Their band is a guess. */
  kindOfHuman?: OtherHuman['id'];
};

/** How people stand in camp. `households`, what the map draws for our own people: packed into households of about 4-5 round
 * the group's spot (households.ts). `hearths`, for other kinds of human: a few random clusters. */
export type CampLayout = 'hearths' | 'households';

export type GroupInView = {
  lon: number;
  lat: number;
  kind: number;
  people: number;
  /** The analog society the settlement model drew the group from (`Units.society`); `NO_SOCIETY` or unset for none. */
  society?: number;
  /** The group's own spot when `lon`, `lat` have been moved from it (river siting); else they are it. */
  home?: [number, number];
  /** Override the age structure the group's people are drawn from; by default it follows the group's kind, place and year. */
  ageStructure?: AgeStructureId;
  /** A town: the head count its plan is drawn for (lib/townPlan.ts `planSize`), the larger of the pair's two years, as its roofs and lanes. */
  planPeople?: number;
};

/** Per-group cap: a large village shows its first N people. */
export const MAX_PER_GROUP = 160;
/** Total cap across the view, to keep the draw cheap. Towns get what bands, camps and villages leave (`allotDrawn`). */
export const MAX_PEOPLE = 40_000;

const BAND_ROLES = [
  'forager',
  'hunter',
  'gatherer',
  'toolmaker',
  'fire-keeper',
  'fisher',
];
const CAMP_ROLES = ['herder', 'herder', 'herder', 'shepherd', 'milker', 'weaver', 'tanner'];
const VILLAGE_ROLES = [
  'farmer',
  'farmer',
  'farmer',
  'herder',
  'potter',
  'weaver',
  'builder',
];
/** Town roles: imagined, like the others. Pre-modern towns held many farmers who walked out to their fields each day, so a
 * quarter of the draws are farmers; the rest trade, make, carry and labour. */
const TOWN_ROLES = [
  'farmer',
  'farmer',
  'farmer',
  'trader',
  'trader',
  'artisan',
  'potter',
  'weaver',
  'smith',
  'porter',
  'water-carrier',
  'labourer',
];

/** The list a group's grown people draw their role from: its kind's, with each role that needs something its place did not yet
 * have (`had`) swapped in place for another (lib/roleFacts.ts `roleFor`), so everyone else keeps the role they drew. Worked out
 * once a group, not once a person. */
function rolesHere(kind: number, had: ReadonlySet<Need>): readonly string[] {
  const roles =
    kind === UnitKind.Band ? BAND_ROLES : kind === UnitKind.Camp ? CAMP_ROLES : kind === UnitKind.Glow ? TOWN_ROLES : VILLAGE_ROLES;
  const way = wayWord(kind);
  return roles.map((drawn) => roleFor(drawn, way, had));
}

/** `roll` is a uniform draw, always taken so the stream does not depend on age. */
function role(age: number, roll: number, roles: readonly string[]) {
  if (isInfant(age)) return 'young child';
  if (isChild(age)) return 'child';
  if (isElder(age)) return 'elder';
  return roles[Math.floor(roll * roles.length)];
}

export const groupSeed = (lon: number, lat: number) =>
  (Math.round(lon * 1e4) * 73856093) ^ (Math.round(lat * 1e4) * 19349663);

/** A group as it stands at the two data years either side of the time: `from` people
 * at the earlier year, `to` at the later (zero where the group is absent). */
export type MorphGroupInView = {
  lon: number;
  lat: number;
  kind: number;
  from: number;
  to: number;
  society?: number;
  home?: [number, number];
};

/** How many individuals a group of `people` is drawn as. A town (a glow cell or a named city) is a thinned crowd of at most
 * 3,000 (lib/townPlan.ts `townPeopleDrawn`; MAX_PER_GROUP is for bands, camps and villages). */
export function peopleDrawn(kind: number, people: number) {
  if (people <= 0) return 0;
  if (kind === UnitKind.Glow) return townPeopleDrawn(people);
  return Math.min(MAX_PER_GROUP, Math.round(nominalPeople(kind, people)));
}

/** A unit's head count can be under MIN_GROUP_PEOPLE: a thin cell holds one whole group with probability people ÷ group
 * size (units.ts), so the expected head count stays right while the group itself is whole. Close in it is drawn as a
 * typical group of its kind (band 30, camp 60, village 300), its members and its dwellings alike, so a deep-time band
 * does not vanish when its fire hands over to its people. */
export function nominalPeople(kind: number, people: number): number {
  // A town is its real head count, however thin: it is a cell's urban people, not a whole group drawn at random.
  if (people >= MIN_GROUP_PEOPLE || kind === UnitKind.Glow) return people;
  return kind === UnitKind.Village ? VILLAGE_SIZE : kind === UnitKind.Camp ? CAMP_SIZE : BAND_SIZE;
}

/** A group's people made so far, in order (`people[i]` is person i), and the generator that makes the next ones. */
type CachedGroup = { people: Person[]; more: Generator<Person, never> };

/** The groups of one build, kept for the next (`peopleForMorph`): a pan that keeps a group in view reuses its people, the same
 * objects, so their day plans (lib/routine.ts `planOf`) are kept too. Every entry was made for this year, layout and banks, and only
 * the last build's groups are held. */
export type PeopleCache = {
  year?: number;
  layout?: CampLayout;
  banks?: RiverBanks;
  groups: Map<string, CachedGroup>;
  /** Where the next new group's ids start: a kept group keeps its ids, and no two groups share one. */
  nextId: number;
};

export const newPeopleCache = (): PeopleCache => ({ groups: new Map(), nextId: 0 });

/** Everything about a group that `generate` reads, besides the year, layout and banks. */
const groupKey = (g: GroupInView) => `${g.lon},${g.lat},${g.kind},${g.people},${planSize(g)},${g.society},${g.home}`;

/** People for the stretch between two data years, split by what the year fraction does
 * to each: `steady` are there at both ends (drawn at full strength), `leaving` only at
 * the earlier year (fade out as the fraction rises), `entering` only at the later one
 * (fade in). A person's look and place depend on the group and their index alone, so a
 * group that grows or shrinks keeps the people it had and only the difference fades, and
 * a way-of-life change (a different kind of group at the same spot) is a cross-fade.
 * With the `cache` of the build before, only groups new to the view are generated. */
export function peopleForMorph(groups: MorphGroupInView[], year = 1900, layout: CampLayout = 'hearths', banks: RiverBanks = NO_RIVERS, cache = newPeopleCache()) {
  const steady: Person[] = [];
  const leaving: Person[] = [];
  const entering: Person[] = [];
  let drawn = 0;
  const counts = allotDrawn(groups.map((g) => [g.kind, peopleDrawn(g.kind, g.from), peopleDrawn(g.kind, g.to)]));
  const last = cache.year === year && cache.layout === layout && cache.banks === banks ? cache.groups : null;
  const kept = new Map<string, CachedGroup>();
  groups.forEach((g, k) => {
    if (drawn >= MAX_PEOPLE) return;
    const [nFrom, nTo] = counts[k];
    const n = Math.max(nFrom, nTo);
    if (!n) return;
    const group: GroupInView = { lon: g.lon, lat: g.lat, kind: g.kind, people: g.to > 0 ? g.to : g.from, society: g.society, home: g.home, planPeople: Math.max(g.from, g.to) };
    // The card's "N drawn" is read at the same end of the pair as its head count.
    const shown = g.to > 0 ? nTo : nFrom;
    let key = groupKey(group);
    while (kept.has(key)) key += '+'; // two groups alike in every way still each get their own people and ids
    let entry = last?.get(key);
    if (!entry) {
      entry = { people: [], more: generate(group, cache.nextId, year, layout, banks, shown) };
      cache.nextId += g.kind === UnitKind.Glow ? TOWN_MAX_DRAWN : MAX_PER_GROUP;
    }
    kept.set(key, entry);
    for (let i = 0; i < n && drawn < MAX_PEOPLE; i++, drawn++) {
      (i < nFrom && i < nTo ? steady : i < nFrom ? leaving : entering).push(personAt(entry, i, shown));
    }
  });
  Object.assign(cache, { year, layout, banks, groups: kept });
  return { steady, leaving, entering };
}

/** Person `i` of a cached group, made now if the group was never drawn that far (people are asked for in order). A town's drawn
 * count changes as towns come into view (`allotDrawn`), so its card figure is brought up to date on a copy. */
function personAt({ people, more }: CachedGroup, i: number, shown: number): Person {
  let person = people[i] ?? more.next().value;
  if (person.groupShown !== undefined && person.groupShown !== shown) person = { ...person, groupShown: shown };
  people[i] = person;
  return person;
}

/** A year morph's people (`peopleForMorph`). */
export type MorphPeople = Readonly<{ steady: Person[]; leaving: Person[]; entering: Person[] }>;

/** The people who stand on the close-up ground (households.ts `stands`): nobody in the sea, past water or ice, and nobody of a household
 * whose home is. The same object when everyone does. A town's card says how many of it are drawn, so those left out come off that. */
export function standingPeople(people: MorphPeople, wet: Wet): MorphPeople {
  const lost = new Set<Person>();
  const dry = (p: Person) => {
    const standing = stands(wet, p.position, p.dwelling);
    if (!standing) lost.add(p);
    return standing;
  };
  const out = { steady: people.steady.filter(dry), leaving: people.leaving.filter(dry), entering: people.entering.filter(dry) };
  if (!lost.size) return people;
  // A town's figure is read at the later year of the pair, or the earlier for a town gone by then (`shown` in peopleForMorph).
  const town = (p: Person) => p.home.join();
  const later = [...people.steady, ...people.entering];
  const stillThere = new Set(later.map(town));
  const off = new Map<string, number>();
  for (const p of [...later, ...people.leaving.filter((p) => !stillThere.has(town(p)))])
    if (p.groupShown !== undefined && lost.has(p)) off.set(town(p), (off.get(town(p)) ?? 0) + 1);
  if (!off.size) return out;
  const recount = (p: Person) => (off.has(town(p)) ? { ...p, groupShown: p.groupShown! - off.get(town(p))! } : p);
  return { steady: out.steady.map(recount), leaving: out.leaving.map(recount), entering: out.entering.map(recount) };
}

/** How many of each group to draw under the view's cap, MAX_PEOPLE. Each entry is [kind, drawn at the pair's first year,
 * at its second] (`peopleDrawn`). Bands, camps and villages come first and are drawn in full (a view of them alone is cut in
 * order at MAX_PEOPLE, as before towns had people). Towns share what is left, each thinned by the same factor (keeping at
 * least one person a town), so a view of many towns draws every town thinner instead of dropping the later ones, and a town's
 * crowd never pushes a band or village out of the view. Thinning keeps each town's first people (person i never depends on n). */
export function allotDrawn(entries: readonly [kind: number, from: number, to: number][]): [number, number][] {
  let groups = 0;
  let towns = 0;
  for (const [kind, from, to] of entries) {
    if (kind === UnitKind.Glow) towns += Math.max(from, to);
    else groups += Math.max(from, to);
  }
  const room = Math.max(0, MAX_PEOPLE - groups);
  if (towns <= room) return entries.map(([, from, to]) => [from, to]);
  const f = room / towns;
  const thin = (n: number) => (n > 0 && room > 0 ? Math.max(1, Math.floor(n * f)) : 0);
  return entries.map(([kind, from, to]) => (kind === UnitKind.Glow ? [thin(from), thin(to)] : [from, to]));
}

export function peopleForGroups(groups: GroupInView[], year = 1900, layout: CampLayout = 'hearths', banks: RiverBanks = NO_RIVERS): Person[] {
  const out: Person[] = [];
  let id = 0;
  const counts = allotDrawn(groups.map((g) => {
    const n = peopleDrawn(g.kind, g.people);
    return [g.kind, n, n];
  }));
  for (let k = 0; k < groups.length; k++) {
    const n = counts[k][0];
    if (!n) continue;
    const people = generate(groups[k], id, year, layout, banks, n);
    for (let i = 0; i < n; i++) {
      if (out.length >= MAX_PEOPLE) return out;
      out.push(people.next().value);
    }
    id += n;
  }
  return out;
}

/** A town person's doorstep stands at least this clear of a river, metres. */
const DOORSTEP_CLEAR_M = 2;

/** A group's people one after another, for as many as are asked for; person i never depends on how many. `shown` is what a town's
 * card says is drawn. Nobody's spot is in a river (`banks`). */
function* generate(g: GroupInView, firstId: number, year: number, layout: CampLayout, banks: RiverBanks, shown: number): Generator<Person, never> {
  const r = rng(groupSeed(g.lon, g.lat));
  const ageStructure = g.ageStructure ?? ageStructureFor(g.kind, g.lon, g.lat, year);
  // Read at the group's own spot, not where its river siting stood it.
  const [homeLon, homeLat] = g.home ?? [g.lon, g.lat];
  const had = hadAt(homeLon, homeLat, year, wayWord(g.kind));
  const roles = rolesHere(g.kind, had);
  const noMount = g.kind === UnitKind.Camp && !had.has('mount') ? true : undefined;
  const noFlock = had.has('flock') ? undefined : true;
  // camp/village spread in metres → degrees (longitude scaled by latitude)
  const spread = g.kind === UnitKind.Village ? 520 : 260; // camps are as tight as bands
  const mPerDegLat = 111_320;
  const mPerDegLon = mPerDegLat * Math.max(0.2, Math.cos((g.lat * Math.PI) / 180));
  // A town: everyone lives at a doorstep beside one of its lanes (lib/townPlan.ts); the plan is the town's, read once.
  const town = g.kind === UnitKind.Glow ? townPlan(g.lon, g.lat, planSize(g)) : null;
  // Households: people fill them in order, so person i's household never depends on n. Not in a town (its doorsteps are its homes).
  const households =
    layout === 'households' && !town
      ? householdsOf(groupSeed(g.lon, g.lat), g.kind === UnitKind.Village ? HOUSEHOLD_SPACING_M.village : HOUSEHOLD_SPACING_M.camp)
      : null;
  let home: Household | null = null;
  let dwelling: [number, number] | undefined;
  let room = 0;
  for (let i = 0; ; i++) {
    let x: number;
    let y: number;
    let lane: LaneHome | undefined;
    if (town) {
      // The same three draws the hearth layout takes, so the sex and role streams are the same shape as everyone else's.
      r();
      r();
      r();
      const home = laneHomeOf(town, i, (dx, dy) => banks.inRiver(g.lon + dx / mPerDegLon, g.lat + dy / mPerDegLat, DOORSTEP_CLEAR_M));
      x = home.x;
      y = home.y;
      lane = home.lane;
    } else if (households) {
      if (room === 0) {
        home = ashoreHousehold(g.lon, g.lat, households.next().value as Household, banks);
        room = home.size;
        dwelling = offsetByMetres(g.lon, g.lat, home.x, home.y);
      }
      room--;
      // The same three draws as the hearth layout takes, so age, sex and role come out as they do without households.
      r();
      const a = r() * Math.PI * 2;
      // In a camp a family is round its hearth in front of its shelter (households.ts `hearthOf`); in a village, round its house.
      const camp = g.kind !== UnitKind.Village;
      const d = Math.sqrt(r()) * (camp ? ROUND_THE_HEARTH_M : HOUSEHOLD_RADIUS_M);
      const [cx, cy] = camp ? hearthOf(home!, groupSeed(g.lon, g.lat)) : [home!.x, home!.y];
      x = cx + Math.cos(a) * d;
      y = cy + Math.sin(a) * d;
    } else {
      // clustered around a few hearths/houses
      const hearth = Math.floor(r() * (g.kind === UnitKind.Village ? 10 : 4));
      const hr = rng(groupSeed(g.lon, g.lat) + hearth * 7919);
      const hx = (hr() - 0.5) * spread * 1.2;
      const hy = (hr() - 0.5) * spread * 1.2;
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread * 0.35;
      x = hx + Math.cos(a) * d;
      y = hy + Math.sin(a) * d;
    }
    // Age has its own stream (person i's draws never depend on n, the profile or anyone else), so a different age
    // structure changes ages and roles only: never positions, sex or ids.
    const [uBand, uPlace, uAnchor] = ageDraws(groupSeed(g.lon, g.lat), i);
    const sampledAge = sampleLivingAge(ageStructure, uBand, uPlace);
    // Put an adult first, including when the view's total cap truncates a group (a display bias, not the structure).
    const age = i === 0 && sampledAge < 18 ? 18 + Math.floor(uAnchor * 37) : sampledAge;
    const female = r() < 0.5;
    const roleRoll = r();
    const child = isChild(age);
    const elder = isElder(age);
    // Households and doorsteps are dry already; this catches the loose hearth clusters (other humans).
    const position = banks.ashore(g.lon + x / mPerDegLon, g.lat + y / mPerDegLat);
    const person: Person = {
      id: firstId + i,
      home: g.home ?? [g.lon, g.lat],
      member: i,
      position,
      gait: gaitSeed(position[0], position[1]),
      age,
      ageStructure,
      female,
      role: role(age, roleRoll, roles),
      groupKind: g.kind,
      // As drawn: a thin cell's few people stand for a whole typical group, so the card never says "Band of 1". A town's is real.
      groupPeople: nominalPeople(g.kind, g.people),
      ...(town && { groupShown: shown, lane }),
      color: child ? [255, 244, 222, 235] : elder ? [222, 214, 200, 235] : [255, 226, 170, 245],
      radius: child ? 5 : 7.5,
      ...(home && { household: home.index, householdSize: home.size, dwelling }),
      ...(g.society !== undefined && g.society !== NO_SOCIETY && { society: g.society }),
      // Its own stream, so adding it left everyone's place, age and role as they were.
      footwear: footwearFor({ year, lat: g.lat, lon: g.lon, kind: g.kind, age, roll: rng(groupSeed(g.lon, g.lat) + i * 104729 + 1)() }),
    };
    // Set only where true, and never by a spread: each spread copies the whole person.
    if (noMount) person.noMount = noMount;
    if (noFlock) person.noFlock = noFlock;
    yield person;
  }
}
