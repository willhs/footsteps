// The person card's words, for the people of peopleGen.ts.
import type { Person } from './peopleGen';
import { WAY_OF_KIND } from './units';
import { LOOKS } from '@/lib/waysOfLife';
import { isChild } from '@/lib/ageBands';
import { AGE_LABEL, AGE_STRUCTURE_NAME } from '@/lib/demography';
import { FOOTWEAR } from '@/lib/footwear';
import { routineNow } from '@/lib/routine';
import { OTHER_HUMANS } from '@/lib/otherHumans';
import type { IconName } from '@/lib/icons';
import { theirGroup, type GroupTable, type TheirGroup, type TheirGroupParts } from '@/lib/theirGroup';

/** What of the routine's "now" is modelled, and what is not known. */
const PATTERN = 'the pattern is modelled from time-use studies of small-scale societies';
const DAY_UNKNOWN = "this person's day is not known.";
/** Behind the ⓘ while the card says what someone is doing. */
const ROUTINE_NOTE = `Now: ${PATTERN}; ${DAY_UNKNOWN}`;

/** The person card's words. With `routineMs` (the sun clock, ms; `?routine=1`) it adds what they are doing now. */
export function describePerson(p: Person, routineMs?: number) {
  const now = routineMs === undefined ? '' : ` Now: ${routineNow(p, routineMs)}. Imagined: ${PATTERN}, ${DAY_UNKNOWN}`;
  const who =
    p.age < 2
      ? p.female
        ? 'A baby girl'
        : 'A baby boy'
      : isChild(p.age)
        ? p.female
          ? 'A girl'
          : 'A boy'
        : p.female
          ? 'A woman'
          : 'A man';
  // "about 0" reads oddly: a baby's age is said in words.
  const ageWords = p.age < 1 ? 'under a year old' : p.age < 2 ? 'about a year old' : `about ${p.age}`;
  const mark = LOOKS[WAY_OF_KIND[p.groupKind as keyof typeof WAY_OF_KIND]].mark;
  const group = GROUP_NOUN[mark] ?? mark;
  const ageNote = ` Age drawn from the ${AGE_STRUCTURE_NAME[p.ageStructure]}. ${AGE_LABEL}.`;
  if (p.kindOfHuman) {
    const kind = OTHER_HUMANS.find((h) => h.id === p.kindOfHuman)!;
    const noun = who.replace(/^A (baby )?/, '').toLowerCase();
    const title = kind.adjective ? `A ${kind.adjective} ${noun}` : `A ${noun} of ${kind.name}`;
    return {
      title: `${title}, ${ageWords}`,
      detail: `${p.role[0].toUpperCase()}${p.role.slice(1)} in a band of about ${Math.round(p.groupPeople)} ${kind.name}: another kind of human, not Homo sapiens. The band, its size and its place are guesses. Footprints: ${FOOTWEAR[p.footwear] ?? 'barefoot'} (imagined from era and climate).${ageNote}${now}`,
    };
  }
  return {
    title: `${who}, ${ageWords}`,
    detail: `${p.role[0].toUpperCase()}${p.role.slice(1)} in a ${group} of about ${Math.round(p.groupPeople).toLocaleString()} people${shownWords(p)}. Footprints: ${FOOTWEAR[p.footwear] ?? 'barefoot'} (imagined from era and climate).${ageNote}${now}`,
  };
}

/** The card's noun for each kind of group, by its mark's name (lib/waysOfLife.ts `LOOKS`): a glow is a town. */
const GROUP_NOUN: Record<string, string> = { band: 'band', camp: 'camp', village: 'village', glow: 'town' };

/** ", 3,000 drawn" where a town is drawn as a thinned crowd; nothing where everyone is drawn. */
function shownWords(p: Person): string {
  if (p.groupShown === undefined || p.groupShown >= Math.round(p.groupPeople)) return '';
  return `, ${p.groupShown.toLocaleString()} drawn`;
}

/** Behind the ⓘ on a town person's card. */
export const TOWN_NOTE =
  'Town: how many people is modelled; the market, the lanes and who lives where are imagined. A big town is drawn as a thinned crowd spread evenly along its lanes.';

