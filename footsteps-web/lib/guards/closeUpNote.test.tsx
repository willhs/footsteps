/** @jest-environment jsdom */
// The words on screen agree with what is drawn (docs/guides/common-mistakes.md). Past mistakes: rivers and town streets drawn with no
// label (df642bf); the close-up label naming trees, fields and herds that are not drawn (architecture review 2026-12, bug C).
// What "How we know this" says is built under each URL and view, from the same rules (lib/closeUp.ts) the close-up is drawn by.
import { closeUpRules, NO_CLOSE_UP_FLAGS, type CloseUpFlags } from '@/lib/closeUp';
import { close3dNote, type Imagined } from '@/lib/close3dNote';
import { flags, resetFlags } from '@/lib/flags';
import { howWeKnow } from '@/lib/howWeKnow';
import { readPageFlags } from '@/lib/pageFlags';

afterEach(() => {
  resetFlags();
  window.history.replaceState(null, '', '/');
});

/** The close-up's label, as the panel's imagined line says it, and its long note, at an address and view. */
function noteAt(query: string, at: { zoom: number; year: number } = { zoom: 16, year: 1000 }): { label: string; title: string } {
  resetFlags();
  window.history.replaceState(null, '', `/?${query}`);
  // As the page does it (FootstepsViz): the address's flags, the rules for the view, and the panel's words built from them.
  const page = readPageFlags(flags());
  const rules = closeUpRules(page.closeUp, { zoom: at.zoom, globe: false, settlements: page.settlements, mode: page.renderMode, year: at.year });
  const closeUp = rules.on ? close3dNote(rules) : null;
  const on = { settlements: true, shelters: false, smoke: false, names: false, otherHumans: false, closeUp, terrainTiles: false, dated: [] };
  const imagined = howWeKnow({ year: at.year, adjusted: false, on }).find((claim) => claim.tier === 'imagined')!;
  const title = imagined.more.find(({ text }) => text === closeUp?.title)?.text ?? '';
  return { label: imagined.says.split('Close in: ')[1] ?? '', title };
}

const FLAG_NAMES = Object.keys(NO_CLOSE_UP_FLAGS) as (keyof CloseUpFlags)[];
const flagsAt = (on: boolean) => FLAG_NAMES.map((name) => `${name}=${on ? 1 : 0}`);

/** Close-up flags the note says nothing about, and why that is honest. A new layer that draws something belongs in the note. */
const SILENT: Partial<Record<keyof CloseUpFlags, string>> = {
  shelters: 'dwellings are described in the settlement lines (lib/howWeKnow.ts)',
  smoke: 'hearth smoke is described in the settlement lines (lib/howWeKnow.ts)',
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

/** How the label names each imagined layer. A new one in `Imagined` must be given its words. */
const LAYERS: Record<keyof Imagined, RegExp> = {
  ground: /surface/,
  weather: /weather/,
  trees: /trees/,
  lit: /light/,
  fields: /fields and paths/,
  herds: /(?<!wild )herds/,
  wild: /wild herds/,
};

/** Street zoom, past where each layer has started (lib/closeUp.ts TREES_FROM_ZOOM, HERD_ZOOM and WILD_ZOOM). */
const EVERYTHING = { zoom: 17, year: 1000 };

it('names every imagined layer where all of them are drawn', () => {
  const { label } = noteAt(flagsAt(true).join('&'), EVERYTHING);
  for (const [name, said] of Object.entries(LAYERS)) expect([name, said.test(label)]).toEqual([name, true]);
});

// Bug C (architecture review 2026-12): the label was built from the flags alone, so it ignored zoom, year and ?settlements=.
test.each([
  ['zoomed out to 9', '', { ...EVERYTHING, zoom: 9 }, 'light, surface and weather'],
  ['at 11.2, before the people and their land', '', { ...EVERYTHING, zoom: 11.2 }, 'trees, light, surface and weather'],
  ['at street zoom', '', EVERYTHING, 'trees, light, surface, weather, fields and paths, herds and wild herds'],
  ['with ?settlements=0', 'settlements=0', EVERYTHING, 'trees, light, surface and weather'],
  ['with ?mode=grid, which draws no people', 'mode=grid', EVERYTHING, 'trees, light, surface and weather'],
  ['before HYDE, when there is no land use', '', { ...EVERYTHING, year: -20000 }, 'trees, light, surface, weather, herds and wild herds'],
])('%s, the label names what is drawn', (_, query, view, named) => {
  expect(noteAt([...flagsAt(true), query].join('&'), view).label).toBe(`${named}.`);
});
