// What people do through the day, as facts: who does what, when, what must have reached the place first, and on whose say.
// Rows only; lib/routine.ts picks from them. Change a number here and `lib/routine.pin.test.ts` shows whose day moved.
//
// WHEN AND WHERE. No row depends on the slider's year or on the place by name. A person's way of life carries both: the map
// only draws a village or town where crops had arrived, and a herding camp where herd animals had (lib/waysOfLife.ts).
// `needs` says what a trip takes from that; lib/routineEras.test.ts checks every era against it.
import type { WayWord } from './waysOfLife';

// --- sources ----------------------------------------------------------------------------------------

/** How sure a figure is: `read`, `secondary` and `recalled` as in footstep-generator/anthropology/time_use.yaml; a `hedge`
 * sits between sources; `assumed` has none; `imagined` is invented for the picture. */
type Check = 'read' | 'secondary' | 'recalled' | 'hedge' | 'assumed' | 'imagined';

export const SOURCES = {
  foragerHours: {
    check: 'secondary',
    says: "Lee 1979; Hawkes, O'Connell & Blurton Jones 1997 Curr Anthropol 38:551, doi:10.1086/204646 (neither opened; only the Agta end, 2.7-3.6 h, was read).",
  },
  farmerHours: {
    check: 'read',
    says: "Dyble et al. 2019 Nat Hum Behav 3:792, doi:10.1038/s41562-019-0614-6, Fig. 2b: the Agta camps that farm most (the paper's share of daylight x 12 h).",
  },
  daysOut: {
    check: 'hedge',
    says: 'Lee has ~2.5 working days in 7 (!Kung), the Hadza go out most days; ADULT_GO sits between the two. Not a finding.',
  },
  awake: {
    check: 'read',
    says: '24 h minus the 6.9-8.5 h sleep period Yetish et al. 2015 Curr Biol 25:2862, doi:10.1016/j.cub.2015.09.046 report for Hadza, San, Tsimane (time_use.yaml human_baseline).',
  },
  wakeBeforeSunrise: {
    check: 'assumed',
    says: 'Yetish et al. 2015 say people usually woke before sunrise (read); the half hour is our assumption.',
  },
  divisionOfLabour: {
    check: 'recalled',
    says:
      'Hunting mostly male, gathering and water and fuel mostly female, herding mostly male: Murdock & Provost 1973 (Ethnology 12:203) and the SCCS (D-PLACE), not opened. ' +
      'Odds that tilt a role, never a rule (roles are drawn without sex in peopleGen.ts, so a "hunter" can be a woman). time_use.yaml splits no figure by sex.',
  },
  herding: { check: 'assumed', says: 'time_use.yaml has no herding figure (its `gap`): herd trips of 6-9 h are an assumption.' },
  assumed: {
    check: 'assumed',
    says:
      'Trip distances (one way), chore lengths, hours of leaving, the walking pace, sleep of children and elders, the limits on getting home, ' +
      'and the shares of days out of farmers and herders, for which no source was given.',
  },
  towns: {
    check: 'imagined',
    says:
      'No time-use study of a pre-modern town is in time_use.yaml: the trips, their odds and hours are imagined. Farmers keep the farming hours. ' +
      'More town adults go out on a given day than in a camp (traders, porters and water carriers most days): a guess about busy streets, not a finding.',
  },
} as const satisfies Record<string, { check: Check; says: string }>;

export type SourceId = keyof typeof SOURCES;

// --- when people sleep and get home -----------------------------------------------------------------

/** time_use.yaml human_baseline.awake_hours `range` (`SOURCES.awake`). */
export const AWAKE_HOURS = [15.5, 17.1] as const;

/** People wake about this long before the sunrise they keep, hours (`SOURCES.wakeBeforeSunrise`). The hearths rekindle by it. */
export const WAKE_BEFORE_SUNRISE_H = 0.5;

/** How far waking strays, hours, full width: by the person (early and late risers) and from day to day (assumed). */
export const WAKE_SPREAD_H = { person: 1.5, day: 0.5 } as const;
/** How far one night's sleep strays from the person's need, hours, full width (assumed). */
export const SLEEP_SPREAD_H = 0.5;

/** A trip ends by this long before bed or this long after sunset, whichever is first, hours (assumed). */
export const HOME_BY = { beforeBedH: 0.75, afterSunsetH: 0.75 } as const;
/** A trip with less than this at its far end is not made, hours (assumed). */
export const LEAST_THERE_H = 0.25;

