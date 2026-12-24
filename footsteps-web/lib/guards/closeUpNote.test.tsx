/** @jest-environment jsdom */
// The words on screen agree with what is drawn (docs/guides/common-mistakes.md). Past mistakes: rivers and town streets drawn with no
// label (df642bf); the close-up label naming trees, fields and herds that are not drawn (architecture review 2026-12, bug C, open).
// The real stats panel is rendered under each URL, and its close-up note compared with the rules in lib/closeUp.ts.
import { cleanup, render, screen } from '@testing-library/react';
import SupportingText from '@/components/footsteps/overlays/SupportingText';
import { TREES_FROM_ZOOM } from '@/components/footsteps/layers/close3d/treeFeature';
import { closeUpRules, NO_CLOSE_UP_FLAGS, type CloseUpFlags, type CloseUpRules } from '@/lib/closeUp';
import type { Imagined } from '@/lib/close3dNote';
import { resetFlags } from '@/lib/flags';
import { hasLandUse } from '@/lib/provenance';

afterEach(() => {
  cleanup();
  resetFlags();
  window.history.replaceState(null, '', '/');
});

/** The close-up note's label and hover text at an address. */
function noteAt(query: string): { label: string; title: string } {
  cleanup();
  resetFlags();
  window.history.replaceState(null, '', `/?${query}`);
  const view = { zoom: 16, longitude: 0, latitude: 0 };
  render(<SupportingText dotCount={1} totalPopulation={1} viewState={view} year={1000} now={new Date('2026-06-21T12:00:00Z')} close3d />);
  const note = screen.getByTestId('close3d-note');
  return { label: note.textContent ?? '', title: note.getAttribute('title') ?? '' };
}

const FLAG_NAMES = Object.keys(NO_CLOSE_UP_FLAGS) as (keyof CloseUpFlags)[];
const flagsAt = (on: boolean) => FLAG_NAMES.map((name) => `${name}=${on ? 1 : 0}`);

/** Close-up flags the note says nothing about, and why that is honest. A new layer that draws something belongs in the note. */
const SILENT: Partial<Record<keyof CloseUpFlags, string>> = {
  close3d: 'the note shows only while the close-up is on screen',
  shelters: 'dwellings are described in the settlement note (SettlementNote)',
  smoke: 'hearth smoke is described in the settlement note (SettlementNote)',
  terrain_tiles: 'measured photo colour, nothing imagined',
};

test('every close-up flag changes what the note says, or is listed with why it need not', () => {
  const all = flagsAt(true);
  const full = noteAt(all.join('&'));
  const silent = FLAG_NAMES.filter((name) => {
    const without = noteAt(all.map((q) => (q.startsWith(`${name}=`) ? `${name}=0` : q)).join('&'));
    return without.label === full.label && without.title === full.title;
  });
  expect(silent.sort()).toEqual(Object.keys(SILENT).sort());
});

type View = { zoom: number; settlements: boolean; year: number };

/** How the label names each imagined layer, and when that layer is really drawn. A new one in `Imagined` must be given both. */
const LAYERS: Record<keyof Imagined, { said: RegExp; drawn: (rules: CloseUpRules, view: View) => boolean }> = {
  ground: { said: /surface/, drawn: (r) => r.on },
  weather: { said: /weather/, drawn: (r) => r.on },
  trees: { said: /trees/, drawn: (r, v) => r.on && v.zoom >= TREES_FROM_ZOOM },
  sky: { said: /light/, drawn: (r) => r.lit },
  fields: { said: /fields and paths/, drawn: (r, v) => r.fields && hasLandUse(v.year) },
  herds: { said: /(?<!wild )herds/, drawn: (r) => r.herds },
  wild: { said: /wild herds/, drawn: (r) => r.wild },
};

/** Street zoom, past where each layer has started (TREES_FROM_ZOOM, lib/closeUp.ts HERD_ZOOM and WILD_ZOOM). */
const STREET_ZOOM = 17;
const EVERYTHING: View = { zoom: STREET_ZOOM, settlements: true, year: 1000 };

/** The layers the label names at a view where they are not drawn. */
function namedButNotDrawn(view: View): string[] {
  const { label } = noteAt([...flagsAt(true), `settlements=${view.settlements ? 1 : 0}`].join('&'));
  const flags = Object.fromEntries(FLAG_NAMES.map((name) => [name, true])) as CloseUpFlags;
  const rules = closeUpRules(flags, { zoom: view.zoom, globe: false, settlements: view.settlements });
  return (Object.keys(LAYERS) as (keyof Imagined)[]).filter((name) => LAYERS[name].said.test(label) && !LAYERS[name].drawn(rules, view));
}

it('names every imagined layer, and no undrawn one, where all of them are drawn', () => {
  const { label } = noteAt(flagsAt(true).join('&'));
  for (const [name, { said }] of Object.entries(LAYERS)) expect([name, said.test(label)]).toEqual([name, true]);
  expect(namedButNotDrawn(EVERYTHING)).toEqual([]);
});

// KNOWN FAILURES (bug C): the label is built from the flags alone, so it ignores zoom, year and ?settlements=. Fixing it changes words
// on screen, so it is recorded here. Delete an entry when it is fixed; never add one for a new layer.
test.each([
  ['zoomed out to 9', { ...EVERYTHING, zoom: 9 }, ['trees', 'herds', 'wild']],
  ['with ?settlements=0', { ...EVERYTHING, settlements: false }, ['fields', 'herds', 'wild']],
  ['before HYDE, when there is no land use', { ...EVERYTHING, year: -20000 }, ['fields']],
])('%s, the label names only the recorded layers it does not draw', (_, view, known) => {
  expect(namedButNotDrawn(view)).toEqual(known);
});
