// The page's URL flags as one record, for the globe (components/footsteps/hooks/usePageFlags.ts reads it once, after mount).
// Which flags are on by default, and what each does, is lib/flagRegistry.js (docs/ops/flags.md); this only gathers the answers.
import { recordOf, type FlagSnapshot, type RecordedFlagName, type RecordOf } from './flags';
import { NO_CLOSE_UP_FLAGS, type CloseUpFlags } from './closeUp';
import { parseDwellingLook, PLAIN_LOOK, type DwellingLook } from './dwellingLook';
import { pixelRatioFrom, type PixelRatio } from './frameRate';
import { PEOPLE_MODES, type PeopleMode } from '@/components/footsteps/hooks/peopleView';

/** The look follows zoom ('auto'). `?mode=units|grid` is a debug override and also reveals the mode button. */
export const DEFAULT_RENDER_MODE: PeopleMode = 'auto';

export type PageFlags = RecordOf<'page'> & Readonly<{
  /** `?mode=`: the people look, `auto` unless the URL fixes one. */
  renderMode: PeopleMode;
  /** `?mode=` is in the URL at all: show the debug mode button. */
  debugModes: boolean;
  /** `?dpr=`: the canvas pixel ratio (lib/frameRate.ts). */
  pixelRatio: PixelRatio;
  /** The close-up's own flags (lib/closeUp.ts). */
  closeUp: CloseUpFlags;
  /** `?dwellings=` preview options (lib/dwellingLook.ts). */
  dwellingLook: DwellingLook;
}>;

/** What the static HTML and the first client render use, before the address is read: the values the page always started from
 * (most off, the ones that only hide something on). Kept as they were so the first render does not change. */
export const FIRST_RENDER_FLAGS: PageFlags = Object.freeze({
  ...recordOf('page', (flag) => 'firstRender' in flag),
  renderMode: DEFAULT_RENDER_MODE,
  debugModes: false,
  pixelRatio: true,
  closeUp: NO_CLOSE_UP_FLAGS,
  dwellingLook: PLAIN_LOOK,
});

function renderModeOf(value: string | null): PeopleMode {
  return PEOPLE_MODES.includes(value as PeopleMode) ? (value as PeopleMode) : DEFAULT_RENDER_MODE;
}

/** Every flag the globe reads, from one snapshot of the address (lib/flags.ts `flags()`). */
export function readPageFlags(page: FlagSnapshot): PageFlags {
  return {
    ...recordOf('page', (flag) => page.enabled(flag.name)),
    renderMode: renderModeOf(page.value('mode')),
    debugModes: page.value('mode') !== null,
    pixelRatio: pixelRatioFrom(page.value('dpr')),
    closeUp: recordOf('closeUp', (flag) => page.enabled(flag.name)),
    dwellingLook: parseDwellingLook(page.value('dwellings')),
  };
}

/** The same flags with one of them changed. The close-up's keep their object unless it is theirs, so what is memoised on it stays. */
export function withPageFlag<P extends PageFlags>(page: P, name: RecordedFlagName, on: boolean): P {
  return name in page.closeUp ? { ...page, closeUp: { ...page.closeUp, [name]: on } } : { ...page, [name]: on };
}

/** Whether a flag of the page is on now. */
export const pageFlag = (page: PageFlags, name: RecordedFlagName): boolean => ({ ...page.closeUp, ...page })[name];
