/**
 * A flag is a short staging step, not a permanent opt-in (docs/ops/flags.md). A new one says when it will be decided
 * (`decideBy` in lib/flagRegistry.js); once that date is this many days past, this fails until it is decided.
 */
import { FLAGS } from '../flagRegistry';

/** The grace after the decide-by date (task 0034). */
const DAYS_OVERDUE = 60;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The flags that existed before the rule (28 December 2026). The list only shrinks: a new flag gets a date instead. */
const FROM_BEFORE_THE_RULE = [
  'trees', 'ground', 'weather', 'shelters', 'fields', 'smoke', 'routine', 'avatar', 'pastwater', 'terrain_tiles',
  'food', 'herds', 'wild', 'follow', 'sound', 'theirgroup', 'knew', 'lived', 'sheet', 'coast', 'spread', 'ice',
  'langs', 'sky', 'humans', 'rivers', 'close3d', 'hover', 'hints', 'tags', 'names', 'mode', 'bar', 'dwellings',
  'still', 'utc', 'warp', 'fps', 'dpr', 'year', 'lat', 'lon', 'zoom', 'hour',
];

type Entry = { name: string; kind: string; decideBy?: string };

/** A real calendar day written YYYY-MM-DD, as UTC milliseconds; otherwise null. */
function day(text: string): number | null {
  const at = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(at) && new Date(at).toISOString().slice(0, 10) === text ? at : null;
}

/** What is wrong with the registry on `today`, one message a fault. */
function faults(flags: readonly Entry[], exempt: readonly string[], today: string): string[] {
  const now = day(today)!;
  const names = new Set(flags.map((f) => f.name));
  const found = exempt
    .filter((name) => !names.has(name))
    .map((name) => `?${name} is gone: take it out of FROM_BEFORE_THE_RULE in lib/guards/flagDecideBy.test.ts.`);

  for (const { name, kind, decideBy } of flags) {
    // A view parameter is where the camera starts, part of every shared link: there is nothing to decide.
    if (kind === 'view') continue;
    if (decideBy === undefined) {
      if (!exempt.includes(name)) {
        found.push(`?${name} is a new flag: give it decideBy: 'YYYY-MM-DD' in lib/flagRegistry.js, the day it will be decided.`);
      }
      continue;
    }
    const due = day(decideBy);
    if (due === null) found.push(`?${name} has decideBy '${decideBy}', which is not a date written YYYY-MM-DD.`);
    else if (now - due >= DAYS_OVERDUE * MS_PER_DAY) {
      found.push(
        `?${name} was to be decided by ${decideBy}, ${DAYS_OVERDUE} or more days ago. Make the feature the default and `
        + 'delete the flag, or delete the flag and its code (docs/ops/flags.md).',
      );
    }
  }
  return found;
}

describe('every flag is decided in time', () => {
  it('has no new flag without a date and none long overdue', () => {
    expect(faults(FLAGS, FROM_BEFORE_THE_RULE, new Date().toISOString().slice(0, 10))).toEqual([]);
  });

  const flag = (decideBy?: string, kind = 'opt-in'): Entry => ({ name: 'example', kind, decideBy });
  const check = (entry: Entry, today = '2027-03-01') => faults([entry], [], today).join(' ');

  it('asks a new flag for a date', () => {
    expect(check(flag())).toContain("?example is a new flag: give it decideBy: 'YYYY-MM-DD'");
  });

  it('asks nothing of a view parameter or of a flag from before the rule', () => {
    expect(faults([flag(undefined, 'view')], [], '2027-03-01')).toEqual([]);
    expect(faults([flag()], ['example'], '2027-03-01')).toEqual([]);
  });

  it('fails once the date is 60 days past, not before', () => {
    expect(check(flag('2027-01-01'), '2027-03-01')).toBe('');
    expect(check(flag('2027-01-01'), '2027-03-02')).toContain('?example was to be decided by 2027-01-01');
  });

  it('refuses a date that is not a real day', () => {
    expect(check(flag('2027-02-30'))).toContain('not a date');
    expect(check(flag('soon'))).toContain('not a date');
  });

  it('keeps the list of older flags to flags that still exist', () => {
    expect(faults([], ['example'], '2027-03-01').join(' ')).toContain('?example is gone');
  });
});
