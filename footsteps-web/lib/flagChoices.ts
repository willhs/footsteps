import { applyFlagChoices, VIEW_KEYS } from './address';
import { FLAGS } from './flagRegistry';
import type { BooleanFlagName } from './flags';

// Features you can turn on and off from the map controls (components/ui/WhatToDraw.tsx), remembered in this browser.
// Every feature still reads its URL parameter at load (docs/ops/flags.md), so the choices are applied by writing them into the
// URL before anything reads it: app/layout.tsx inlines `applyFlagChoices` (lib/address.ts) in the page head as source text.
// A parameter already in the URL wins over a remembered choice, and a link that names a view gets none of them.

/** One feature in the menu: its URL parameter, the value that turns it on, and whether it is on without the parameter. */
export type MenuFlag = {
  name: BooleanFlagName;
  on: string;
  label: string;
  group: 'Close-up' | 'People' | 'Data' | 'Extras';
  hint: string;
  /** On unless the parameter turns it off (`name=0`). */
  defaultOn?: boolean;
  /** Changes without a reload (the menu calls back instead). */
  live?: boolean;
};

/** The features that change without a reload (hooks/usePageFlags.ts `setLive`). */
export type LiveFlagName = Extract<(typeof FLAGS)[number], { menu: { live: true } }>['name'];

export const FLAG_CHOICES_KEY = 'footsteps.flags.v1';

export const MENU_FLAGS: readonly MenuFlag[] = FLAGS.flatMap((flag) =>
  'menu' in flag ? [{ ...flag.menu, name: flag.name, on: flag.on, defaultOn: flag.kind === 'off-switch' }] : [],
);

/** The short menu: one switch in plain words for the features that go together. On while any of them is. */
export const QUICK_SWITCHES: readonly { label: string; hint: string; names: readonly BooleanFlagName[] }[] = [
  { label: 'Other humans', hint: 'Neanderthals, Denisovans and others, until each was last seen', names: ['humans'] },
  { label: 'Trees and fields', hint: 'Trees by biome, fields, gardens and paths, close in (imagined)', names: ['trees', 'fields'] },
  { label: 'Weather', hint: 'Cloud shadows and wind in the grass, close in (imagined)', names: ['weather'] },
  { label: 'Smoke and fires', hint: 'Smoke from each hearth, and firelight at night (imagined)', names: ['smoke'] },
  { label: 'Ice and old lakes', hint: 'Dated ice sheets, past lakes and coasts', names: ['ice', 'pastwater'] },
  { label: 'Animals', hint: 'Herds by the camps and wild animals passing, close in (imagined)', names: ['herds', 'wild'] },
  { label: 'Sound', hint: 'Wind, water, birds, fires and work, from what is on screen (imagined)', names: ['sound'] },
];

/** The remembered choices: parameter name → on. Empty when storage is unavailable. */
export function readChoices(storage: Pick<Storage, 'getItem'> | null): Record<string, boolean> {
  try {
    const parsed = JSON.parse(storage?.getItem(FLAG_CHOICES_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Remember one choice; a choice equal to the default is forgotten. */
export function rememberChoice(storage: Pick<Storage, 'getItem' | 'setItem'> | null, flag: Pick<MenuFlag, 'name' | 'defaultOn'>, on: boolean): void {
  try {
    const choices = readChoices(storage);
    if (on === Boolean(flag.defaultOn)) delete choices[flag.name];
    else choices[flag.name] = on;
    storage?.setItem(FLAG_CHOICES_KEY, JSON.stringify(choices));
  } catch {
    // Private windows and blocked storage: the choice lasts for this page only.
  }
}

/** The page-head script: `applyFlagChoices` with the menu's features. */
export function flagChoicesScript(): string {
  const flags = MENU_FLAGS.map((f) => [f.name, f.on, Boolean(f.defaultOn)]);
  return `(${applyFlagChoices.toString()})(${JSON.stringify(flags)},${JSON.stringify(FLAG_CHOICES_KEY)},${JSON.stringify(VIEW_KEYS)});`;
}
