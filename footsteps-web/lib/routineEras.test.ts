// Every region, era, hour and kind of person the map can show, walked. The eras are the years with a people image; the places are one
// for each region and each mix of what had arrived there by then; the ways of life are what the map's own classing (`waysIn`) gives
// there; the people are those `peopleForGroups` draws. Nobody may have a role, a tool, an animal or a word for what they are about
// before what it needs had arrived. A day does not read the year, so each distinct kind of person met is then walked hour by hour.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { peopleForGroups, type Person } from '@/components/footsteps/layers/peopleGen';
import { personCard } from '@/components/footsteps/layers/personCard';
import { KIND_OF_WAY, UnitKind, wayWord } from '@/components/footsteps/layers/units';
import catalogue from '@/public/settlements.json';
import { routineWork, workFor, type Tool, type WorkQuery } from './avatarWork';
import { PEOPLE_YEARS } from './constants';
import { farmerSettledCell } from './farmerIslands';
import { NEEDS, ROLES, type Need as Had } from './roleFacts';
import { describeState, epochHour, oddsFor, planDay, stageOf, stateAt, type DayPlan, type State } from './routine';
import { DAYS_BY_WAY, TRIPS, type TripKind } from './routineFacts';
import { cityPopulation, type HistoricalCity } from './settlements';
import { regionOf } from './wardrobe/regions';
import type { Region } from './wardrobe/types';
import { arrivedAt, keptAt, waysIn, WayOfLife, type WayOfLifeValue } from './waysOfLife';

const CELLS_ACROSS = 4320; // HYDE's 5′ grid, as the map draws every year
const CELL_DEG = 360 / CELLS_ACROSS;

/** A point as the map holds it: the centre of its 5′ cell. */
function cellAt(lon: number, lat: number) {
  const row = Math.floor((90 - lat) / CELL_DEG);
  const col = Math.floor((lon + 180) / CELL_DEG);
  return { cell: row * CELLS_ACROSS + col, lon: -180 + (col + 0.5) * CELL_DEG, lat: 90 - (row + 0.5) * CELL_DEG };
}

/** A lattice over the inhabited world, and Rapa Nui, whose farmer-settled cells the lattice steps over. */
const LATTICE = [
  ...Array.from({ length: 120 }, (_, i) => -178.5 + i * 3).flatMap((lon) => Array.from({ length: 44 }, (_, j) => cellAt(lon, -55.5 + j * 3))),
  cellAt(-109.35, -27.12),
  // The Arctic, past the lattice's north edge.
  cellAt(70, 67.5),
];
const SETTLED = new Set(LATTICE.filter((p) => farmerSettledCell(p.cell, CELLS_ACROSS)));
const REGION_OF = new Map(LATTICE.map((p) => [p, regionOf(p.lat, p.lon)]));
const EVERY_REGION: Region[] = [
  'arctic', 'nile', 'near-east', 'mediterranean', 'steppe', 'europe', 'south-asia', 'east-asia', 'mesoamerica', 'andes', 'americas', 'africa', 'oceania', 'other',
];

const hadCrops = (lon: number, lat: number, year: number) => arrivedAt(lon, lat, year).crops || farmerSettledCell(cellAt(lon, lat).cell, CELLS_ACROSS);

/** One place for each region and mix of what had arrived that a year has. */
function placesIn(year: number) {
  const way = waysIn(year, CELLS_ACROSS);
  const mixes = new Map<string, (typeof LATTICE)[number]>();
  for (const p of LATTICE) {
    const can = arrivedAt(p.lon, p.lat, year);
    const kept = keptAt(p.lon, p.lat, year);
    const town = way(p.cell, p.lon, p.lat, 100_000, 1, 0) === WayOfLife.Urban;
    const key = `${REGION_OF.get(p)} ${can.crops} ${can.herds} ${kept.flock} ${kept.goat} ${kept.milk} ${kept.mount} ${town} ${SETTLED.has(p)}`;
    if (!mixes.has(key)) mixes.set(key, p);
  }
  return [...mixes.values()];
}

/** Head counts and land-use shares either side of each of the classing's thresholds. */
const CELL_PEOPLE = [1, 149, 600, 40_000];
const SHARES = [0, 0.005, 0.02, 0.1];

/** The people the map would draw at a place in a year, for every way of life it could class a cell there as. */
function peopleAt(year: number, { cell, lon, lat }: (typeof LATTICE)[number]): Person[] {
  const way = waysIn(year, CELLS_ACROSS);
  const ways = new Set<WayOfLifeValue>(CELL_PEOPLE.flatMap((n) => SHARES.flatMap((c) => SHARES.map((g) => way(cell, lon, lat, n, c, g)))));
  return [...ways].flatMap((w) => peopleForGroups([0, 1, 2].map((i) => ({ lon: lon + i * 0.002, lat, kind: KIND_OF_WAY[w], people: 60 })), year));
}

