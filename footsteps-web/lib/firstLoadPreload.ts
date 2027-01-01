// The images the first view waits for, started with the HTML instead of after the scripts (docs/ops/first-load.md).
// app/layout.tsx inlines `firstLoadUrls`, and `bracketIn` and `drawnYears` (lib/time.ts) in the page head as
// source text, so all must be self-contained: no imports or outside names inside them. What they need is passed in.
import { headSnapshotScript, numberIn } from './address';
import { flags, PARSED_FLAGS, parseFlags, type FlagSnapshot } from './flags';
import { DEFAULT_TIME, PEOPLE_YEARS, TERRAIN_YEARS } from './constants';
import { dataTemplate } from './dataFiles';
import { ADJUSTED_SPREAD_YEARS, HYDE_MIN } from './provenance';
import { PAST_WATER_SCENARIOS } from './pastWater';
import { TIME_MAX, TIME_MIN, bracketIn, drawnYears } from './time';

export type PreloadTables = {
  peopleYears: readonly number[];
  terrainYears: readonly number[];
  /** First HYDE year: land use exists from here (gridData.ts `readLandUse`). The head script cannot import lib/provenance.ts, so it
   * compares years with this copy of its edge; firstLoadPreload.test.ts checks the two agree. */
  hydeMin: number;
  timeMin: number;
  timeMax: number;
  defaultTime: number;
  /** People years read from the adjusted image instead with the climate-adjusted spread (on unless `?spread=0`). */
  adjustedYears: readonly number[];
  /** Earth years with their own past-water image instead with past water (on unless `?pastwater=0`). */
  pastWaterEarthYears: readonly number[];
  /** Addresses from lib/dataFiles.json, each with its `?v=` and a `{year}` to fill. */
  urls: { earth: string; modelledPeople: string; people: string; adjustedPeople: string; landUse: string };
};

export const PRELOAD_TABLES: PreloadTables = {
  peopleYears: PEOPLE_YEARS,
  terrainYears: TERRAIN_YEARS,
  hydeMin: HYDE_MIN,
  timeMin: TIME_MIN,
  timeMax: TIME_MAX,
  defaultTime: DEFAULT_TIME,
  adjustedYears: ADJUSTED_SPREAD_YEARS,
  pastWaterEarthYears: [...new Set(PAST_WATER_SCENARIOS.flatMap((s) => s.terrain.years))],
  urls: {
    earth: dataTemplate('terrain', 'earth'),
    modelledPeople: dataTemplate('modelledGrids', 'people'),
    people: dataTemplate('hydeGrids', 'people'),
    adjustedPeople: dataTemplate('adjustedSpread', 'people'),
    landUse: dataTemplate('hydeGrids', 'landUse'),
  },
};

/** The rules the preload shares with the app, passed in because the head script cannot import them. */
export type PreloadRules = {
  bracket: (years: readonly number[], time: number) => { y0: number; y1: number; f: number };
  drawn: typeof drawnYears;
  number: typeof numberIn;
};

/** Whether the address opens on the groups, not the far-out firelight (the opening view, without `?zoom=`, is far out). */
export function opensOnGroups(q: FlagSnapshot, groupsZoom: number): boolean {
  const mode = q.value('mode');
  if (mode === 'units' || mode === 'grid') return mode === 'units';
  return numberIn(q.value('zoom') || q.value('z')) >= groupsZoom;
}

/**
 * The people images (and HYDE land use) and the Earth images of the data years that show at the opening year (one at a data
 * year, two between): exactly what the firelight and the globe wait for (usePresenceLayers, gridData, useTerrainLayers). A link
 * that opens on the groups shows the same first: the other year they morph from waits behind these (`holdGroups`).
 * The adjusted spread and past water (on unless `?spread=0` / `?pastwater=0`) read
 * other addresses for some years (gridData.ts `gridUrl`, useTerrainLayers.ts `terrainUrl`): the adjusted images are preloaded
 * instead, the past-water Earth images are left out.
 */
export function firstLoadUrls(
  search: string,
  t: PreloadTables,
  rules: PreloadRules,
  readFlags: (search: string) => FlagSnapshot = flags,
): string[] {
  const q = readFlags(search);
  const spread = q.enabled('spread');
  const pastWater = q.enabled('pastwater');
  const asked = rules.number(q.value('year')); // as lib/address.ts `readYear` reads it
  const time = Number.isNaN(asked) ? t.defaultTime : Math.min(t.timeMax, Math.max(t.timeMin, asked));
  const people = rules.bracket(t.peopleYears, time);
  const earth = rules.bracket(t.terrainYears, time);
  // The Earth first: it is a tenth of the bytes and the globe waits only for it.
  const urls: string[] = [];
  // A past-water year is not preloaded: its image may not be published (the app then falls back to the ordinary one), and a
  // preload of either could be the wasted one.
  const at = (template: string, year: number) => template.replace('{year}', String(year));
  for (const y of rules.drawn(earth)) if (!(pastWater && t.pastWaterEarthYears.indexOf(y) >= 0)) urls.push(at(t.urls.earth, y));
  for (const y of rules.drawn(people)) {
    const image = spread && t.adjustedYears.indexOf(y) >= 0 ? t.urls.adjustedPeople : y < t.hydeMin ? t.urls.modelledPeople : t.urls.people;
    urls.push(at(image, y));
    if (y >= t.hydeMin) urls.push(at(t.urls.landUse, y));
  }
  return urls;
}

/**
 * Resolves once every image the head preloaded has arrived: its bytes are in, though nothing need have decoded them (which
 * takes a phone a while). Never resolves with nothing to watch, so race it against the reads themselves.
 */
export function preloadsArrived(): Promise<void> {
  const waiting = new Set(Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel=preload][as=fetch]'), (link) => link.href));
  return new Promise((resolve) => {
    if (!waiting.size || typeof PerformanceObserver === 'undefined') return;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) waiting.delete(entry.name);
      if (waiting.size) return;
      observer.disconnect();
      resolve();
    });
    observer.observe({ type: 'resource', buffered: true });
  });
}

/**
 * The inline head script: adds a `<link rel=preload as=fetch>` per image (the app reads them with `fetch`), the Earth at high priority.
 * Not on /about, which shares the head but draws no map.
 */
export function preloadScript(): string {
  return `try{${headSnapshotScript(parseFlags.toString(), JSON.stringify(PARSED_FLAGS))}if(!/^\\/about/.test(location.pathname))(${firstLoadUrls.toString()})('',${JSON.stringify(PRELOAD_TABLES)},{bracket:${bracketIn.toString()},drawn:${drawnYears.toString()},number:${numberIn.toString()}},function(){return window.__footstepsFlags;}).forEach(function(u){var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';if(u.indexOf('/terrain/')===0)l.setAttribute('fetchpriority','high');l.href=u;document.head.appendChild(l)})}catch(e){}`;
}