/** Children play nearby from a while after waking until the evening meal, hours (assumed). */
export const CHILD_PLAY = { afterWakeH: 0.75, beforeBedH: 1.5 } as const;

/** A stage of life (the ages are lib/ageBands.ts's): the extra sleep over an adult's, hours, and what fills the day (assumed). */
export type Stage = 'infant' | 'child' | 'adult' | 'elder';
export const STAGES: Record<Stage, { sleepMoreH: number; day: 'home' | 'play' | 'trips' }> = {
  infant: { sleepMoreH: 3, day: 'home' },
  child: { sleepMoreH: 1.5, day: 'play' },
  adult: { sleepMoreH: 0, day: 'trips' },
  elder: { sleepMoreH: -0.5, day: 'trips' },
};

// --- trips ------------------------------------------------------------------------------------------

export type TripKind =
  | 'gathering'
  | 'hunting'
  | 'fishing'
  | 'fetching water and wood'
  | 'working the fields'
  | 'herding'
  | 'visiting another camp'
  // Towns only: trips along the person's lane.
  | 'working at the market'
  | 'going to market'
  | 'fetching water'
  | 'visiting neighbours';

/** What must have reached a place before anyone there makes the trip: any crop, any herd animal, or towns themselves. */
export type Need = 'crops' | 'herds' | 'town';

type TripSpec = {
  /** One way, kilometres (uniform). */
  km: readonly [number, number];
  /** Time away from camp, walking included, hours (uniform). The food-getting kinds take time_use.yaml's range. */
  hours: readonly [number, number];
  /** Hours after waking that the trip starts (uniform). */
  leave: readonly [number, number];
  /** What the person is doing there, on the way, and on the way back. */
  doing: string;
  going: string;
  returning: string;
  needs?: Need;
  /** How a town person's lane carries the trip; unset goes as a visit to the neighbours does. */
  lane?: 'market' | 'fields' | 'water';
  /** What they are doing where the trip ends in the town's market. */
  atMarket?: string;
  sources: readonly SourceId[];
};

/** time_use.yaml food_getting `range`, hours a day: foraging, and farming (the Agta camps that farm most). */
export const FOOD_GETTING_HOURS = { foraging: [2.2, 6.0], farming: [4.0, 4.7] } as const;

const foraging = { hours: FOOD_GETTING_HOURS.foraging, sources: ['foragerHours', 'assumed'] } as const;

export const TRIPS: Record<TripKind, TripSpec> = {
  gathering: { ...foraging, km: [1, 4], leave: [1, 2.5], doing: 'gathering', going: 'walking out to gather', returning: 'walking back from gathering' },
  hunting: { ...foraging, km: [2, 8], leave: [1, 2.5], doing: 'hunting', going: 'setting out to hunt', returning: 'walking back from hunting' },
  fishing: { ...foraging, km: [0.3, 2], leave: [1, 3], doing: 'fishing', going: 'walking out to fish', returning: 'walking back from fishing' },
  'fetching water and wood': {
    km: [0.2, 1.5], hours: [0.5, 1.5], leave: [1.5, 9], sources: ['assumed'],
    doing: 'fetching water and wood', going: 'going for water and wood', returning: 'walking back from fetching water and wood',
  },
  'working the fields': {
    km: [0.3, 2], hours: FOOD_GETTING_HOURS.farming, leave: [0.75, 1.75], needs: 'crops', lane: 'fields', sources: ['farmerHours', 'assumed'],
    doing: 'working the fields', going: 'walking out to the fields', returning: 'walking back from the fields',
  },
  herding: {
    km: [1, 5], hours: [6, 9], leave: [0.5, 1.5], needs: 'herds', sources: ['herding', 'assumed'],
    doing: 'herding', going: 'driving the herd out', returning: 'walking back from herding',
  },
  'visiting another camp': {
    km: [3, 15], hours: [3, 7], leave: [1.5, 3], sources: ['assumed'],
    doing: 'visiting another camp', going: 'travelling to another camp', returning: 'walking back from another camp',
  },
  // Towns. On a lane the distance comes from where they live (`laneTrip`, lib/routine.ts); `km` is used only past the town's
  // edge (water), or for a town person with no lane.
  'working at the market': {
    km: [0.2, 1.5], hours: [6, 9.5], leave: [0.75, 1.75], needs: 'town', lane: 'market', sources: ['towns'],
    doing: 'working at the market', going: 'walking to the market', returning: 'walking back from the market', atMarket: 'working at the market',
  },
  'going to market': {
    km: [0.2, 1.5], hours: [1, 3], leave: [1, 6], needs: 'town', lane: 'market', sources: ['towns'],
    doing: 'at the market', going: 'walking to the market', returning: 'walking back from the market', atMarket: 'at the market',
  },
  'fetching water': {
    km: [0.1, 0.6], hours: [0.5, 1.5], leave: [0.5, 9], needs: 'town', lane: 'water', sources: ['towns'],
    doing: 'fetching water', going: 'going for water', returning: 'carrying water home', atMarket: 'drawing water at the market well',
  },
  'visiting neighbours': {
    km: [0.05, 0.6], hours: [1, 3], leave: [2, 9], needs: 'town', sources: ['towns'],
    doing: 'visiting neighbours', going: 'walking to see neighbours', returning: 'walking back from the neighbours',
  },
};

