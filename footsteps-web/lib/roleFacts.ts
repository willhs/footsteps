// Nobody does a job before it existed, and nothing is drawn before it was there: one list of what people do (layers/peopleGen.ts
// draws the roles) and of the materials drawn on and around them, what has to have reached a place first, and where each date comes
// from. lib/routineEras.test.ts and lib/thingEras.test.ts walk every region and year against it.
//
// A role with no `needs` is one nothing dated holds back. `unsourced` says what would need a date and has none that has been opened
// and checked: it is left as it was, never guessed.
import { SPINDLE_FROM, potteryFrom } from './avatarWork';
import type { MaterialId } from './dwellings';
import { regionOf } from './wardrobe/regions';
import type { Material } from './wardrobe/types';
import { arrivedAt, keptAt, type WayWord } from './waysOfLife';

export type Need = 'crops' | 'herds' | 'flock' | 'goat' | 'milk' | 'mount' | 'pottery' | 'spindle' | 'wool' | 'goat-hair' | 'old-world';

type NeedSpec = {
  had: (lon: number, lat: number, year: number) => boolean;
  /** Where the date comes from. */
  from: string;
};

const FOOD_CLAIMS = 'the dated, cited claims of the food model (footstep-generator/food), 1° cells';

/** From this year no material is held back. The claim tables round a first animal up to the next century (New Zealand's cattle of
 * 1814 become 1900), and settlers wore wool and linen there before that. */
const SETTLERS_FROM = 1800;
/** A year after every claim in the tables: an animal not there by now has no claim in that cell at all. */
const AFTER_EVERY_CLAIM = 1900;

/** The Americas, the Pacific and Australia, reached from the Old World by sea (rough lines: west of 30° W, the Pacific east of
 * 150° E, and Australia). */
export function beyondOldWorld(lon: number, lat: number): boolean {
  return lon < -30 || (lon >= 150 && lat < 50) || (lon >= 112 && lat < -10.7);
}

/** Cloth from an animal's coat: had once the animal had reached the cell. Where the claim tables never date one, a cell of the Old
 * World is left as it was: that is a gap in the tables, not a sign there were none. */
const fromCoat = (animal: 'wool' | 'goat') => (lon: number, lat: number, year: number) =>
  year >= SETTLERS_FROM || keptAt(lon, lat, year)[animal] || (!beyondOldWorld(lon, lat) && !keptAt(lon, lat, AFTER_EVERY_CLAIM)[animal]);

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
  wool: {
    had: fromCoat('wool'),
    from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for sheep and llamas; where they have neither claim, goats, then cattle, then horses, donkeys and camels`,
  },
  'goat-hair': { had: fromCoat('goat'), from: `waysOfLife.ts keptAt: ${FOOD_CLAIMS}, for goats; where they have no goat claim, sheep, then cattle` },
  // What came to the Americas, the Pacific and Australia only with people from the Old World: flax (linen) and stitched leather shoes.
  'old-world': {
    had: (lon, lat, year) => year >= SETTLERS_FROM || !beyondOldWorld(lon, lat) || keptAt(lon, lat, year).flock,
    from:
      'Flax and its wild parent are Old World plants (Milla 2020, Global Ecology and Biogeography 29:606-614, ' +
      'https://doi.org/10.1111/geb.13057; its data file at github.com/rubenmilla/Crop_Origins_Phylo read 31/12/2026). ' +
      'Stitched shoes: lib/footwear.ts (van Driel-Murray 2001, Roman Europe). Arrival: the first Old World sheep, goats or cattle there (' +
      `${FOOD_CLAIMS}).`,
  },
};

/** What a drawn material needs before anyone there can have it (clothes: lib/wardrobe/choose.ts; roofs and tents:
 * lib/dwellings.ts). Hide, fur, bark, plant fibre, wood, mud, stone and the like need nothing. Cotton, tile and slate have no
 * date that has been opened and checked, so they are left as they were; silk is only drawn long after its earliest find. */
const MATERIAL_NEEDS: Partial<Record<Material | MaterialId, Need>> = { wool: 'wool', felt: 'wool', linen: 'old-world', hair: 'goat-hair' };

export function canHave(material: Material | MaterialId, lon: number, lat: number, year: number): boolean {
  const need = MATERIAL_NEEDS[material];
  return !need || NEEDS[need].had(lon, lat, year);
}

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
