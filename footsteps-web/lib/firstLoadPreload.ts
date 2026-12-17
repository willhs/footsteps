// The images the first view waits for, started with the HTML instead of after the scripts (docs/ops/first-load.md).
// app/layout.tsx inlines `firstLoadUrls` and `bracketIn` (lib/time.ts) in the page head as source text, so both must be
// self-contained: no imports or outside names inside them. The tables they need are passed in as JSON.
import { FLAGS } from './flagRegistry';
import { flags, parseFlags, type FlagSnapshot } from './flags';
import { DEFAULT_TIME, HYDE_GRID_VERSION, MODELLED_GRID_VERSION, PEOPLE_YEARS, TERRAIN_VERSION, TERRAIN_YEARS } from './constants';
import { ADJUSTED_VERSION } from './adjustedSpread';
import { ADJUSTED_SPREAD_YEARS, HYDE_MIN } from './provenance';
import { PAST_WATER_SCENARIOS } from './pastWater';
import { TIME_MAX, TIME_MIN, bracketIn } from './time';

export type PreloadTables = {
  peopleYears: readonly number[];
  terrainYears: readonly number[];
  /** First HYDE year: land use exists from here (gridData.ts `readLandUse`). The head script cannot import lib/provenance.ts, so it
   * compares years with this copy of its edge; firstLoadPreload.test.ts checks the two agree. */
  hydeMin: number;
  timeMin: number;
  timeMax: number;
  defaultTime: number;
  terrainVersion: number;
  /** People years read from `/grid/adjusted/` instead with the climate-adjusted spread (on unless `?spread=0`). */
  adjustedYears: readonly number[];
  adjustedVersion: number;
  /** Cache buster of the modelled (before `hydeMin`) people images. */
  modelledVersion: number;
  /** Cache buster of the HYDE people and land-use images. */
  hydeVersion: number;
  /** Earth years read from `/terrain/pastwater/` instead with past water (on unless `?pastwater=0`). */
  pastWaterEarthYears: readonly number[];
};

export const PRELOAD_TABLES: PreloadTables = {
  peopleYears: PEOPLE_YEARS,
  terrainYears: TERRAIN_YEARS,
  hydeMin: HYDE_MIN,
  timeMin: TIME_MIN,
  timeMax: TIME_MAX,
  defaultTime: DEFAULT_TIME,
  terrainVersion: TERRAIN_VERSION,
  adjustedYears: ADJUSTED_SPREAD_YEARS,
  adjustedVersion: ADJUSTED_VERSION,
  modelledVersion: MODELLED_GRID_VERSION,
  hydeVersion: HYDE_GRID_VERSION,
  pastWaterEarthYears: [...new Set(PAST_WATER_SCENARIOS.flatMap((s) => s.terrain.years))],
};

/**
 * The people images (and HYDE land use) of the two data years either side of the opening year, and the two Earth images
 * either side of it: exactly what the firelight and the globe fetch first (usePresenceLayers, gridData, useTerrainLayers).
 * The adjusted spread and past water (on unless `?spread=0` / `?pastwater=0`) read
 * other addresses for some years (gridData.ts `gridUrl`, useTerrainLayers.ts `terrainUrl`): the adjusted images are preloaded
 * instead, the past-water Earth images are left out.
 */
export function firstLoadUrls(
  search: string,
  t: PreloadTables,
  bracket: (years: readonly number[], time: number) => { y0: number; y1: number },
  readFlags: (search: string) => FlagSnapshot = flags,
): string[] {
  const q = readFlags(search);
  const spread = q.enabled('spread');
  const pastWater = q.enabled('pastwater');
  const asked = Number(q.value('year') ?? NaN); // as app/page.tsx reads it
  const time = Number.isFinite(asked) ? Math.min(t.timeMax, Math.max(t.timeMin, asked)) : t.defaultTime;
  const people = bracket(t.peopleYears, time);
  const earth = bracket(t.terrainYears, time);
  // The Earth first: it is a tenth of the bytes and the globe waits only for it.
  const urls: string[] = [];
  // A past-water year is not preloaded: its image may not be published (the app then falls back to the ordinary one), and a
  // preload of either could be the wasted one.
  for (const y of earth.y0 === earth.y1 ? [earth.y0] : [earth.y0, earth.y1]) if (!(pastWater && t.pastWaterEarthYears.indexOf(y) >= 0)) urls.push(`/terrain/earth_${y}.webp?v=${t.terrainVersion}`);
  for (const y of people.y0 === people.y1 ? [people.y0] : [people.y0, people.y1]) {
    urls.push(
      spread && t.adjustedYears.indexOf(y) >= 0
        ? `/grid/adjusted/humans_${y}.webp?v=${t.adjustedVersion}`
        : `/grid/humans_${y}.webp?v=${y < t.hydeMin ? t.modelledVersion : t.hydeVersion}`,
    );
    if (y >= t.hydeMin) urls.push(`/grid/landuse_${y}.png?v=${t.hydeVersion}`);
  }
  return urls;
}

/**
 * The inline head script: adds a `<link rel=preload as=fetch>` per image (the app reads them with `fetch`), the Earth at high priority.
 * Not on /about, which shares the head but draws no map.
 */
export function preloadScript(): string {
  return `try{window.__footstepsFlags=(${parseFlags.toString()})(location.search,${JSON.stringify(FLAGS)});if(!/^\\/about/.test(location.pathname))(${firstLoadUrls.toString()})('',${JSON.stringify(PRELOAD_TABLES)},${bracketIn.toString()},function(){return window.__footstepsFlags;}).forEach(function(u){var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';if(u.indexOf('/terrain/')===0)l.setAttribute('fetchpriority','high');l.href=u;document.head.appendChild(l)})}catch(e){}`;
}