// --- how a town's lane carries a trip (all imagined, `SOURCES.towns`) --------------------------------

/** How far past the town's edge a town farmer's fields lie, km (the lanes run 400 m into the fields, lib/townPlan.ts). */
export const TOWN_FIELDS_KM = [0.2, 1.5] as const;
/** How far in from their lane's mouth a market trip ends, as a share of the square's half side: never past the middle, so the
 * square's people stand all over it and not in one heap (2026-12-19 review). */
export const MARKET_WAY_IN = { least: 0.1, span: 0.85 } as const;
/** The share of water trips that go in to the market's well; the rest go out past the edge to a river or spring. */
export const WELL_SHARE = 0.5;
/** The share of visits that go in along the lane; the rest go out. */
export const VISIT_IN_SHARE = 0.5;
/** A neighbour is at least this far, metres. */
export const NEAREST_NEIGHBOUR_M = 20;

// --- who goes out -----------------------------------------------------------------------------------

/** A day's trip and the share of days it is made. */
export type TripShare = readonly [trip: TripKind, share: number];
/** One day's choices: at most one is made, and the rest of the days (1 minus the sum) are at home. One roll walks the row in
 * order, so moving a line moves people's days. */
export type DayOdds = readonly TripShare[];
export type BySex = { female: DayOdds; male: DayOdds };

export type WayDays = {
  /** Every elder of this way, whatever their role. */
  elder: BySex;
  /** Adults by role (layers/peopleGen.ts draws the roles). */
  roles: Readonly<Record<string, BySex>>;
  /** Adults of any other role. */
  otherwise: BySex;
  sources: readonly SourceId[];
};

/** Lee's ~0.35 (2.5 working days in 7) to the Hadza's near-daily (`SOURCES.daysOut`). */
const ADULT_GO = 0.6;

const visit: TripShare = ['visiting another camp', 0.04];
const neighbours: TripShare = ['visiting neighbours', 0.05];
const chores = (share: number): TripShare => ['fetching water and wood', share];
const water = (share: number): TripShare => ['fetching water', share];
const bySex = (female: DayOdds, male: DayOdds): BySex => ({ female, male });
const either = (odds: DayOdds): BySex => bySex(odds, odds);

/** Elders stay near home: water and wood, outside towns. */
const CAMP_ELDERS = either([chores(0.25)]);

const HERDING = bySex([['herding', 0.85], visit, chores(0.05)], [['herding', 0.85], visit, chores(0.02)]);

