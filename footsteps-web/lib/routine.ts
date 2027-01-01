// A daily routine for each person at street zoom: asleep, at the hearth, playing, or away on a trip
// (gathering, hunting, fishing, fields, herding, a chore, a visit). On by default, ?routine=0 off.
//
// WHAT IS MEASURED, WHAT IS IMAGINED. The *pattern* is modelled from studies of living and recorded
// small-scale societies; *this person's day* is imagined: which trip, how far, when, are drawn from
// a seed that is the person's spot (as the gait is: ids shift as the view changes, a spot does not).
// The screen and the person card say so. Nothing here is a finding about the past (the studies are
// 19th-21st century people, and the slider's year has no date: the routine runs on today's sun clock).
//
// FACTS AND PICKING. Who does what, when, what must have arrived first and on whose say are rows in
// lib/routineFacts.ts (routine.test.ts reads deploy/budgie/api/time_use.json and fails if the hours
// drift from it). This file only picks from them: small functions of a person, the sun and seeded draws.
//
// TOWNS (a glow cell or a named city, layers/peopleGen.ts): every trip runs along the person's own lane
// (lib/townPlan.ts, imagined): in to the market (they stand there while there), out past the town's edge
// to the fields, to water (the market's well or out past the edge), or to neighbours along the lane.
//
// THE SHAPE. A person's day is a `DayPlan` (a sleep window and at most one `away` spell). `stateAt`
// reads it at a local sun hour and gives a `State`. The footprint shader runs the same maths
// (GLSL `gait` in components/footsteps/layers/PeopleLayer.ts) from the plan's numbers as attributes and the
// sun hour as a uniform. KEEP IN SYNC: change one, change the other; lib/routine.test.ts and
// lib/gait.test.ts pin values.
//
// ONE OWNER. Ask here when a trip's legs turn (`legTimes`) and what a person is doing now (`stateOf`); when
// people wake is lib/routineFacts.ts's (`WAKE_BEFORE_SUNRISE_H`), ages are lib/ageBands.ts's.
// lib/guards/routineRules.test.ts holds it.
import { wayWord } from '@/components/footsteps/layers/units';
import { isChild, isElder, isInfant } from './ageBands';
import { walkDistance } from './estimate';
import { rng } from './rng';
import {
  AWAKE_HOURS,
  CHILD_PLAY,
  DAYS_BY_WAY,
  HEARTH_WORDS,
  HOME_BY,
  HOME_WORDS,
  LEAST_THERE_H,
  MARKET_WAY_IN,
  NEAREST_NEIGHBOUR_M,
  SLEEP_SPREAD_H,
  STAGES,
  TOWN_FIELDS_KM,
  TRIPS,
  VISIT_IN_SHARE,
  WAKE_BEFORE_SUNRISE_H,
  WAKE_SPREAD_H,
  WELL_SHARE,
  WITHOUT_MOUNT,
  type DayOdds,
  type Stage,
  type TripKind,
} from './routineFacts';
import { keptSunrise, localHourAt, sunPosition } from './sunTime';
import type { LaneHome } from './townPlan';
import type { WayWord } from './waysOfLife';

/** Walking pace on a trip, metres a second (assumed; the shader has the same number). */
export const WALK_MS = 1.2;

/** What the routine needs to know about a person (a `Person` from layers/peopleGen.ts has all of it). */
export type RoutineSubject = {
  /** Hash of their spot (lib/gait.ts `gaitSeed`): the seed. */
  gait: number;
  age: number;
  female: boolean;
  role: string;
  groupKind: number;
  position: readonly [number, number];
  /** A town person's lane (lib/townPlan.ts `laneHomeOf`): their trips run along it. */
  lane?: LaneHome;
  /** No animal to ride or harness had reached their camp. */
  noMount?: true;
};

/** Time away from the hearth. Trips and play both fill the plan's `from`..`to` window. */
type Away =
  | { kind: 'play' }
  | { kind: 'trip'; trip: TripKind; /** metres, one way */ dist: number; /** radians anticlockwise from east */ bearing: number };

/** A person's day. Hours are local sun hours. `wake` is in [0, 24); `bed` is in (wake, wake + 24) and may
 * pass 24; `from` and `to` are in the same frame (wake to wake + 24). */
