// The one module that reads and writes the page's address: nothing else touches `window.location` or `history`
// (lib/guards/oneAddress.test.ts). What a link carries, its rounding and what bad input opens: docs/ops/shared-links.md.
// The switches in a query string are parsed by lib/flags.ts, which asks this module for the browser's.
import { OPENING } from './constants';
import { FLAGS } from './flagRegistry';
import type { MenuFlag } from './flagChoices';
import type { Alias, FlagName, FlagSnapshot } from './flags';
import { clockIn } from './solarClock';
import { clampTime } from './time';
import { DEFAULT_DIAL_HOUR, sunSide, wrapHour, type SunSide } from './timeOfDay';
import { limitView, LONGITUDE_LIMIT } from './viewLimits';

export interface ViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

/** What a link says about the view, besides its switches. */
export type SharedView = Readonly<{
  year: number;
  latitude: number;
  longitude: number;
  zoom: number;
  /** The local sun hour at the view's centre; null while the address runs the clock (`?utc=`, `?warp=`). */
  hour: number | null;
  /** The hemisphere whose day the dial's sun is on (lib/timeOfDay.ts); null with `hour`. Panning never moves it. */
  sun: SunSide | null;
  globe: boolean;
}>;

/** How finely a link is written: 1e-5 degrees is about a metre, 0.001 zoom moves a point 700 px from the centre by half a pixel, 0.01 hours is 36 seconds. */
export const DEGREE_DECIMALS = 5;
export const ZOOM_DECIMALS = 3;
export const HOUR_DECIMALS = 2;

/** The map must have rested this long before its view is written, so a drag or a scrub writes once. Safari refuses more than
 * 100 history writes in 30 seconds. */
export const ADDRESS_SETTLE_MS = 400;

/** The parameters that name a view. A link with any of them opens as written, not as this browser's saved choices would have it. */
export const VIEW_KEYS: readonly (FlagName | Alias)[] = FLAGS.flatMap((f) => (f.kind === 'view' ? [f.name, ...('aliases' in f ? f.aliases : [])] : []));

const FULL_TURN = 2 * LONGITUDE_LIMIT;
const HOURS_PER_DAY = 24;

// --- reading ---------------------------------------------------------------------------------------------------------

/** A parameter as a number: NaN when it is missing, blank or not a finite number. Self-contained: inlined in the page head. */
export function numberIn(value: string | null): number {
  const n = value === null || value.trim() === '' ? NaN : Number(value);
  return Number.isFinite(n) ? n : NaN;
}

const orElse = (n: number, fallback: number) => (Number.isNaN(n) ? fallback : n);

/** `?year=` held to the time bar, or the opening year. */
export function readYear(q: FlagSnapshot): number {
  return clampTime(orElse(numberIn(q.value('year')), OPENING.year));
}

/** A longitude off the map is the same meridian once round the world. */
const wrapLongitude = (lon: number) =>
  Math.abs(lon) <= LONGITUDE_LIMIT ? lon : ((((lon + LONGITUDE_LIMIT) % FULL_TURN) + FULL_TURN) % FULL_TURN) - LONGITUDE_LIMIT;

/** `?lat=`, `?lon=` (or `lng`) and `?zoom=` (or `z`), each the opening view's when it is no number (further out on a narrow
 * screen), all held to where the map may go (lib/viewLimits.ts). Straight down, north up: a link carries no tilt. */
export function readCamera(q: FlagSnapshot): ViewState {
  const narrow = typeof window !== 'undefined' && window.innerWidth < OPENING.narrowBelowPx;
  return limitView({
    latitude: orElse(numberIn(q.value('lat')), OPENING.latitude),
    longitude: wrapLongitude(orElse(numberIn(q.value('lon') || q.value('lng')), OPENING.longitude)),
    zoom: orElse(numberIn(q.value('zoom') || q.value('z')), narrow ? OPENING.narrowZoom : OPENING.zoom),
  });
}

/** `?hour=21.5`, folded into a day; null when the address has none. */
export function readHour(q: FlagSnapshot): number | null {
  const hour = numberIn(q.value('hour'));
  return Number.isNaN(hour) ? null : wrapHour(hour);
}

/** Where the time-of-day dial starts: `?hour=`, or mid-morning; null when `?utc=` or `?warp=` run the clock instead. */
export function openingHour(q: FlagSnapshot): number | null {
  const { utc, warp } = clockIn(q);
  return readHour(q) ?? (utc === null && warp === null ? DEFAULT_DIAL_HOUR : null);
}

/** The hemisphere the dial's sun starts on: `?sun=`, else the one the address's latitude is in. */
export function openingSunSide(q: FlagSnapshot): SunSide {
  const said = q.value('sun');
  return said === 'north' || said === 'south' ? said : sunSide(readCamera(q).latitude);
}

/** The globe or the flat map: what a link to a view says (`?globe=1`), else what this browser last chose. */
export function readGlobe(q: FlagSnapshot, saved: boolean): boolean {
  return VIEW_KEYS.some((key) => q.value(key) !== null) ? q.value('globe') === '1' : saved;
}

