// The page's URL flags as one record, for the globe (components/footsteps/hooks/usePageFlags.ts reads it once, after mount).
// Which flags are on by default, and what each does, is lib/flagRegistry.js (docs/ops/flags.md); this only gathers the answers.
import type { FlagSnapshot } from './flags';
import { NO_CLOSE_UP_FLAGS, type CloseUpFlags } from './closeUp';
import { parseDwellingLook, PLAIN_LOOK, type DwellingLook } from './dwellingLook';
import { pixelRatioFrom, type PixelRatio } from './frameRate';
import { PEOPLE_MODES, type PeopleMode } from '@/components/footsteps/hooks/peopleView';

/** The look follows zoom ('auto'). `?mode=units|grid` is a debug override and also reveals the mode button. */
export const DEFAULT_RENDER_MODE: PeopleMode = 'auto';

export type PageFlags = Readonly<{
  /** `?mode=`: the people look, `auto` unless the URL fixes one. */
  renderMode: PeopleMode;
  /** `?mode=` is in the URL at all: show the debug mode button. */
  debugModes: boolean;
  settlements: boolean;
  hover: boolean;
  routine: boolean;
  pastwater: boolean;
  ice: boolean;
  spread: boolean;
  explain: boolean;
  fps: boolean;
  /** `?dpr=`: the canvas pixel ratio (lib/frameRate.ts). */
  pixelRatio: PixelRatio;
  avatar: boolean;
  sheet: boolean;
  humans: boolean;
  tags: boolean;
  /** Imagined names on person tags, villages and person cards (lib/names.ts); `?names=0` turns them off. */
  names: boolean;
  theirgroup: boolean;
  lived: boolean;
  knew: boolean;
  /** `?follow=1`: play a person's day (lib/followDay.ts). */
  follow: boolean;
  /** `?sound=1`: the Sound button (lib/soundscape.ts). */
  sound: boolean;
  /** The close-up's own flags (lib/closeUp.ts). */
  closeUp: CloseUpFlags;
  /** `?dwellings=` preview options (lib/dwellingLook.ts). */
  dwellingLook: DwellingLook;
}>;

/** What the static HTML and the first client render use, before the address is read: the values the page always started from
 * (most off, the ones that only hide something on). Kept as they were so the first render does not change. */
export const FIRST_RENDER_FLAGS: PageFlags = Object.freeze({
  renderMode: DEFAULT_RENDER_MODE,
  debugModes: false,
  settlements: true,
  hover: true,
  routine: false,
  pastwater: false,
  ice: false,
  spread: false,
  explain: false,
  fps: false,
  pixelRatio: true,
  avatar: false,
  sheet: false,
  humans: true,
  tags: true,
  names: false,
  theirgroup: false,
  lived: false,
  knew: false,
  follow: false,
  sound: false,
  closeUp: NO_CLOSE_UP_FLAGS,
  dwellingLook: PLAIN_LOOK,
});

function renderModeOf(value: string | null): PeopleMode {
  return PEOPLE_MODES.includes(value as PeopleMode) ? (value as PeopleMode) : DEFAULT_RENDER_MODE;
}

/** Every flag the globe reads, from one snapshot of the address (lib/flags.ts `flags()`). */
export function readPageFlags(page: FlagSnapshot): PageFlags {
  return {
    renderMode: renderModeOf(page.value('mode')),
    debugModes: page.value('mode') !== null,
    settlements: page.enabled('settlements'),
    hover: page.enabled('hover'),
    routine: page.enabled('routine'),
    pastwater: page.enabled('pastwater'),
    ice: page.enabled('ice'),
    spread: page.enabled('spread'),
    explain: page.enabled('explain'),
    fps: page.enabled('fps'),
    pixelRatio: pixelRatioFrom(page.value('dpr')),
    avatar: page.enabled('avatar'),
    sheet: page.enabled('sheet'),
    humans: page.enabled('humans'),
    tags: page.enabled('tags'),
    names: page.enabled('names'),
    theirgroup: page.enabled('theirgroup'),
    lived: page.enabled('lived'),
    knew: page.enabled('knew'),
    follow: page.enabled('follow'),
    sound: page.enabled('sound'),
    closeUp: {
      close3d: page.enabled('close3d'),
      sky: page.enabled('sky'),
      shelters: page.enabled('shelters'),
      trees: page.enabled('trees'),
      fields: page.enabled('fields'),
      smoke: page.enabled('smoke'),
      ground: page.enabled('ground'),
      weather: page.enabled('weather'),
      rivers: page.enabled('rivers'),
      terrain_tiles: page.enabled('terrain_tiles'),
      herds: page.enabled('herds'),
      wild: page.enabled('wild'),
    },
    dwellingLook: parseDwellingLook(page.value('dwellings')),
  };
}