export type DayPlan = {
  wake: number;
  bed: number;
  from: number;
  to: number;
  away: Away | null;
  /** Longitude / 15: hours the local sun clock runs ahead of UTC. */
  lonHours: number;
};

type Leg = 'out' | 'there' | 'back';

export type State =
  | { activity: 'asleep' }
  | { activity: 'hearth' }
  | { activity: 'playing' }
  | {
      activity: 'trip';
      trip: TripKind;
      leg: Leg;
      /** Metres from camp now. */
      distance: number;
      /** Seconds walked on this leg (0 when `there`). */
      legSeconds: number;
      dist: number;
      bearing: number;
    };

// --- seeded randomness -----------------------------------------------------------------------------

const hashSeed = (h: number, a: number, b: number) =>
  (Math.imul(Math.floor(h * 16_777_216) + 1, 2_654_435_761) ^ Math.imul(a + 7, 40_503) ^ Math.imul(b + 1, 69_069)) >>> 0;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const inRange = (r: readonly [number, number], u: number) => lerp(r[0], r[1], u);

// --- picking ----------------------------------------------------------------------------------------

export const stageOf = (age: number): Stage => (isInfant(age) ? 'infant' : isChild(age) ? 'child' : isElder(age) ? 'elder' : 'adult');

/** The trips a grown person chooses the day's from. */
export function oddsFor(way: WayWord, role: string, female: boolean, stage: Stage): DayOdds {
  const days = DAYS_BY_WAY[way];
  const row = stage === 'elder' ? days.elder : Object.prototype.hasOwnProperty.call(days.roles, role) ? days.roles[role] : days.otherwise;
  return female ? row.female : row.male;
}

/** The one trip a roll in [0, 1) picks from a row, or none. */
export function pickTrip(odds: DayOdds, roll: number): TripKind | null {
  let acc = 0;
  for (const [trip, share] of odds) {
    acc += share;
    if (roll < acc) return trip;
  }
  return null;
}

/** When they wake and go to bed, from the sunrise they keep and four draws in [0, 1). */
function sleepWindow(stage: Stage, sunrise: number, draw: { riser: number; morning: number; need: number; night: number }) {
  const wake = sunrise - WAKE_BEFORE_SUNRISE_H + (draw.riser * WAKE_SPREAD_H.person - WAKE_SPREAD_H.person / 2) + (draw.morning - 0.5) * WAKE_SPREAD_H.day;
  const awake = lerp(AWAKE_HOURS[0], AWAKE_HOURS[1], draw.need);
  const sleep = 24 - awake + STAGES[stage].sleepMoreH + (draw.night - 0.5) * SLEEP_SPREAD_H;
  return { wake, bed: wake + 24 - sleep };
}

/** A town trip along the person's lane, from the two draws a trip always takes (`u` for its length, `v` for its direction), so
 * a town person's plan takes the same draws as anyone's. Bearings are radians anticlockwise from east. */
export function laneTrip(trip: TripKind, lane: LaneHome, u: number, v: number): { dist: number; bearing: number } {
  const outward = lane.bearing;
  const inward = lane.bearing + Math.PI;
  const toEdge = Math.max(0, lane.edge - lane.along);
  switch (TRIPS[trip].lane) {
    case 'market':
      // Back down the lane into the market square, a seeded way in from their lane's mouth.
      return { dist: lane.along - lane.market * (MARKET_WAY_IN.least + MARKET_WAY_IN.span * u), bearing: inward };
    case 'fields':
      return { dist: toEdge + inRange(TOWN_FIELDS_KM, u) * 1000, bearing: outward };
    case 'water':
      return v < WELL_SHARE ? { dist: lane.along, bearing: inward } : { dist: toEdge + inRange(TRIPS[trip].km, u) * 1000, bearing: outward };
    default: {
      // A neighbour further in or further out along the same lane, never past the market or the town's edge.
      const want = inRange(TRIPS['visiting neighbours'].km, u) * 1000;
      const goesIn = v < VISIT_IN_SHARE;
      const room = goesIn ? lane.along - lane.market : toEdge;
      return { dist: Math.max(NEAREST_NEIGHBOUR_M, Math.min(want, room)), bearing: goesIn ? inward : outward };
    }
  }
}

/** The hours a walk of this many metres takes. */
const walkHours = (metres: number) => metres / WALK_MS / 3600;