/** What a place must have had. */
type Need = Had | 'town';
const MET: Record<Need, (p: Person, year: number) => boolean> = {
  ...(Object.fromEntries(Object.entries(NEEDS).map(([need, { had }]) => [need, (p: Person, year: number) => had(p.home[0], p.home[1], year)])) as Record<Had, never>),
  crops: (p, year) => hadCrops(p.home[0], p.home[1], year),
  town: (p) => p.groupKind === UnitKind.Glow,
};

// What each role, tool and word implies. Said again here on purpose, not read from `ROLES`: a row dropped from that list, or a
// guard dropped from the code that hands out tools and words, must fail this walk.
const ROLE_NEEDS: Record<string, Need> = { potter: 'pottery', farmer: 'crops', herder: 'herds', shepherd: 'flock', milker: 'milk' };
const ICON_NEEDS: Partial<Record<string, Need>> = { herder: 'goat', shepherd: 'flock' }; // a goat, a sheep
const TOOL_NEEDS: Partial<Record<Tool, Need>> = { pot: 'pottery', spindle: 'spindle', crook: 'herds', sickle: 'crops', quern: 'crops' };
const WORD_NEEDS: Record<string, Need> = {
  milking: 'milk', 'making cheese': 'milk', 'shaping clay': 'pottery', 'firing pots': 'pottery', 'filling the water jars': 'pottery',
  'grinding grain': 'crops', 'mending tack': 'mount',
};

const isGrown = (p: Person) => stageOf(p.age) === 'adult' || stageOf(p.age) === 'elder';
const tripsOf = (p: Person): TripKind[] => (isGrown(p) ? oddsFor(wayWord(p.groupKind), p.role, p.female, stageOf(p.age)).map(([trip]) => trip) : []);

/** Every tool the 3D figure can put in their hand: at the hearth, and on each trip their day could take. */
function toolsOf(p: Person, year: number): Tool[] {
  const trips: State[] = tripsOf(p).map((trip) => ({ activity: 'trip', trip, leg: 'there', distance: 0, legSeconds: 0, dist: 0, bearing: 0 }));
  return [0, 0.5, 0.9].flatMap((roll) => {
    const q: WorkQuery = { role: p.role, year, region: regionOf(p.position[1], p.position[0]), female: p.female, roll };
    return [workFor(q).tool, ...trips.map((state) => routineWork(state, q).tool)];
  });
}

/** Every word the person card can give for what they are about at home, half hour by half hour. */
const wordsOf = (p: Person): string[] => Array.from({ length: 48 }, (_, slot) => describeState(p, { activity: 'hearth' }, slot / 2).replace(/ in the \w+$/, ''));

/** The walk of every era, once: what appeared too early, and one person of each kind met. */
const early = new Set<string>();
const kinds = new Map<string, Person>();
const eraKinds = new Map<number, Set<number>>();
const regions = new Set<Region>();
beforeAll(() => {
  for (const year of PEOPLE_YEARS) {
    const seen = new Set<number>();
    for (const place of placesIn(year)) {
      const region = REGION_OF.get(place)!;
      regions.add(region);
      // Tools and words follow from who the person is, the year and the place, so each such kind is read once a place.
      const read = new Set<string>();
      for (const p of peopleAt(year, place)) {
        seen.add(p.groupKind);
        const kind = `${wayWord(p.groupKind)} ${p.role} ${p.female ? 'f' : 'm'} ${stageOf(p.age)}`;
        kinds.set(kind, p);
        if (read.has(kind)) continue;
        read.add(kind);
        const check = (what: string, need: Need | undefined) => {
          if (need && !MET[need](p, year)) early.add(`${region} ${year}: ${wayWord(p.groupKind)} ${p.role} ${what} needs ${need}`);
        };
        check('the role', ROLE_NEEDS[p.role]);
        // The animal pictured beside the role on the card.
        const pictured = personCard(p).facts[0].icon;
        check(`card icon ${pictured}`, ICON_NEEDS[pictured]);
        for (const trip of tripsOf(p)) check(`trip ${trip}`, TRIPS[trip].needs);
        for (const tool of toolsOf(p, year)) check(`tool ${tool}`, TOOL_NEEDS[tool]);
        for (const word of wordsOf(p)) check(`"${word}"`, WORD_NEEDS[word]);
      }
    }
    eraKinds.set(year, seen);
  }
}, 240_000);

