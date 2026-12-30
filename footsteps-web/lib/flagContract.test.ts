/**
 * The URL flag contract before the registry refactor (9bd8879), pinned flag by flag.
 *
 * LEGACY is each parser as it was at a4562ff (the refactor's parent), copied from its source:
 * every boolean flag was read with `new URLSearchParams(search).get(name)` and compared either
 * `!== '0'` (on unless turned off) or `=== '1'` (off unless turned on). Value flags were the raw
 * `get(name)`. Flags added after the refactor had no a4562ff parser: they are read by the rule of
 * their registry entry's `kind`, and need no row here.
 */
import { FLAGS } from './flagRegistry';
import { parseFlags, type BooleanFlagName, type FlagName } from './flags';

type Legacy = 'not-0' | 'is-1' | 'raw';

// name -> rule, and where a4562ff read it (footsteps-web/...).
const LEGACY: Record<string, [Legacy, string]> = {
  trees: ['not-0', 'lib/close3d.ts:25'],
  ground: ['not-0', 'lib/close3d.ts:30'],
  weather: ['not-0', 'lib/weather.ts:12'],
  shelters: ['not-0', 'lib/dwellings.ts:15'],
  fields: ['not-0', 'components/footsteps/layers/fields.ts:14'],
  smoke: ['not-0', 'lib/hearths.ts:19'],
  routine: ['not-0', 'lib/routine.ts:39'],
  avatar: ['not-0', 'lib/avatar.ts:150'],
  pastwater: ['not-0', 'lib/pastWater.ts:38, lib/firstLoadPreload.ts:53'],
  terrain_tiles: ['not-0', 'lib/terrainDetail.ts:31'],
  food: ['not-0', 'lib/food.ts:13'],
  coast: ['is-1', 'components/footsteps/hooks/useTerrainLayers.ts:262'],
  spread: ['not-0', 'lib/adjustedSpread.ts:25, lib/firstLoadPreload.ts:52'],
  ice: ['not-0', 'lib/iceSheets.ts:22'],
  langs: ['not-0', 'lib/languageExpansions.ts:32'],
  sky: ['not-0', 'lib/sky.ts:29'],
  humans: ['not-0', 'components/footsteps/FootstepsViz.tsx:337'],
  rivers: ['not-0', 'lib/rivers.ts:13'],
  close3d: ['not-0', 'lib/close3d.ts:79'],
  hover: ['not-0', 'components/footsteps/FootstepsViz.tsx:94'],
  tags: ['not-0', 'components/footsteps/FootstepsViz.tsx:420'],
  still: ['is-1', 'lib/still.ts:17'],
  mode: ['raw', 'components/footsteps/FootstepsViz.tsx:85, app/page.tsx:19, lib/firstLoadPreload.ts:51'],
  bar: ['raw', 'app/page.tsx:40'],
  utc: ['raw', 'lib/solarClock.ts:22'],
  warp: ['raw', 'lib/solarClock.ts:23'],
  year: ['raw', 'app/page.tsx:20, lib/firstLoadPreload.ts:54'],
  lat: ['raw', 'lib/parseInitialViewState.ts:27'],
  lon: ['raw', 'lib/parseInitialViewState.ts:28'],
  lng: ['raw', 'lib/parseInitialViewState.ts:28'],
  zoom: ['raw', 'lib/parseInitialViewState.ts:29'],
  z: ['raw', 'lib/parseInitialViewState.ts:29'],
  hour: ['raw', 'lib/timeOfDay.ts:32'],
};

// Absent, off, on, empty, other values, repeats (first wins in URLSearchParams.get), case, encoding.
const VALUES = ['', '=0', '=1', '=', '=true', '=false', '=00', '=0&X=1', '=1&X=0', '=ON', '=%30', '=%31'];
const searches = (name: string) =>
  VALUES.map((v) => (v === '' ? '?other=1' : `?${name}${v.replace('X', name)}&other=1`)).concat(['', '?']);

function legacy(rule: Legacy, name: string, search: string): boolean | string | null {
  const raw = new URLSearchParams(search).get(name);
  return rule === 'not-0' ? raw !== '0' : rule === 'is-1' ? raw === '1' : raw;
}

const spellings = FLAGS.flatMap((f) => [f.name as string, ...('aliases' in f ? f.aliases : [])]);

/** The rule a name is read by: the old parser's, or for a newer flag its kind's. */
function ruleOf(name: string): Legacy {
  if (name in LEGACY) return LEGACY[name][0];
  const flag = FLAGS.find((f) => f.name === name)!;
  return !('on' in flag) ? 'raw' : flag.kind === 'off-switch' ? 'not-0' : 'is-1';
}

it('still reads every spelling the old code did, bar the flags deleted since', () => {
  expect(Object.keys(LEGACY).filter((name) => !spellings.includes(name))).toEqual([]);
});

it('has a boolean reading exactly where the old code compared, and a raw value elsewhere', () => {
  for (const f of FLAGS) {
    const rule = ruleOf(f.name);
    expect([f.name, 'on' in f]).toEqual([f.name, rule !== 'raw']);
    if ('on' in f) expect([f.name, f.kind === 'off-switch' ? 'not-0' : 'is-1']).toEqual([f.name, rule]);
  }
});

describe.each(spellings)('%s', (name) => {
  const rule = ruleOf(name);
  it.each(searches(name))(`reads %j as a4562ff did`, (search) => {
    const snap = parseFlags(search);
    const want = legacy(rule, name, search);
    if (rule === 'raw') expect(snap.value(name as FlagName)).toBe(want);
    else {
      expect(snap.enabled(name as BooleanFlagName)).toBe(want);
      expect(snap.value(name as FlagName)).toBe(new URLSearchParams(search).get(name));
    }
  });
});

it('defaults match the registry text: off-switches on, opt-ins and debug off, with no URL', () => {
  const snap = parseFlags('');
  for (const f of FLAGS) {
    if ('on' in f) expect([f.name, snap.enabled(f.name)]).toEqual([f.name, f.default === 'on']);
    else expect([f.name, snap.value(f.name)]).toEqual([f.name, null]);
  }
});
