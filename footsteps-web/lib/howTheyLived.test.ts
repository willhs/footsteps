import fs from 'fs';
import path from 'path';
import { parseDwellings, type DwellingFile } from './dwellings';
import { parseGroups, type GroupFile } from './theirGroup';
import { HIGH_GOD_WORDS, howTheyLived } from './howTheyLived';

const read = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8'));
const dwellings = parseDwellings(read<DwellingFile>('dwellings.json'));
const groups = parseGroups(read<GroupFile>('groups.json'), dwellings);
const indexOf = (name: string) => dwellings.societies.findIndex((s) => s.name === name);

describe('how they lived', () => {
  it('shows only what was recorded for the analog, as recorded for them', () => {
    // The !Kung: EA034 code 3, SCCS893 attacked 3, SCCS891 internal 3, SCCS1 code 2, SCCS1734 22 (the export).
    const lived = howTheyLived(indexOf('!Kung'), groups)!;
    expect(lived.recordedFor).toBe('the !Kung (Southern Africa, 1950)');
    expect(lived.chips.map((c) => [c.key, c.lines])).toEqual([
      ['belief', [HIGH_GOD_WORDS[3]]],
      ['conflict', ['Raids from outside: rare', 'Fighting among their own: rare']],
      ['trade', ['Traded, but no food by trade', 'Went to markets, with goods from far away']],
    ]);
  });

  it('leaves an icon out where nothing is recorded, and says nothing with no analog', () => {
    const noWar = groups.societies.findIndex((s) => s && s.highGods != null && s.attacked == null && s.internalWar == null);
    expect(noWar).toBeGreaterThanOrEqual(0);
    expect(howTheyLived(noWar, groups)!.chips.map((c) => c.key)).not.toContain('conflict');
    expect(howTheyLived(undefined, groups)).toBeUndefined();
  });

  it('never calls a high-god code "belief" in its words', () => {
    for (const words of Object.values(HIGH_GOD_WORDS)) expect(words.toLowerCase()).not.toContain('belief');
  });
});