/** The whole view an address opens. */
export function openingView(q: FlagSnapshot, savedGlobe: boolean): SharedView {
  const { latitude, longitude, zoom } = readCamera(q);
  const hour = openingHour(q);
  return { year: readYear(q), latitude, longitude, zoom, hour, sun: hour === null ? null : openingSunSide(q), globe: readGlobe(q, savedGlobe) };
}

// --- writing ---------------------------------------------------------------------------------------------------------

/** `+ 0` turns -0 into 0, so a view reads back as it was written. */
const rounded = (n: number, decimals: number) => Number(n.toFixed(decimals)) + 0;

/** The view as a link says it: within the limits, then rounded. The zoom is rounded first, since it sets how far east or west
 * the map may go. */
export function linkView({ year, latitude, longitude, zoom, hour, sun, globe }: SharedView): SharedView {
  const z = rounded(limitView({ latitude, longitude, zoom }).zoom, ZOOM_DECIMALS);
  const at = limitView({ latitude, longitude, zoom: z });
  return {
    year: Math.round(clampTime(year)) + 0,
    latitude: rounded(at.latitude, DEGREE_DECIMALS),
    longitude: rounded(at.longitude, DEGREE_DECIMALS),
    zoom: z,
    // Folded before rounding, so 23.999 is 0 and the folding's float error is rounded away.
    hour: hour === null ? null : rounded(wrapHour(hour), HOUR_DECIMALS) % HOURS_PER_DAY,
    sun,
    globe,
  };
}

/** Put a view in an address. Switches and anything else already there stay. */
export function writeView(url: URL, view: SharedView): URL {
  const { year, latitude, longitude, zoom, hour, sun, globe } = linkView(view);
  const q = url.searchParams;
  q.delete('lng');
  q.delete('z');
  q.set('year', String(year));
  q.set('lat', String(latitude));
  q.set('lon', String(longitude));
  q.set('zoom', String(zoom));
  // Mid-morning is what a link without an hour opens at, unless a clock in the address would win over it.
  if (hour === null || (hour === DEFAULT_DIAL_HOUR && !q.has('utc') && !q.has('warp'))) q.delete('hour');
  else q.set('hour', String(hour));
  // Said only when the latitude written would open the other hemisphere's sun.
  if (sun === null || sun === sunSide(latitude)) q.delete('sun');
  else q.set('sun', sun);
  if (globe) q.set('globe', '1');
  else q.delete('globe');
  return url;
}

/** Set a switch's parameter: present when it differs from its default, absent otherwise. */
export function withFlag(url: URL, flag: Pick<MenuFlag, 'name' | 'on' | 'defaultOn'>, on: boolean): URL {
  if (on !== Boolean(flag.defaultOn)) url.searchParams.set(flag.name, flag.on);
  else url.searchParams.delete(flag.name);
  return url;
}

/** `?mode=`: the people look, absent for the zoom-chosen one (`auto`). */
export function withMode(url: URL, mode: string): URL {
  if (mode === 'auto') url.searchParams.delete('mode');
  else url.searchParams.set('mode', mode);
  return url;
}

// --- the browser -----------------------------------------------------------------------------------------------------

export const addressSearch = (): string => window.location.search;

/** Rewrite the current history entry. Never adds one, so Back and Forward step between the addresses opened. */
export function replaceAddress(change: (url: URL) => URL): void {
  try {
    window.history.replaceState(null, '', change(new URL(window.location.href)));
  } catch {
    // A URL the browser will not let us rewrite (or too many writes at once): the address stays as it was.
  }
}

/** Load the page at a changed address, as a new history entry. */
export function openAddress(change: (url: URL) => URL): void {
  window.location.assign(change(new URL(window.location.href)).toString());
}

/** Write remembered choices into the address for switches it does not already name, unless it names a view (`viewKeys`): a
 * shared link then shows the same thing to everyone. Self-contained: inlined in the page head (lib/flagChoices.ts).
 * `flags` is [name, on value, defaultOn] per feature. */
export function applyFlagChoices(flags: [string, string, boolean][], key: string, viewKeys: readonly string[]): void {
  try {
    const choices = JSON.parse(window.localStorage.getItem(key) || '{}') || {};
    const url = new URL(window.location.href);
    if (viewKeys.some((name) => url.searchParams.has(name))) return;
    let changed = false;
    for (const [name, on, defaultOn] of flags) {
      if (url.searchParams.has(name) || typeof choices[name] !== 'boolean') continue;
      if (choices[name] !== defaultOn) {
        url.searchParams.set(name, on);
        changed = true;
      }
    }
    if (changed) window.history.replaceState(null, '', url.toString());
  } catch {
    // No storage, or a URL the browser will not let us rewrite: the page loads with its own parameters.
  }
}

/** The page-head line that parses the address once, before any script loads. `parse` and `registry` are source text
 * (lib/firstLoadPreload.ts). */
export const headSnapshotScript = (parse: string, registry: string): string => `window.__footstepsFlags=(${parse})(location.search,${registry});`;