/** When a trip is away from and back at the hearth, or null where the day has no room for it. */
function tripWindow(
  trip: TripKind,
  dist: number,
  { wake, bed }: { wake: number; bed: number },
  sunset: number,
  draw: { leave: number; away: number },
): { from: number; to: number } | null {
  const least = 2 * walkHours(dist) + LEAST_THERE_H;
  const from = wake + inRange(TRIPS[trip].leave, draw.leave);
  const away = inRange(TRIPS[trip].hours, draw.away);
  // Back by dusk or a little after, and early enough for the evening.
  const latest = Math.min(bed - HOME_BY.beforeBedH, sunset + HOME_BY.afterSunsetH);
  const to = Math.min(from + Math.max(away, least), latest);
  return to - from < least ? null : { from, to };
}

// --- the plan ---------------------------------------------------------------------------------------

/** Hours since the epoch (UTC): what the plan's day and season are keyed on. */
export const epochHour = (ms: number) => Math.floor(ms / 3_600_000);

// The sun's declination at noon on a day (days since the epoch): the season, one value for the whole local day.
let declinationMemo = { day: Number.NaN, value: 0 };
function declinationOn(day: number) {
  if (declinationMemo.day !== day) declinationMemo = { day, value: sunPosition(new Date((day * 24 + 12) * 3_600_000)).declination };
  return declinationMemo.value;
}

/** When a trip's legs turn, local sun hours in the plan's frame: out from `from` until `arrive`, there until `turnBack`,
 * then back until `to`. `dist` is the trip's, metres one way. */
export function legTimes({ from, to }: Pick<DayPlan, 'from' | 'to'>, dist: number): { arrive: number; turnBack: number } {
  const walk = walkHours(dist);
  return { arrive: from + walk, turnBack: to - walk };
}

/** The person's day on the local day containing `epoch` (hours since the epoch, UTC). Pure: the same person
 * and hour give the same plan. */
export function planDay(p: RoutineSubject, epoch: number): DayPlan {
  const [lon, lat] = p.position;
  const lonHours = lon / 15;
  const dayIndex = Math.floor((epoch + lonHours) / 24);
  // Day length sets when the sun is up (held to the days people keep, `KEPT_DAY_HOURS`).
  const sunrise = keptSunrise(lat, declinationOn(dayIndex));
  const self = rng(hashSeed(p.gait, 0, 1)); // what stays the same from day to day
  const today = rng(hashSeed(p.gait, dayIndex, 2));

  const stage = stageOf(p.age);
  const { wake, bed } = sleepWindow(stage, sunrise, { riser: self(), morning: today(), need: self(), night: today() });
  const base = { wake, bed, lonHours };
  const atHome: DayPlan = { ...base, from: wake, to: wake, away: null };

  if (STAGES[stage].day === 'home') return atHome;
  if (STAGES[stage].day === 'play') return { ...base, from: wake + CHILD_PLAY.afterWakeH, to: bed - CHILD_PLAY.beforeBedH, away: { kind: 'play' } };

  // One roll picks the day's trip (or none).
  const trip = pickTrip(oddsFor(wayWord(p.groupKind), p.role, p.female, stage), today());
  if (!trip) return atHome;

  // Two draws, length and direction, for every trip; a town person's run along their lane.
  const u = today();
  const v = today();
  const { dist, bearing } = p.lane ? laneTrip(trip, p.lane, u, v) : { dist: inRange(TRIPS[trip].km, u) * 1000, bearing: v * Math.PI * 2 };
  const window = tripWindow(trip, dist, base, 24 - sunrise, { leave: today(), away: today() });
  return window ? { ...base, ...window, away: { kind: 'trip', trip, dist, bearing } } : atHome;
}

// One plan per person per epoch, kept on the person object (no allocation per frame).
const planCache = new WeakMap<object, { epoch: number; plan: DayPlan }>();
export function planOf(p: RoutineSubject, epoch: number): DayPlan {
  const hit = planCache.get(p);
  if (hit && hit.epoch === epoch) return hit.plan;
  const plan = planDay(p, epoch);
  planCache.set(p, { epoch, plan });
  return plan;
}

const ASLEEP: State = { activity: 'asleep' };
const HEARTH: State = { activity: 'hearth' };
const PLAYING: State = { activity: 'playing' };