describe('every era', () => {
  it('is walked in every region, with the people it can show: bands alone in the deep past, every way of life later', () => {
    expect([...regions].sort()).toEqual([...EVERY_REGION].sort());
    expect([...eraKinds.get(-100_000)!]).toEqual([UnitKind.Band]);
    expect([...eraKinds.get(1500)!].sort()).toEqual([UnitKind.Band, UnitKind.Village, UnitKind.Glow, UnitKind.Camp].sort());
    const roles = (way: string) => [...new Set([...kinds.keys()].filter((k) => k.startsWith(`${way} `)).map((k) => k.split(' ')[1]))];
    expect(roles('forager')).toEqual(expect.arrayContaining(['forager', 'hunter', 'gatherer', 'toolmaker', 'fire-keeper', 'fisher']));
    expect(roles('farmer')).toEqual(expect.arrayContaining(['farmer', 'herder', 'potter', 'weaver', 'builder']));
    expect(roles('herder')).toEqual(expect.arrayContaining(['herder', 'shepherd', 'milker', 'weaver', 'tanner']));
    expect(roles('town')).toEqual(expect.arrayContaining(['farmer', 'trader', 'artisan', 'potter', 'weaver', 'smith', 'porter', 'water-carrier', 'labourer']));
  });

  it('has a row in the list of roles for every role anyone is given', () => {
    const drawn = new Set([...kinds.values()].map((p) => p.role));
    expect([...drawn].filter((role) => !ROLES[role])).toEqual([]);
  });

  it('shows no role, tool, animal or trip before what it needs has arrived', () => {
    expect([...early].slice(0, 20)).toEqual([]);
  });

  it('has farmed food round its named cities, but for the seven known', () => {
    // Listed for Will in docs/tasks/0049-footsteps-routine-ts-one-table-of/report.md: the arrival table has no crop there,
    // yet their townspeople walk out to fields.
    const KNOWN = ['Ambon', 'Barrow', 'João Pessoa', 'Konye-Urgench', 'Naha', 'Port Louis', 'Recife'];
    const cities = catalogue.cities as unknown as HistoricalCity[];
    const without = PEOPLE_YEARS.flatMap((year) => cities.filter((c) => cityPopulation(c, year) > 0 && !hadCrops(c.lon, c.lat, year)).map((c) => c.name));
    expect([...new Set(without)].filter((name) => !KNOWN.includes(name))).toEqual([]);
  });
});

const PACE_M_PER_S = 1.2;
const SEASONS = [2, 5, 8, 11].map((month) => epochHour(Date.UTC(2026, month, 21, 12)));
const LATITUDES = [-55, 0, 52, 70];
const SEEDS = 8;
/** Every ten minutes of a day. */
const HOURS = Array.from({ length: 144 }, (_, i) => i / 6);

/** The day cut where the plan turns, read off the plan's numbers: each stretch is [what, from, to). */
function stretches({ wake, bed, from, to, away }: DayPlan): [string, number, number][] {
  const night: [string, number, number] = ['asleep', bed, wake + 24];
  if (!away) return [['hearth', wake, bed], night];
  const walk = away.kind === 'trip' ? away.dist / PACE_M_PER_S / 3600 : 0;
  const out: [string, number, number][] =
    away.kind === 'play' ? [['playing', from, to]] : [['out', from, from + walk], ['there', from + walk, to - walk], ['back', to - walk, to]];
  return [['hearth', wake, from], ...out, ['hearth', to, bed], night];
}

describe('every hour', () => {
  it('has exactly one thing to do, with no gap or overlap in the day, for every kind of person', () => {
    const broken: string[] = [];
    const made = new Set<TripKind>();
    for (const [name, person] of kinds) {
      for (let s = 0; s < SEEDS; s++) {
        for (const lat of LATITUDES) {
          for (const epoch of SEASONS) {
            const p = { ...person, gait: (s + 0.5) / SEEDS, position: [0, lat] as [number, number] };
            const plan = planDay(p, epoch);
            if (plan.away?.kind === 'trip') made.add(plan.away.trip);
            const day = stretches(plan);
            const where = `${name} seed ${s} at ${lat}° epoch ${epoch}`;
            if (plan.wake < 0 || plan.wake >= 24 || day.some(([, a, b]) => b < a)) broken.push(`out of order: ${where}`);
            for (const hour of HOURS) {
              const u = hour < plan.wake ? hour + 24 : hour;
              const claims = day.filter(([, a, b]) => u >= a && u < b);
              const state = stateAt(plan, hour);
              const is = state.activity === 'trip' ? state.leg : state.activity;
              if (claims.length !== 1 || claims[0][0] !== is) broken.push(`${hour} h is ${is}, claimed by ${claims.map((c) => c[0])}: ${where}`);
              else if (/undefined|NaN/.test(describeState(p, state, hour))) broken.push(`no words at ${hour} h: ${where}`);
            }
          }
        }
      }
    }
    expect(broken.slice(0, 5)).toEqual([]);
    // The walk reached every trip there is.
    expect([...made].sort()).toEqual(Object.keys(TRIPS).sort());
  });

  it('picks at most one trip from every row of the table: no trip twice, shares within a whole day', () => {
    const broken = Object.entries(DAYS_BY_WAY).flatMap(([way, { elder, roles, otherwise }]) =>
      Object.entries({ elder, ...roles, otherwise }).flatMap(([role, row]) =>
        Object.entries(row).flatMap(([sex, odds]) => {
          const total = odds.reduce((sum, [, share]) => sum + share, 0);
          const fine = total <= 1 && odds.every(([, share]) => share > 0) && new Set(odds.map(([trip]) => trip)).size === odds.length;
          return fine ? [] : [`${way} ${role} ${sex}: ${total}`];
        }),
      ),
    );
    expect(broken).toEqual([]);
  });
});
