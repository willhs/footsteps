// Words only; the layer class needs WebGL and is not imported here.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import fs from 'fs';
import path from 'path';
import { peopleForMorph, type Person } from '@/components/footsteps/layers/peopleGen';
import { personCard } from '@/components/footsteps/layers/personCard';
import { UnitKind } from '@/components/footsteps/layers/units';
import { NO_SOCIETY, parseDwellings, type DwellingFile } from './dwellings';
import { LEVELS_ABOVE_WORDS, RESIDENCE_WORDS, COMMUNITY_SIZE_WORDS, parseGroups, type GroupFile } from './theirGroup';

const read = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8'));
const dwellings = parseDwellings(read<DwellingFile>('dwellings.json'));
const file = read<GroupFile>('groups.json');
const groups = parseGroups(file, dwellings);
const indexOf = (name: string) => dwellings.societies.findIndex((s) => s.name === name);

/** The first person of a group the model drew from society `society`, as the map generates them. */
function someone(society: number | undefined, kind: number = UnitKind.Band, people = 30): Person {
  return peopleForMorph([{ lon: 21.5, lat: -20.5, kind, from: people, to: people, society }], -6000, 'households').steady[0];
}

const card = (p: Person) => personCard(p, undefined, groups).theirGroup;
const texts = (p: Person) => card(p)!.rows.map((r) => r.text);

describe('their group on the person card', () => {
  it('says the household here, then what was recorded for the analog, as recorded for them', () => {
    const p = someone(indexOf('!Kung'));
    const block = card(p)!;
    expect(block.household!.text).toBe(`Household of ${p.householdSize} in a band of 30`);
    expect(block.recordedFor).toBe('Recorded for the !Kung (Southern Africa, 1950)');
    expect(texts(p)).toEqual([
      // The export's Binford record: B011 24.3 people, B013 11 moves.
      'Came together in camps of about 24 each year',
      'Moved camp about 11 times a year',
      'Couples lived with either family',
      'No authority above the local community',
    ]);
    expect(block.notes.join(' ')).toContain('is not the past');
    expect(block.notes.join(' ')).toContain('D-PLACE');
  });

  it('gives a farming village its community size, from the Ethnographic Atlas', () => {
    const farmer = groups.societies.findIndex(
      (s) => s && s.campSize === null && s.communitySize !== null && s.residence !== null && s.levelsAbove !== null,
    );
    const p = someone(farmer, UnitKind.Village, 300);
    expect(card(p)!.household!.text).toBe(`Household of ${p.householdSize} in a village of 300`);
    expect(texts(p)[0]).toBe(COMMUNITY_SIZE_WORDS[groups.societies[farmer]!.communitySize!]);
    expect(texts(p)).toHaveLength(3); // no moves recorded: no moves line
  });

  it('says "not recorded" where D-PLACE has nothing, rather than filling it in', () => {
    const unknown = { ...groups, societies: [{
      name: 'Nobody', year: null, region: 'Siberia', campSize: null, mobility: null, moves: null,
      communitySize: null, residence: null, levelsAbove: null,
    }] };
    const block = personCard(someone(0), undefined, unknown).theirGroup!;
    expect(block.recordedFor).toBe('Recorded for the Nobody (Siberia)');
    expect(block.rows.map((r) => r.text)).toEqual([
      'Community size: not recorded',
      'Home after marriage: not recorded',
      'Wider authority: not recorded',
    ]);
  });

  it('is left off with no analog, for another kind of human, and when the flag has loaded no table', () => {
    expect(card(someone(NO_SOCIETY))).toBeUndefined();
    expect(card(someone(undefined))).toBeUndefined();
    expect(card({ ...someone(indexOf('!Kung')), kindOfHuman: 'neanderthals' })).toBeUndefined();
    expect(personCard(someone(indexOf('!Kung'))).theirGroup).toBeUndefined();
  });

  it('does not claim a household larger than the group it is said to be in', () => {
    // Generated groups are never this small (peopleGen.ts draws a thin cell as a typical group), so set the size by hand.
    const p = { ...someone(indexOf('!Kung'), UnitKind.Band, 1), groupPeople: 1 };
    expect(card(p)!.household).toBeUndefined();
    expect(card(p)!.rows.length).toBeGreaterThan(0);
  });

  it.each([
    [6, /^Communities over 1,000; no town over 5,000$/],
    [7, /^Had towns of 5,000–50,000$/],
    [8, /^Had cities over 50,000$/],
  ])('says EA031 code %i marks a town or city, not a typical community size', (code, pattern) => {
    expect(COMMUNITY_SIZE_WORDS[code]).toMatch(pattern);
    expect(COMMUNITY_SIZE_WORDS[code]).not.toMatch(/^Communities of/);
  });

  it('says EA012 code 4 names the mother’s brother, not a plain uncle (avunculocal, not patrilocal)', () => {
    expect(RESIDENCE_WORDS[4]).toMatch(/mother’s brother/);
    expect(RESIDENCE_WORDS[4]).not.toMatch(/uncle/);
  });

  it('has the table in step with the dwelling table, with words for every code in it', () => {
    expect(file.societies.map((row) => row[0])).toEqual(dwellings.societies.map((s) => s.id));
    for (const s of groups.societies) {
      expect(s).toBeDefined();
      if (s!.residence !== null) expect(RESIDENCE_WORDS[s!.residence]).toBeTruthy();
      if (s!.levelsAbove !== null) expect(LEVELS_ABOVE_WORDS[s!.levelsAbove]).toBeTruthy();
      if (s!.communitySize !== null) expect(COMMUNITY_SIZE_WORDS[s!.communitySize]).toBeTruthy();
    }
  });
});
