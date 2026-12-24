import { SRC } from './sources';
import type { Source, Status } from './types';

// ---- the numbers ---------------------------------------------------------------------------------------------------
/** A number the table rests on: what it means, its unit, and where it comes from (or that it is our choice). */
export type Figure = { value: number; unit: string; status: Status; basis: string; sources: Source[] };
const fig = (value: number, unit: string, status: Status, basis: string, ...sources: Source[]): Figure => ({ value, unit, status, basis, sources });

export const FIGURES = {
  tableFloor: fig(-200_000, 'year', 'unverified', "Floor of the table: older than the app's oldest year (100,000 BCE, lib/time.ts). A bound, not a dated claim."),
  tableCeiling: fig(3000, 'year', 'unverified', "Ceiling of the table: past the last year the app shows (2025 CE, lib/time.ts). A bound, not a claim."),
  clothingOldest: fig(
    -170_000,
    'year',
    'checked',
    'Clothing lice diverged from head lice at least 83 ka and possibly as early as 170 ka (Toups 2011, abstract). The draped rows start at the early end of that range, so every year the slider shows (from 100,000 BCE) has clothing; the 83 ka late end means the first 17,000 slider years are drawn from the possible, not the certain, range.',
    SRC.toups,
  ),
  fittedClothing: fig(
    -40_000,
    'year',
    'checked',
    'Fitted, sewn clothing for modern humans in cold Eurasia: the oldest eyed bone needles in Eurasia are 37-40 ka and go with modern humans (Collard 2016, Introduction); Upper Palaeolithic modern humans wore more sophisticated clothing than Neanderthals (Wales 2012, abstract). The boundary is the round 40 ka, the early end of the needles. Before it the table draws draped hides.',
    SRC.collard,
    SRC.wales,
  ),
  lateForagers: fig(-6000, 'year', 'unverified', 'Chosen split between early and late foragers in mild climates. No source read gives it.'),
  firstFarming: fig(
    -10_000,
    'year',
    'unverified',
    "Round figure for the start of farming and herding, the same as HYDE's first year (HYDE_MIN, lib/time.ts). Not a dated claim: the oldest dated woven garment read is 3482-3102 BC (Tarkhan).",
    SRC.tarkhan,
  ),
  woolFarmers: fig(
    -2000,
    'year',
    'unverified',
    "Chosen boundary after which farmers' clothes are drawn as wool. Wool garments are attested in Denmark by about 3,400 years ago (Egtved, Frei 2015, abstract); no source read dates the spread of wool elsewhere.",
    SRC.egtved,
  ),
  firstTowns: fig(
    -4000,
    'year',
    'unverified',
    "Chosen start of the town rows: a round figure for the first cities of the Uruk period, from a general reading. Town people before it, and wherever no town row matches, wear the farmers' row for the place.",
  ),
  lastHydeYear: fig(1900, 'year', 'unverified', "End of the rows that follow a region's history: the last HYDE year (lib/constants.ts). Later years take the generic farmer rows. A cap set by the app's data, not by a source."),
  coldLatitude: fig(
    50,
    'degrees latitude',
    'unverified',
    "Latitude as a stand-in for a cold climate, as lib/footwear.ts does (it uses 40). Wales 2012 predicts clothing coverage from the coldest month's mean temperature, wind and rainfall, not from latitude, and gives no latitude cutoff.",
    SRC.wales,
  ),
  glacialColdLatitude: fig(40, 'degrees latitude', 'unverified', 'Colder cutoff while the last glacial lasted: 40 N or S is cold before glacialEnd. A chosen number; it matches the 40 footwear.ts uses, not a source.'),
  glacialEnd: fig(-10_000, 'year', 'unverified', "Round figure for the end of the last glacial, the same as HYDE's first year (HYDE_MIN, lib/time.ts). A chosen number."),
  hotLatitude: fig(23, 'degrees latitude', 'unverified', "Rounded edge of the tropics (23.4 N and S). An astronomical definition, not a finding of the clothing literature; footwear.ts uses 15."),
  smallChildAge: fig(5, 'years', 'unverified', 'Children under this age in the warmth are drawn nearly bare. A chosen age from a general reading of ethnography; no source read gives it.'),
} satisfies Record<string, Figure>;

const paint = (chance: number): Figure =>
  fig(
    chance,
    'chance per person',
    'unverified',
    'A chosen frequency of ochre paint on the face. Ochred, perforated shells and pigments are attested (Hoffmann 2018, 115-120 ka; Bouzouggar 2007, beads covered in red ochre, ~82 ka: both abstracts read) but no source read gives the share of people painted.',
    SRC.hoffmann,
    SRC.bouzouggar,
  );
/** Chance of face paint where the atlas says nothing, by row. All chosen, none measured. */
export const PAINT = {
  otherHuman: paint(0.25),
  middlePalaeolithicWarm: paint(0.5),
  upperPalaeolithicMild: paint(0.2),
  upperPalaeolithicHot: paint(0.5),
  farmerHot: paint(0.15),
  tropicsBark: paint(0.3),
} satisfies Record<string, Figure>;

/** `rowFor` ranking weights: how much a more specific match beats a general one. Engine settings, not data about the past. */
export const SCORE = { otherHuman: 64, region: 16, climate: 4, way: 2, town: 8, townAsFarmer: 1 } as const;
// For a town person: a town row is worth `town` (a regional town row, 24, beats the region's climate rows, 20; a generic town
// row, 12, still yields to a region's own row for everyone, 16, as Rome's); a farmers' row only `townAsFarmer`.

export const ANY_YEAR = { from: FIGURES.tableFloor.value, to: FIGURES.tableCeiling.value };
