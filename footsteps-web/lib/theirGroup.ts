// The person card's "their group" block (`?theirgroup=1`, off until reviewed). docs/ops/ethnography.md "Their group".
// `?lived=1` adds belief, conflict and trade rows under the same "Recorded for" line (lib/howTheyLived.ts).
//
// Two kinds of line, kept apart:
//   - the household and the group's size are MODELLED / IMAGINED (layers/households.ts, the settlement model);
//   - the rest was RECORDED for one society, the analog the settlement model drew the group from (`Units.society`), and is
//     said as such: "recorded for the X", never as a fact about these people. The ethnographic present is not the past.
// A value D-PLACE does not have is said to be "not recorded", never guessed. Nothing here assigns work by sex.
//
// The data is `public/groups.json` (footstep-generator/anthropology/settlements.py `build_groups`): codes from D-PLACE's
// Binford (B009, B011, B013) and Ethnographic Atlas (EA012, EA031, EA033) datasets; the words for them are here.
import type { CardFact, Person } from '@/components/footsteps/layers/people';
import { WAY_OF_KIND } from '@/components/footsteps/layers/units';
import { loadDwellings, type DwellingTable } from './dwellings';
import { LOOKS } from './waysOfLife';
import { LIVED_NOTES, livedRows } from './howTheyLived';

export type GroupSociety = {
  name: string;
  year: number | null;
  region: string;
  /** Binford B011: people camping or living together when most gathered in the year. */
  campSize: number | null;
  /** Binford B009: 1 mobile, 2 sedentary. */
  mobility: number | null;
  /** Binford B013: camp moves a year. */
  moves: number | null;
  /** EA031: band of the mean local community size. */
  communitySize: number | null;
  /** EA012: where couples usually lived after marriage. */
  residence: number | null;
  /** EA033: levels of authority beyond the local community. */
  levelsAbove: number | null;
  /** How they lived (`?lived=1`, lib/howTheyLived.ts): EA034 high gods. */
  highGods?: number | null;
  /** EA112: trance and spirit possession. */
  trance?: number | null;
  /** SCCS891: fighting within the society (1 continual, 2 frequent, 3 infrequent). */
  internalWar?: number | null;
  /** SCCS893: attacked by outsiders (same codes). */
  attacked?: number | null;
  /** SCCS892: attacking outsiders (same codes). */
  attacking?: number | null;
  /** SCCS1: how much food came by trade. */
  tradeFood?: number | null;
  /** SCCS1733: markets within the local community. */
  marketWithin?: number | null;
  /** SCCS1734: markets outside the local community. */
  marketOutside?: number | null;
};

export type GroupFile = {
  version: 1;
  caveat: string;
  columns: string[];
  /** The first ten columns are "their group"; the eight after them (added for `?lived=1`) may be absent in an older file. */
  societies: [string, string, number | null, string, number | null, number | null, number | null, number | null, number | null, number | null, ...(number | null)[]][];
};

/** `societies[i]` is the society `Units.society === i` means (the dwelling table's order). */
export type GroupTable = { caveat: string; societies: (GroupSociety | undefined)[] };

export function parseGroups(file: GroupFile, dwellings: Pick<DwellingTable, 'societies'>): GroupTable {
  const byId = new Map(
    file.societies.map(([id, name, year, region, campSize, mobility, moves, communitySize, residence, levelsAbove,
      highGods = null, internalWar = null, attacked = null, tradeFood = null, marketOutside = null,
      trance = null, attacking = null, marketWithin = null]) => [
      id,
      {
        name, year, region, campSize, mobility, moves, communitySize, residence, levelsAbove,
        highGods, internalWar, attacked, tradeFood, marketOutside, trance, attacking, marketWithin,
      },
    ]),
  );
  return { caveat: file.caveat, societies: dwellings.societies.map((s) => byId.get(s.id)) };
}

let request: Promise<GroupTable> | undefined;
/** `/groups.json` (about 30 KB) with the dwelling table that indexes it, fetched once per page. A failed fetch is retried. */
export function loadGroups(): Promise<GroupTable> {
  if (!request)
    request = Promise.all([
      loadDwellings(),
      fetch('/groups.json').then(async (response) => {
        if (!response.ok) throw new Error(`Groups: HTTP ${response.status}`);
        const file: GroupFile = await response.json();
        if (file.version !== 1) throw new Error('Unsupported groups table');
        return file;
      }),
    ])
      .then(([dwellings, file]) => parseGroups(file, dwellings))
      .catch((error) => {
        request = undefined;
        throw error;
      });
  return request;
}

/** EA031, as whole sentences. Codes 1-5 are typical community sizes; 6-8 are not: in the codebook they say whether an
 * indigenous town or city existed (6: communities over 1,000 but no town over 5,000; 7: a town of 5,000-50,000; 8: a city
 * over 50,000), so they must not read as how big a person's own community was. */
