// Every era, hour and kind of person the map can show, walked. The eras are the years with a people image; the places are one for
// each mix of what had arrived by then; the ways of life are what the map's own classing (`waysIn`) gives there; the people are
// those `peopleForGroups` draws. A day does not read the year, so each distinct kind of person met is then walked hour by hour.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { peopleForGroups, type Person } from '@/components/footsteps/layers/peopleGen';
import { KIND_OF_WAY, UnitKind, wayWord } from '@/components/footsteps/layers/units';
import catalogue from '@/public/settlements.json';
import { potteryFrom } from './avatarWork';
import { PEOPLE_YEARS } from './constants';
import { farmerSettledCell } from './farmerIslands';
import { describeState, epochHour, oddsFor, planDay, stageOf, stateAt, type DayPlan } from './routine';
import { DAYS_BY_WAY, TRIPS, type Need, type TripKind } from './routineFacts';
import { cityPopulation, type HistoricalCity } from './settlements';
import { regionOf } from './wardrobe/regions';
import { arrivedAt, waysIn, WayOfLife, type WayOfLifeValue } from './waysOfLife';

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
];
const SETTLED = new Set(LATTICE.filter((p) => farmerSettledCell(p.cell, CELLS_ACROSS)));

const hadCrops = (lon: number, lat: number, year: number) => arrivedAt(lon, lat, year).crops || farmerSettledCell(cellAt(lon, lat).cell, CELLS_ACROSS);

/** One place for each mix of crops, herds, towns and farmer settlers that a year has. */
function placesIn(year: number) {
  const way = waysIn(year, CELLS_ACROSS);
  const mixes = new Map<string, (typeof LATTICE)[number]>();
  for (const p of LATTICE) {
    const can = arrivedAt(p.lon, p.lat, year);
    const town = way(p.cell, p.lon, p.lat, 100_000, 1, 0) === WayOfLife.Urban;
    const key = `${can.crops} ${can.herds} ${town} ${SETTLED.has(p)}`;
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

/** What a place must have had for a trip to be made there. */
const MET: Record<Need | 'pottery', (p: Person, year: number) => boolean> = {
  pottery: (p, year) => year >= potteryFrom(regionOf(p.home[1], p.home[0])),
  crops: (p, year) => hadCrops(p.home[0], p.home[1], year),
  herds: (p, year) => arrivedAt(p.home[0], p.home[1], year).herds,
  town: (p) => p.groupKind === UnitKind.Glow,
};
/** Roles that are a kind of work, and what that work needs. */
const ROLE_NEEDS: Record<string, Need | 'pottery'> = { potter: 'pottery', farmer: 'crops', herder: 'herds', shepherd: 'herds', milker: 'herds' };

const isGrown = (p: Person) => stageOf(p.age) === 'adult' || stageOf(p.age) === 'elder';
const tripsOf = (p: Person): TripKind[] => (isGrown(p) ? oddsFor(wayWord(p.groupKind), p.role, p.female, stageOf(p.age)).map(([trip]) => trip) : []);

/** The walk of every era, once: what appeared too early, and one person of each kind met. */
const early = new Set<string>();
const kinds = new Map<string, Person>();
const eraKinds = new Map<number, Set<number>>();
beforeAll(() => {
  for (const year of PEOPLE_YEARS) {
    const seen = new Set<number>();
    for (const place of placesIn(year)) {
      for (const p of peopleAt(year, place)) {
        seen.add(p.groupKind);
        kinds.set(`${wayWord(p.groupKind)} ${p.role} ${p.female ? 'f' : 'm'} ${stageOf(p.age)}`, p);
        const needs = [ROLE_NEEDS[p.role], ...tripsOf(p).map((trip) => TRIPS[trip].needs)];
        for (const need of needs) {
          if (need && !MET[need](p, year)) early.add(`${year} ${wayWord(p.groupKind)} ${p.role}: needs ${need}`);
        }
      }
    }
    eraKinds.set(year, seen);
  }
}, 120_000);

describe('every era', () => {
  it('is walked with the people it can show: bands alone in the deep past, every way of life later', () => {
    expect([...eraKinds.get(-100_000)!]).toEqual([UnitKind.Band]);
    expect([...eraKinds.get(1500)!].sort()).toEqual([UnitKind.Band, UnitKind.Village, UnitKind.Glow, UnitKind.Camp].sort());
    const roles = (way: string) => [...new Set([...kinds.keys()].filter((k) => k.startsWith(`${way} `)).map((k) => k.split(' ')[1]))];
    expect(roles('forager')).toEqual(expect.arrayContaining(['forager', 'hunter', 'gatherer', 'toolmaker', 'fire-keeper', 'fisher']));
    expect(roles('farmer')).toEqual(expect.arrayContaining(['farmer', 'herder', 'potter', 'weaver', 'builder']));
    expect(roles('herder')).toEqual(expect.arrayContaining(['herder', 'shepherd', 'milker', 'weaver', 'tanner']));
    expect(roles('town')).toEqual(expect.arrayContaining(['farmer', 'trader', 'artisan', 'potter', 'weaver', 'smith', 'porter', 'water-carrier', 'labourer']));
  });

  it('shows no work or trip before what it needs has arrived', () => {
    expect([...early]).toEqual([]);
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
