// Nobody does a job before it existed: one list of what people do (layers/peopleGen.ts draws the roles), what has to have reached a
// place before anyone there can do it, and where each date comes from. lib/roleFacts.test.ts walks every region and year against it.
//
// A role with no `needs` is one nothing dated holds back. `unsourced` says what would need a date and has none that has been opened
// and checked: it is left as it was, never guessed.
import { SPINDLE_FROM, potteryFrom } from './avatarWork';
import { regionOf } from './wardrobe/regions';
import { arrivedAt, keptAt, type WayWord } from './waysOfLife';

export type Need = 'crops' | 'herds' | 'flock' | 'goat' | 'milk' | 'mount' | 'pottery' | 'spindle';

type NeedSpec = {
  had: (lon: number, lat: number, year: number) => boolean;
  /** Where the date comes from. */
  from: string;
};

const FOOD_CLAIMS = 'the dated, cited claims of the food model (footstep-generator/food), 1° cells';

export const NEEDS: Record<Need, NeedSpec> = {
  crops: { had: (lon, lat, year) => arrivedAt(lon, lat, year).crops, from: `waysOfLife.ts arrivedAt: ${FOOD_CLAIMS}` },
  herds: { had: (lon, lat, year) => arrivedAt(lon, lat, year).herds, from: `waysOfLife.ts arrivedAt: ${FOOD_CLAIMS}` },
  flock: {
    had: (lon, lat, year) => keptAt(lon, lat, year).flock,
    from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for sheep; where they have no sheep claim, goats, then cattle`,
  },
  // Not a role's need: the goat drawn beside "Herder" (layers/personCard.ts).
  goat: { had: (lon, lat, year) => keptAt(lon, lat, year).goat, from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for goats; where they have no goat claim, sheep, then cattle` },
  milk: {
    had: (lon, lat, year) => keptAt(lon, lat, year).milk,
    from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for every herd animal but the llama (D-PLACE Ethnographic Atlas EA041: the Inca did not milk their camelids)`,
  },
  mount: { had: (lon, lat, year) => keptAt(lon, lat, year).mount, from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for horses, donkeys, camels and reindeer` },
  pottery: { had: (lon, lat, year) => year >= potteryFrom(regionOf(lat, lon)), from: 'avatarWork.ts potteryFrom, by region' },
  spindle: { had: (_lon, _lat, year) => year >= SPINDLE_FROM, from: 'avatarWork.ts SPINDLE_FROM (a rounded modelling choice)' },
};

type RoleFact = { needs?: readonly Need[]; unsourced?: string };

export const ROLES: Readonly<Record<string, RoleFact>> = {
  'young child': {},
  child: { unsourced: 'the basket in hand' },
  elder: {},
  forager: { unsourced: 'the basket in hand' },
  gatherer: { unsourced: 'the basket in hand' },
  hunter: {},
  toolmaker: {},
  'fire-keeper': {},
  fisher: { unsourced: 'the harpoon in hand' },
  herder: { needs: ['herds'] },
  shepherd: { needs: ['flock'], unsourced: 'sheep, where the claim tables have none and goats or cattle date the flock' },
  milker: { needs: ['milk'], unsourced: 'when milking began, where an animal to milk was already kept' },
  weaver: {},
  tanner: {},
  // A village or town stands on farmed food (`hadAt`).
  farmer: { needs: ['crops'] },
  potter: { needs: ['pottery'] },
  builder: { unsourced: 'the basket in hand' },
  trader: {},
  artisan: {},
  smith: { unsourced: 'metalworking' },
  porter: {},
  'water-carrier': {},
  labourer: {},
};

/** The role given where the one drawn is not possible yet: the first of these that is. The last of each needs nothing a group of that
 * way of life can lack. */
export const INSTEAD: Readonly<Record<WayWord, readonly string[]>> = {
  forager: ['forager'],
  herder: ['herder', 'gatherer'],
  farmer: ['farmer'],
  town: ['artisan'],
};

const EVERY_NEED = Object.keys(NEEDS) as Need[];

/** What a group at a point had by a year. The map draws a village or a town only where farmed food had reached (waysOfLife.ts
 * `classifyCell`, farmer-settled islands included), so theirs is given. */
export function hadAt(lon: number, lat: number, year: number, way: WayWord): ReadonlySet<Need> {
  const had = new Set<Need>(way === 'farmer' || way === 'town' ? ['crops'] : []);
  for (const need of EVERY_NEED) if (NEEDS[need].had(lon, lat, year)) had.add(need);
  return had;
}

/** The role drawn, or, where what it needs had not arrived, the one they have instead: the same every time. */
export function roleFor(drawn: string, way: WayWord, had: ReadonlySet<Need>): string {
  const possible = (role: string) => (ROLES[role]?.needs ?? []).every((need) => had.has(need));
  return possible(drawn) ? drawn : (INSTEAD[way].find(possible) ?? drawn);
}