export const COMMUNITY_SIZE_WORDS: Record<number, string> = {
  1: 'Communities of under 50 people', 2: 'Communities of 50–99 people', 3: 'Communities of 100–199 people',
  4: 'Communities of 200–399 people', 5: 'Communities of 400–1,000 people',
  6: 'Communities over 1,000; no town over 5,000', 7: 'Had towns of 5,000–50,000', 8: 'Had cities over 50,000',
};
/** EA012, from the codebook's definitions. */
export const RESIDENCE_WORDS: Record<number, string> = {
  1: 'Couples lived by the husband’s mother’s brother',
  2: 'Couples lived with either family',
  3: 'Couples lived with the wife’s family or the husband’s mother’s brother',
  4: 'Couples lived with the husband’s father’s family or his mother’s brother',
  5: 'Couples lived with the wife’s mother’s family',
  6: 'Couples set up a home of their own',
  7: 'Husband and wife kept separate homes',
  8: 'Couples lived with the husband’s father’s family',
  9: 'Couples lived with the wife’s family',
  10: 'Couples lived with the husband’s family',
};
/** EA033, with the codebook's examples. */
export const LEVELS_ABOVE_WORDS: Record<number, string> = {
  1: 'No authority above the local community',
  2: 'One level of authority above (like a petty chiefdom)',
  3: 'Two levels of authority above (like a larger chiefdom)',
  4: 'Three levels of authority above (like a state)',
  5: 'Four levels of authority above (like a large state)',
};

export const THEIR_GROUP_LABEL = 'Modelled · the ethnographic present is not the past';
/** The data's licence asks for attribution wherever it is shown. */
const SOURCE_NOTE = 'Records: D-PLACE (d-place.org), CC BY-NC 4.0: the Ethnographic Atlas (Murdock et al. 1999) and Binford 2001.';
const SOURCE_NOTE_LIVED = 'Records: D-PLACE (d-place.org; Kirby et al. 2016), CC BY-NC 4.0: the Ethnographic Atlas (Murdock et al. 1999), Binford 2001 and the Standard Cross-Cultural Sample (Murdock & White 1969).';

export type TheirGroup = {
  /** "Their group", or "How they lived" when only the belief, conflict and trade rows are on. */
  heading: string;
  /** The household and group drawn here: imagined and modelled, not from the analog. Left out where the card's own head
   * count is smaller than the household (a thin cell, people.ts `nominalPeople`), which would read as a contradiction. */
  household?: CardFact;
  /** "Recorded for the Hadza (East Tropical Africa, 1920s)": who the rows below are about. */
  recordedFor: string;
  rows: CardFact[];
  /** Behind the card's ⓘ. */
  notes: string[];
};

const count = (n: number) => Math.round(n).toLocaleString('en-US');

function sizeRow(s: GroupSociety): CardFact {
  const label = 'Group size recorded';
  if (s.campSize !== null) {
    const n = count(s.campSize);
    const text = s.mobility === 1 ? `Came together in camps of about ${n} each year`
      : s.mobility === 2 ? `Lived in settlements of about ${n}`
      : `About ${n} together when most gathered`;
    return { icon: 'people', text, label };
  }
  const band = s.communitySize === null ? undefined : COMMUNITY_SIZE_WORDS[s.communitySize];
  return { icon: 'people', text: band ?? 'Community size: not recorded', label };
}

function movesRow(s: GroupSociety): CardFact[] {
  if (s.moves === null) return [];
  const moves = Math.round(s.moves);
  const text = moves === 0 ? 'Did not move camp in the year' : moves === 1 ? 'Moved camp about once a year' : `Moved camp about ${moves} times a year`;
  return [{ icon: 'moves', text, label: 'Moves' }];
}

export const recordedYear = (year: number | null) => (year === null ? '' : `, ${year < 0 ? `${-year} BCE` : year}`);

/** Which parts of the block to show: the group rows (`?theirgroup=1`) and the belief, conflict and trade rows (`?lived=1`). */
export type TheirGroupParts = { group: boolean; lived: boolean };
const GROUP_ONLY: TheirGroupParts = { group: true, lived: false };

/** Undefined when there is nothing honest to say: another kind of human (no recorded society is like them), or a person
 * whose group the model drew from no society (`?settlements=0`), or only lived rows were asked for and none is recorded. */
export function theirGroup(p: Person, table: GroupTable, parts: TheirGroupParts = GROUP_ONLY): TheirGroup | undefined {
  const s = p.society === undefined ? undefined : table.societies[p.society];
  if (!s || p.kindOfHuman || p.householdSize === undefined) return undefined;
  const lived = parts.lived ? livedRows(s) : [];
  if (!parts.group && !lived.length) return undefined;
  const mark = LOOKS[WAY_OF_KIND[p.groupKind as keyof typeof WAY_OF_KIND]].mark;
  const group = Math.round(p.groupPeople);
  const household: CardFact = { icon: 'household', text: `Household of ${p.householdSize} in a ${mark} of ${count(group)}`, label: 'Household' };
  const groupRows: CardFact[] = parts.group
    ? [
      sizeRow(s),
      ...movesRow(s),
      { icon: 'residence', text: (s.residence !== null && RESIDENCE_WORDS[s.residence]) || 'Home after marriage: not recorded', label: 'After marriage' },
      { icon: 'authority', text: (s.levelsAbove !== null && LEVELS_ABOVE_WORDS[s.levelsAbove]) || 'Wider authority: not recorded', label: 'Wider authority' },
    ]
    : [];
  return {
    heading: parts.group ? 'Their group' : 'How they lived',
    ...(parts.group && group >= p.householdSize && { household }),
    recordedFor: `Recorded for the ${s.name} (${s.region}${recordedYear(s.year)})`,
    rows: [...groupRows, ...lived],
    notes: [
      `Their group: the model drew this group from the ${s.name}, a recorded people with a similar way of life, picked by place or climate.${parts.group ? ' Household size is imagined around the hunter-gatherer average of about 4.5 (Hamilton et al. 2007).' : ''}`,
      ...(lived.length ? LIVED_NOTES : []),
      table.caveat,
      parts.lived ? SOURCE_NOTE_LIVED : SOURCE_NOTE,
    ],
  };
}
