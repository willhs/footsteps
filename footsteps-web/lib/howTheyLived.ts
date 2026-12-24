// "How they lived" (`?lived=1`, a trial, off until reviewed): belief, conflict and trade as one short row each, inside the
// person card's "Their group" block, under its one "Recorded for the X" line. Only what was RECORDED for the analog society
// the settlement model drew their group from (`Person.society`), never a neighbour's: a row with nothing recorded is left out.
// Coverage among the 425 drawn societies (docs/ops/ethnography.md "Trials"): belief row 305
// (high god 176, not counting code 1; trance 239), conflict 97, trade 99. The ethnographic present is not the past.
//
// Codes (D-PLACE codebooks; the words below follow them):
//   EA034  high gods (Murdock, after Swanson 1960, doi:10.3998/mpub.6484)
//   EA112  trance and possession (Bourguignon 1973; book not in OpenAlex, only a review of it: unverified here)
//   SCCS891 fighting within, SCCS892 attacking outsiders, SCCS893 attacked by outsiders: 1 continual, 2 frequent,
//          3 infrequent (Ember & Ember 1992, doi:10.1177/0022002792036002002)
//   SCCS1  food from trade (Murdock & Morrow 1970, doi:10.2307/3773028)
//   SCCS1733 / SCCS1734 markets within / outside the community: 10 none, 20-22 present, 22 with far-off goods
//          (the D-PLACE codebook; its source paper not checked)
import type { CardFact } from '@/components/footsteps/layers/personCard';
import type { GroupSociety } from './theirGroup';

/**
 * EA034. Says "high god", never "belief": one code about one kind of god is not what people believed. Code 1 is left out:
 * the codebook reads "absent or not reported", so it cannot say there was none.
 */
export const HIGH_GOD_WORDS: Record<number, string> = {
  2: 'A high god, distant from daily life',
  3: 'An active high god, not tied to morals',
  4: 'A high god who upheld morals',
};

/** EA112. Trance (an altered state) and possession (a spirit taking a person over) are coded apart. */
export const TRANCE_WORDS: Record<number, string> = {
  1: 'trance, not put down to spirits',
  2: 'belief in spirit possession, without trance',
  3: 'trance, as spirit possession',
  4: 'trance, some of it as spirit possession',
  5: 'trance, and spirit possession apart from it',
  6: 'trance, as spirit possession',
  7: 'trance, some of it as spirit possession',
  8: 'no trance or spirit possession',
};

/** SCCS891-893: continual, frequent, infrequent. */
const WAR_FREQUENCY: Record<number, string> = { 1: 'constantly', 2: 'often', 3: 'rarely' };

/** SCCS1. Code 5 is "< 50%" after code 4's "< 10%", so a tenth to a half. */
export const TRADE_FOOD_WORDS: Record<number, string> = {
  1: 'No trade',
  2: 'Traded, but not for food',
  3: 'Traded only for salt and minerals',
  4: 'Under a tenth of food by trade',
  5: 'A tenth to half of food by trade',
  7: 'Over half of food by trade',
};

/** SCCS1733 and SCCS1734. */
const MARKET_NONE = 10;
const MARKET_FAR_GOODS = 22;

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1);
const sentence = (clauses: string[]) => (clauses.length ? capitalise(clauses.join('; ')) : undefined);

export function beliefText(s: GroupSociety): string | undefined {
  const god = s.highGods != null ? HIGH_GOD_WORDS[s.highGods] : undefined;
  const trance = s.trance != null ? TRANCE_WORDS[s.trance] : undefined;
  return sentence([god, trance].filter((c): c is string => !!c));
}

export function conflictText(s: GroupSociety): string | undefined {
  const clause = (code: number | null | undefined, words: string) =>
    code != null && WAR_FREQUENCY[code] ? `${words} ${WAR_FREQUENCY[code]}` : undefined;
  return sentence(
    [
      clause(s.attacked, 'attacked by outsiders'),
      clause(s.attacking, 'attacked others'),
      clause(s.internalWar, 'fought among themselves'),
    ].filter((c): c is string => !!c),
  );
}

function marketClause(within: number | null | undefined, outside: number | null | undefined): string | undefined {
  const has = (code: number | null | undefined) => (code == null ? undefined : code !== MARKET_NONE);
  const home = has(within);
  const beyond = has(outside);
  if (home === undefined && beyond === undefined) return undefined;
  const far = within === MARKET_FAR_GOODS || outside === MARKET_FAR_GOODS ? ', with goods from far away' : '';
  if (home && beyond) return `markets at home and beyond${far}`;
  if (home) return `markets ${beyond === false ? 'only ' : ''}at home${far}`;
  if (beyond) return `markets ${home === false ? 'only ' : ''}beyond home${far}`;
  return home === false && beyond === false ? 'no markets' : home === false ? 'no markets at home' : 'no markets beyond home';
}

export function tradeText(s: GroupSociety): string | undefined {
  const food = s.tradeFood != null ? TRADE_FOOD_WORDS[s.tradeFood] : undefined;
  return sentence([food, marketClause(s.marketWithin, s.marketOutside)].filter((c): c is string => !!c));
}

/** The belief, conflict and trade rows for analog `s`, each left out when nothing is recorded for it. */
export function livedRows(s: GroupSociety): CardFact[] {
  const rows: [CardFact['icon'], string | undefined, string][] = [
    ['belief', beliefText(s), 'Belief'],
    ['conflict', conflictText(s), 'Conflict'],
    ['trade', tradeText(s), 'Trade'],
  ];
  return rows.filter(([, text]) => text).map(([icon, text, label]) => ({ icon, text: text!, label }));
}

export const LIVED_NOTES = [
  'Belief, conflict and trade: recorded for that one society, mostly 1850-1950, never for these people. A missing row means nothing was recorded.',
  'Belief is two codes, not what people believed: whether a high god was known and cared about morals (Ethnographic Atlas EA034, after Swanson 1960), and trance and spirit possession (EA112, Bourguignon 1973). The Atlas code "high god absent or not reported" is treated as nothing recorded.',
  'Conflict and trade come from the Standard Cross-Cultural Sample, about 186 well-described societies, so most groups have neither: warfare after Ember & Ember 1992 (SCCS891-893), food by trade after Murdock & Morrow 1970 (SCCS1), markets SCCS1733-1734.',
];
