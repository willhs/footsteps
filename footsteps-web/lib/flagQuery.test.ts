// The proof-shot scripts' "off" and "on" must reach the page as off and on (research 0019: after the 2026-11-28 default flip,
// `?sky=1` and no parameter both meant on, so every off/on pair shot the same look).
import { FLAGS } from './flagRegistry';
import { parseFlags, type BooleanFlagName } from './flags';
import { flagQuery } from '../scripts/flag-query.mjs';

const BOOLEAN = FLAGS.filter((f) => 'on' in f).map((f) => f.name as BooleanFlagName);

const pageSees = (query: Record<string, string>, name: BooleanFlagName) => parseFlags(new URLSearchParams(query).toString()).enabled(name);

test.each(BOOLEAN)('%s: flagQuery(on) is on and flagQuery(off) is off for the page', (name) => {
  expect(pageSees(flagQuery(name, true), name)).toBe(true);
  expect(pageSees(flagQuery(name, false), name)).toBe(false);
});

test('an off switch needs =0 to turn off, an opt-in needs its value to turn on', () => {
  expect(flagQuery('sky', false)).toEqual({ sky: '0' });
  expect(flagQuery('sky', true)).toEqual({});
  expect(flagQuery('explain', true)).toEqual({ explain: '1' });
  expect(flagQuery('explain', false)).toEqual({});
});

test('a name that is not a boolean flag is an error, not a silent no-op', () => {
  expect(() => flagQuery('tour', true)).toThrow();
  expect(() => flagQuery('mode', true)).toThrow();
});