/** What the plan has the person doing at a local sun hour. */
export function stateAt(plan: DayPlan, localHour: number): State {
  const u = localHour < plan.wake ? localHour + 24 : localHour;
  if (u >= plan.bed) return ASLEEP;
  const away = plan.away;
  if (!away || u < plan.from || u >= plan.to) return HEARTH;
  if (away.kind === 'play') return PLAYING;
  const { trip, dist, bearing } = away;
  const { arrive, turnBack } = legTimes(plan, dist);
  if (u < arrive) {
    const legSeconds = (u - plan.from) * 3600;
    return { activity: 'trip', trip, leg: 'out', distance: Math.min(dist, legSeconds * WALK_MS), legSeconds, dist, bearing };
  }
  if (u >= turnBack) {
    const legSeconds = (u - turnBack) * 3600;
    return { activity: 'trip', trip, leg: 'back', distance: Math.max(0, dist - legSeconds * WALK_MS), legSeconds, dist, bearing };
  }
  return { activity: 'trip', trip, leg: 'there', distance: dist, legSeconds: 0, dist, bearing };
}

/** The numbers the footprint shader reads, as two vec4 attributes: [wake, bed, from, to] and
 * [dist, bearing, plays, lonHours]. */
export function planAttributes(plan: DayPlan): { day: [number, number, number, number]; trip: [number, number, number, number] } {
  const a = plan.away;
  return {
    day: [plan.wake, plan.bed, plan.from, plan.to],
    trip: [a?.kind === 'trip' ? a.dist : 0, a?.kind === 'trip' ? a.bearing : 0, a?.kind === 'play' ? 1 : 0, plan.lonHours],
  };
}

// --- words ------------------------------------------------------------------------------------------

/** What they are about at the hearth; it changes every half hour. */
function hearthWord(p: RoutineSubject, way: WayWord, localHour: number): string {
  const list = isInfant(p.age) ? HEARTH_WORDS.infant : isElder(p.age) ? HEARTH_WORDS.elder : (HEARTH_WORDS.byRole[p.role] ?? []).concat(HEARTH_WORDS.byWay[way]);
  const slot = Math.floor(localHour * 2);
  const word = list[hashSeed(p.gait, slot, 3) % list.length];
  return (p.noMount && WITHOUT_MOUNT[word]) || word;
}

/** Is a town trip's end the market (in along their lane past the square's edge)? */
function atMarket(state: Extract<State, { activity: 'trip' }>, lane: LaneHome): boolean {
  const inward = Math.cos(state.bearing - lane.bearing) < 0;
  return inward && state.dist > lane.along - lane.market;
}

function tripWords(p: RoutineSubject, way: WayWord, state: Extract<State, { activity: 'trip' }>): string {
  const spec = TRIPS[state.trip];
  const away = `about ${walkDistance(state.distance)} from ${HOME_WORDS[way].from}`;
  if (state.leg === 'out') return `${spec.going}, ${away}`;
  if (state.leg === 'back') return `${spec.returning}, ${away}`;
  // At the market (going to market, working there, water from its well) the market is where they are: no distance.
  if (way === 'town' && p.lane && spec.atMarket && atMarket(state, p.lane)) return spec.atMarket;
  return `${spec.doing}, ${away}`;
}

/** The state in words, for the person card: "gathering, about 2 km from camp". Lower case, no full stop. */
export function describeState(p: RoutineSubject, state: State, localHour: number): string {
  const way = wayWord(p.groupKind);
  switch (state.activity) {
    case 'asleep':
      return `asleep in the ${HOME_WORDS[way].in}`;
    case 'playing':
      return `playing near the ${HOME_WORDS[way].in}`;
    case 'hearth':
      return `${hearthWord(p, way, localHour)} in the ${HOME_WORDS[way].in}`;
    case 'trip':
      return tripWords(p, way, state);
  }
}

/** What the person is doing at a sun-clock instant (ms since the epoch), on their own sun clock. */
export function stateOf(p: RoutineSubject, ms: number): State {
  return stateAt(planOf(p, epochHour(ms)), localHourAt(ms, p.position[0]));
}

/** What the person is doing now, in words ("mending tack in the camp"). */
export function routineNow(p: RoutineSubject, ms: number): string {
  return describeState(p, stateOf(p, ms), localHourAt(ms, p.position[0]));
}