export const DAYS_BY_WAY: Record<WayWord, WayDays> = {
  forager: {
    sources: ['daysOut', 'divisionOfLabour'],
    elder: CAMP_ELDERS,
    roles: {
      hunter: bySex(
        [['hunting', 0.1], ['gathering', ADULT_GO * 0.75], visit, chores(0.12)],
        [['hunting', ADULT_GO], ['gathering', 0.05], visit, chores(0.05)],
      ),
      fisher: bySex([['fishing', ADULT_GO], visit, chores(0.12)], [['fishing', ADULT_GO], visit, chores(0.08)]),
      toolmaker: bySex([visit, chores(0.2)], [visit, chores(0.15)]),
      'fire-keeper': bySex([visit, chores(0.2)], [visit, chores(0.15)]),
    },
    // Gatherers and foragers.
    otherwise: bySex(
      [['gathering', ADULT_GO], ['hunting', 0.03], visit, chores(0.15)],
      [['hunting', ADULT_GO * 0.5], ['gathering', ADULT_GO * 0.4], visit, chores(0.1)],
    ),
  },
  farmer: {
    sources: ['assumed', 'divisionOfLabour'],
    elder: CAMP_ELDERS,
    roles: {
      farmer: bySex([['working the fields', 0.7], visit, chores(0.2)], [['working the fields', 0.8], visit, chores(0.1)]),
      herder: bySex([['herding', 0.75], visit, chores(0.1)], [['herding', 0.75], visit, chores(0.05)]),
    },
    // Potters, weavers and builders work at home and help in the fields now and then.
    otherwise: bySex([['working the fields', 0.2], visit, chores(0.3)], [['working the fields', 0.2], visit, chores(0.1)]),
  },
  herder: {
    sources: ['assumed', 'divisionOfLabour'],
    elder: CAMP_ELDERS,
    roles: { herder: HERDING, shepherd: HERDING },
    // Milkers, weavers and tanners.
    otherwise: bySex([visit, chores(0.3)], [visit, chores(0.1)]),
  },
  // Busier than a camp: traders, porters and water carriers go out most days, farmers walk out to their fields, the makers go
  // to market now and then.
  town: {
    sources: ['towns'],
    elder: bySex(
      [['going to market', 0.3], ['visiting neighbours', 0.15], water(0.1)],
      [['going to market', 0.3], ['visiting neighbours', 0.15], water(0.05)],
    ),
    roles: {
      trader: bySex([['working at the market', 0.85], neighbours, water(0.05)], [['working at the market', 0.85], neighbours, water(0.02)]),
      porter: bySex(
        [['working at the market', 0.7], ['working the fields', 0.1], neighbours, water(0.1)],
        [['working at the market', 0.7], ['working the fields', 0.1], neighbours, water(0.05)],
      ),
      farmer: bySex(
        [['working the fields', 0.7], ['going to market', 0.08], neighbours, water(0.1)],
        [['working the fields', 0.8], ['going to market', 0.08], neighbours, water(0.03)],
      ),
      labourer: bySex(
        [['working the fields', 0.4], ['working at the market', 0.3], neighbours, water(0.1)],
        [['working the fields', 0.4], ['working at the market', 0.3], neighbours, water(0.05)],
      ),
      'water-carrier': either([['fetching water', 0.85], ['going to market', 0.05], neighbours]),
    },
    // Artisans, potters, weavers and smiths work at home and sell at the market now and then.
    otherwise: bySex([['going to market', 0.35], neighbours, water(0.25)], [['going to market', 0.35], neighbours, water(0.05)]),
  },
};

// --- words ------------------------------------------------------------------------------------------

/** What is said instead where no animal to ride or harness had reached the camp (lib/roleFacts.ts `mount`), in the same place in
 * the list, so nobody else's words move. */
export const WITHOUT_MOUNT: Readonly<Record<string, string>> = { 'mending tack': 'mending ropes' };

/** What people of each way call home: asleep in the …, and about 2 km from …. */
export const HOME_WORDS: Record<WayWord, { in: string; from: string }> = {
  forager: { in: 'camp', from: 'camp' },
  farmer: { in: 'village', from: 'the village' },
  herder: { in: 'camp', from: 'camp' },
  town: { in: 'town', from: 'home' },
};

/** At the hearth (imagined). An infant and an elder have their own; an adult or child, their role's and their way's. */
export const HEARTH_WORDS: {
  infant: readonly string[];
  elder: readonly string[];
  byRole: Readonly<Record<string, readonly string[]>>;
  byWay: Record<WayWord, readonly string[]>;
} = {
  infant: ['with their family'],
  elder: ['resting', 'talking', 'minding the fire'],
  byRole: {
    trader: ['sorting wares', 'counting stock'],
    artisan: ['at their craft'],
    smith: ['working the forge'],
    porter: ['mending a pack frame'],
    'water-carrier': ['filling the water jars'],
    labourer: ['mending a wall'],
    toolmaker: ['making tools', 'knapping stone', 'mending a spear'],
    'fire-keeper': ['tending the fire'],
    potter: ['shaping clay', 'firing pots'],
    weaver: ['weaving'],
    tanner: ['working hides'],
    builder: ['mending a wall', 'building'],
    milker: ['milking', 'making cheese'],
  },
  byWay: {
    forager: ['cooking', 'eating', 'talking', 'sharing food', 'resting'],
    farmer: ['cooking', 'grinding grain', 'eating', 'talking', 'mending tools', 'resting'],
    herder: ['cooking', 'eating', 'talking', 'mending tack', 'resting'],
    town: ['cooking', 'grinding grain', 'eating', 'talking', 'sweeping the yard', 'resting'],
  },
};