/** One short fact on the person card: an icon and a word or two. */
export type CardFact = { icon: IconName; text: string; label: string };

/** The card's picture-first summary: a title, a few icon facts, and the caveats that sit behind its ⓘ. */
export type PersonCard = { title: string; detail: string; facts: CardFact[]; notes: string[]; theirGroup?: TheirGroup };

/** An icon per role (roles are drawn in `role()` above). */
const ROLE_ICON: Record<string, IconName> = {
  forager: 'gatherer',
  gatherer: 'gatherer',
  hunter: 'hunter',
  toolmaker: 'toolmaker',
  'fire-keeper': 'fire-keeper',
  fisher: 'fisher',
  herder: 'herder',
  shepherd: 'shepherd',
  milker: 'milker',
  weaver: 'weaver',
  tanner: 'tanner',
  farmer: 'farmer',
  potter: 'potter',
  builder: 'builder',
  trader: 'trade',
  artisan: 'builder',
  smith: 'toolmaker',
  porter: 'person',
  'water-carrier': 'gathering',
  labourer: 'builder',
  'young child': 'young-child',
  child: 'child',
  elder: 'elder',
};
const DEFAULT_ROLE_ICON: IconName = 'person';

/** An icon per kind of group, by its mark's name (lib/waysOfLife.ts `LOOKS`). */
const GROUP_ICON: Record<string, IconName> = { band: 'band', camp: 'tent', village: 'village', glow: 'town' };
const GROUP_WORD: Record<string, string> = { band: 'Band', camp: 'Camp', village: 'Village', glow: 'Town' };

/** An icon per footwear, in lib/footwear.ts `FOOTWEAR` order. */
const FOOTWEAR_ICON: IconName[] = ['barefoot', 'wraps', 'sandals', 'shoes'];

const OTHER_HUMAN_ICON: IconName = 'other-human';
const NOW_ICON: IconName = 'now';
const FOOTWEAR_NOTE = 'Footwear: imagined from era and climate.';
export const FIGURE_NOTE = 'The figure is an imagined illustration, not a likeness.';

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The person card as icons and short labels; every caveat goes in `notes`, shown only behind the ⓘ. */
export function personCard(p: Person, routineMs?: number, groups?: GroupTable | null, parts?: TheirGroupParts): PersonCard {
  const { title, detail } = describePerson(p, routineMs);
  const their = groups ? theirGroup(p, groups, parts) : undefined;
  const mark = LOOKS[WAY_OF_KIND[p.groupKind as keyof typeof WAY_OF_KIND]].mark;
  const shoes = FOOTWEAR[p.footwear] ?? 'barefoot';
  const people = Math.round(p.groupPeople).toLocaleString();
  const kind = p.kindOfHuman ? OTHER_HUMANS.find((h) => h.id === p.kindOfHuman) : undefined;
  const facts: CardFact[] = [
    { icon: ROLE_ICON[p.role] ?? DEFAULT_ROLE_ICON, text: capitalise(p.role), label: 'Role' },
    ...(kind ? [{ icon: OTHER_HUMAN_ICON, text: kind.name, label: 'Kind of human' }] : []),
    { icon: GROUP_ICON[mark] ?? GROUP_ICON.band, text: `${kind ? 'Band' : (GROUP_WORD[mark] ?? 'Group')} of ${people}${shownWords(p)}`, label: 'Group' },
    { icon: FOOTWEAR_ICON[p.footwear] ?? FOOTWEAR_ICON[0], text: capitalise(shoes), label: 'Footwear' },
  ];
  if (routineMs !== undefined) facts.push({ icon: NOW_ICON, text: capitalise(routineNow(p, routineMs)), label: 'Now' });
  const notes = [
    ...(kind ? [`${kind.name}: another kind of human, not Homo sapiens. The band, its size and its place are guesses.`] : []),
    ...(p.groupShown !== undefined ? [TOWN_NOTE] : []),
    `Age drawn from the ${AGE_STRUCTURE_NAME[p.ageStructure]}. ${AGE_LABEL}.`,
    FOOTWEAR_NOTE,
    ...(routineMs !== undefined ? [ROUTINE_NOTE] : []),
  ];
  return { title, detail, facts, notes, ...(their && { theirGroup: their }) };
}
