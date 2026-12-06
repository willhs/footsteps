// "How they lived" (`?lived=1`, a trial, off until reviewed): one row of icons on the clicked person's card for belief, conflict
// and trade, each opening one short line. Only what was RECORDED for the analog society the settlement model drew their group
// from (`Person.society`, as "their group"), said as such. An icon with nothing recorded is left out, never borrowed from a
// neighbour: research and coverage in docs/ops/ethnography.md "Groups, belief, trade, conflict: is there enough to show?"
// (high god 310 of 425 drawn societies, conflict about 90, trade about 100). The ethnographic present is not the past.
//
// Codes (D-PLACE codebooks, the words below follow them): EA034 high gods; SCCS891 internal warfare and SCCS893 attacked by
// outsiders (1 continual, 2 frequent, 3 infrequent); SCCS1 food from trade; SCCS1734 markets outside the community.
import type { IconName } from './icons';
import { recordedYear, type GroupSociety, type GroupTable } from './theirGroup';

/** EA034. Says "high god", not "belief": one code about one kind of god is not what people believed. */
export const HIGH_GOD_WORDS: Record<number, string> = {
  1: 'No high god',
  2: 'A high god, distant from daily life',
  3: 'A high god active in daily life, not tied to morals',
  4: 'A high god who upheld morals',
};
const WAR_FREQUENCY: Record<number, string> = { 1: 'continual', 2: 'frequent', 3: 'rare' };
/** SCCS1. Codes 1-3 mean little or no food came by trade. */
export const TRADE_FOOD_WORDS: Record<number, string> = {
  1: 'No trade',
  2: 'Traded, but no food by trade',
  3: 'Traded only for salt and minerals',
  4: 'Under a tenth of food by trade',
  5: 'Under half of food by trade',
  7: 'Over half of food by trade',
};
/** SCCS1734: 10 none, 20-22 present (22 with goods from far away). */
const MARKET_NONE = 10;
const MARKET_FAR_GOODS = 22;

export type LivedChip = {
  key: 'belief' | 'conflict' | 'trade';
  icon: IconName;
  /** One word under the icon's tooltip and for screen readers. */
  label: string;
  /** The recorded lines, shown when the icon is opened. */
  lines: string[];
};

export type HowTheyLived = { recordedFor: string; chips: LivedChip[] };

function conflictLines(s: GroupSociety): string[] {
  const lines: string[] = [];
  if (s.attacked != null && WAR_FREQUENCY[s.attacked]) lines.push(`Raids from outside: ${WAR_FREQUENCY[s.attacked]}`);
  if (s.internalWar != null && WAR_FREQUENCY[s.internalWar]) lines.push(`Fighting among their own: ${WAR_FREQUENCY[s.internalWar]}`);
  return lines;
}

function tradeLines(s: GroupSociety): string[] {
  const lines: string[] = [];
  if (s.tradeFood != null && TRADE_FOOD_WORDS[s.tradeFood]) lines.push(TRADE_FOOD_WORDS[s.tradeFood]);
  if (s.marketOutside != null)
    lines.push(s.marketOutside === MARKET_NONE ? 'No markets beyond home' : s.marketOutside === MARKET_FAR_GOODS ? 'Went to markets, with goods from far away' : 'Went to markets beyond home');
  return lines;
}

/** The row for a person whose group was drawn from analog `society`, or undefined when nothing is recorded (or no analog). */
export function howTheyLived(society: number | undefined, table: GroupTable): HowTheyLived | undefined {
  const s = society === undefined ? undefined : table.societies[society];
  if (!s) return undefined;
  const chips: LivedChip[] = [];
  if (s.highGods != null && HIGH_GOD_WORDS[s.highGods]) chips.push({ key: 'belief', icon: 'high-god', label: 'High god', lines: [HIGH_GOD_WORDS[s.highGods]] });
  const conflict = conflictLines(s);
  if (conflict.length) chips.push({ key: 'conflict', icon: 'raids', label: 'Raids', lines: conflict });
  const trade = tradeLines(s);
  if (trade.length) chips.push({ key: 'trade', icon: 'trade', label: 'Trade', lines: trade });
  if (!chips.length) return undefined;
  return { recordedFor: `the ${s.name} (${s.region}${recordedYear(s.year)})`, chips };
}

export const LIVED_NOTES = [
  'How they lived: recorded for one society like their group (D-PLACE, mostly 1850-1950), never for these people. A missing icon means nothing was recorded.',
  'High god: the Ethnographic Atlas codes only whether a high god existed and cared about morals (EA034). It is not a description of what people believed.',
  'Raids and trade: the Standard Cross-Cultural Sample (SCCS891, SCCS893, SCCS1, SCCS1734) covers about 186 well-described societies, so most groups have no record.',
];
