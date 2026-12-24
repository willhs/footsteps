// Words only; the layer class needs WebGL and is not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import fs from 'fs';
import path from 'path';
import { peopleForMorph, type Person } from '@/components/footsteps/layers/peopleGen';
import { personCard } from '@/components/footsteps/layers/personCard';
import { UnitKind } from '@/components/footsteps/layers/units';
import { parseDwellings, type DwellingFile } from './dwellings';
import { parseGroups, type GroupFile, type GroupSociety } from './theirGroup';
import { HIGH_GOD_WORDS, TRANCE_WORDS, beliefText, conflictText, livedRows, tradeText } from './howTheyLived';

const read = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8'));
const dwellings = parseDwellings(read<DwellingFile>('dwellings.json'));
const groups = parseGroups(read<GroupFile>('groups.json'), dwellings);
const indexOf = (name: string) => dwellings.societies.findIndex((s) => s.name === name);

function someone(society: number): Person {
  return peopleForMorph([{ lon: 21.5, lat: -20.5, kind: UnitKind.Band, from: 30, to: 30, society }], -6000, 'households').steady[0];
}

const blank: GroupSociety = {
  name: 'Nobody', year: null, region: 'Siberia', campSize: null, mobility: null, moves: null, communitySize: null,
  residence: null, levelsAbove: null,
};

describe('how they lived', () => {
  it('gives the !Kung one row each for belief, conflict and trade, as recorded for them', () => {
    // The export: EA034 3, EA112 1; SCCS893 3, SCCS892 3, SCCS891 3; SCCS1 2, SCCS1733 10, SCCS1734 22.
    const kung = groups.societies[indexOf('!Kung')]!;
    expect(livedRows(kung).map((r) => [r.label, r.text])).toEqual([
      ['Belief', 'An active high god, not tied to morals; trance, not put down to spirits'],
      ['Conflict', 'Attacked by outsiders rarely; attacked others rarely; fought among themselves rarely'],
      ['Trade', 'Traded, but not for food; markets only beyond home, with goods from far away'],
    ]);
  });

  it('sits in the Their group block under its one "Recorded for" line', () => {
    const p = someone(indexOf('!Kung'));
    const both = personCard(p, undefined, groups, { group: true, lived: true }).theirGroup!;
    expect(both.heading).toBe('Their group');
    expect(both.recordedFor).toBe('Recorded for the !Kung (Southern Africa, 1950)');
    expect(both.rows.map((r) => r.label)).toEqual(['Group size recorded', 'Moves', 'After marriage', 'Wider authority', 'Belief', 'Conflict', 'Trade']);
    const livedOnly = personCard(p, undefined, groups, { group: false, lived: true }).theirGroup!;
    expect(livedOnly.heading).toBe('How they lived');
    expect(livedOnly.household).toBeUndefined();
    expect(livedOnly.rows.map((r) => r.label)).toEqual(['Belief', 'Conflict', 'Trade']);
    expect(livedOnly.notes.join(' ')).toContain('Ember & Ember 1992');
    // The group flag alone is unchanged.
    expect(personCard(p, undefined, groups).theirGroup!.rows.map((r) => r.label)).not.toContain('Belief');
  });

  it('leaves a row out where nothing is recorded, and the block out when no row is left', () => {
    expect(livedRows({ ...blank, highGods: 4 }).map((r) => r.label)).toEqual(['Belief']);
    const none = { ...groups, societies: [blank] };
    expect(personCard(someone(0), undefined, none, { group: false, lived: true }).theirGroup).toBeUndefined();
  });

  it('treats EA034 code 1, "absent or not reported", as nothing recorded', () => {
    expect(beliefText({ ...blank, highGods: 1 })).toBeUndefined();
    expect(livedRows({ ...blank, highGods: 1 })).toEqual([]);
    expect(beliefText({ ...blank, highGods: 1, trance: 8 })).toBe('No trance or spirit possession');
  });

  it('says one of high god or trance when only one is recorded', () => {
    expect(beliefText({ ...blank, highGods: 4 })).toBe(HIGH_GOD_WORDS[4]);
    expect(beliefText({ ...blank, trance: 8 })).toBe('No trance or spirit possession');
  });

  it('words each market combination without inventing the missing half', () => {
    expect(tradeText({ ...blank, marketWithin: 21, marketOutside: 21 })).toBe('Markets at home and beyond');
    expect(tradeText({ ...blank, marketWithin: 10, marketOutside: 10 })).toBe('No markets');
    expect(tradeText({ ...blank, marketOutside: 10 })).toBe('No markets beyond home');
    expect(tradeText({ ...blank, marketWithin: 22 })).toBe('Markets at home, with goods from far away');
    expect(tradeText({ ...blank, tradeFood: 5 })).toBe('A tenth to half of food by trade');
  });

  it('says how often only for the kinds of fighting recorded', () => {
    expect(conflictText({ ...blank, attacking: 1 })).toBe('Attacked others constantly');
    expect(conflictText(blank)).toBeUndefined();
  });

  it('never calls a high-god or trance code "belief" in its words', () => {
    for (const words of [...Object.values(HIGH_GOD_WORDS), ...Object.values(TRANCE_WORDS)]) expect(words.toLowerCase()).not.toContain('belief in a');
    for (const words of Object.values(HIGH_GOD_WORDS)) expect(words.toLowerCase()).not.toContain('belief');
  });

  it('has a row for most drawn societies: belief often, conflict and trade rarely', () => {
    const drawn = groups.societies.filter((s): s is GroupSociety => !!s);
    const share = (label: string) => drawn.filter((s) => livedRows(s).some((r) => r.label === label)).length / drawn.length;
    expect(share('Belief')).toBeGreaterThan(0.7); // 305 of 425
    expect(share('Conflict')).toBeLessThan(0.3);
    expect(share('Trade')).toBeLessThan(0.3);
  });
});
