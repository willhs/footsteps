import { numberIn } from './address';
import { PRELOAD_TABLES, firstLoadUrls, preloadScript, preloadsArrived } from './firstLoadPreload';
import { bracket, bracketIn, clampTime, drawnYears, terrainBracket } from './time';
import { DEFAULT_TIME } from './constants';
import { dataUrl } from './dataFiles';
import { hasLandUse } from './provenance';
import { gridUrl } from '@/components/footsteps/hooks/gridData';
import { landUseUrl } from '@/components/footsteps/hooks/landUseGrid';
import { adjustedSpreadYear } from './adjustedSpread';
import { pastWaterTerrainYear } from './pastWater';

const urls = (search: string) => firstLoadUrls(search, PRELOAD_TABLES, { bracket: bracketIn, drawn: drawnYears, number: numberIn });

/** What the app itself waits for at an opening time (usePresenceLayers, gridData, useTerrainLayers), with the adjusted
 * spread and past water on (the default) or off. */
function appFetches(time: number, { spread = true, pastWater = true } = {}): string[] {
  const p = bracket(time);
  const e = terrainBracket(time);
  const grid = (y: number) => gridUrl(y, spread && adjustedSpreadYear(y));
  const people = drawnYears(p).flatMap((y) => (hasLandUse(y) ? [grid(y), landUseUrl(y)] : [grid(y)]));
  const earth = drawnYears(e).filter((y) => !(pastWater && pastWaterTerrainYear(y))).map((y) => dataUrl('terrain', 'earth', { year: y }));
  return [...earth, ...people];
}

describe('firstLoadUrls', () => {
  it('preloads what the default view shows: one year, though it sits between two pairs', () => {
    expect(urls('')).toEqual(appFetches(DEFAULT_TIME));
    expect(urls('')).toEqual(['/terrain/earth_-1000.webp?v=3', '/grid/humans_-1000.webp?v=2', '/grid/landuse_-1000.png?v=2']);
  });

  it('preloads both years between data years', () => {
    expect(urls('?year=-1500').filter((u) => u.includes('humans'))).toEqual(['/grid/humans_-2000.webp?v=2', '/grid/humans_-1000.webp?v=2']);
  });

  it('preloads only what shows for a link that opens on the groups: the year they morph from waits behind it', () => {
    expect(urls('?year=-1000&zoom=10')).toEqual(urls('?year=-1000'));
    expect(urls('?year=-1000&mode=units')).toEqual(urls('?year=-1000'));
  });

  it.each(['year=1900', 'year=-50000', 'year=-10000', 'year=123', 'year=-999999', 'year=5000', 'year=&lat=3'])('follows ?%s', (q) => {
    const asked = new URLSearchParams(q).get('year') || String(DEFAULT_TIME); // a blank year opens the default one
    expect(urls(`?${q}`)).toEqual(appFetches(clampTime(Number(asked))));
    expect(urls(`?${q}&spread=0&pastwater=0`)).toEqual(appFetches(clampTime(Number(asked)), { spread: false, pastWater: false }));
  });

  it('preloads a modelled year with its cache buster, as the app asks for it', () => {
    expect(urls('?year=-50000')).toContain(dataUrl('modelledGrids', 'people', { year: -50000 }));
    expect(urls('?year=-50000')).not.toContain('/grid/humans_-50000.webp');
  });

  it('skips land use before HYDE (the model has none)', () => {
    expect(urls('?year=-50000').some((u) => u.includes('landuse'))).toBe(false);
  });

  it('preloads the adjusted spread images in place of HYDE’s, and leaves out past-water years', () => {
    expect(urls('?year=-6000')).toContain('/grid/adjusted/humans_-6000.webp?v=3');
    expect(urls('?year=-6000&spread=0')).toContain(dataUrl('hydeGrids', 'people', { year: -6000 }));
    const y = PRELOAD_TABLES.pastWaterEarthYears[0];
    expect(urls(`?year=${y}`).some((u) => u.includes(`earth_${y}.webp`))).toBe(false); // may not be published: not preloaded
    expect(urls(`?year=${y}&pastwater=0`)).toContain(dataUrl('terrain', 'earth', { year: y }));
  });
});

describe('preloadsArrived', () => {
  let report: (names: string[]) => void = () => {};
  beforeAll(() => {
    window.PerformanceObserver = class {
      constructor(callback: (list: { getEntries: () => { name: string }[] }) => void) {
        report = (names) => callback({ getEntries: () => names.map((name) => ({ name })) });
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof PerformanceObserver;
  });
  afterEach(() => (document.head.innerHTML = ''));

  const arrived = () => {
    const state = { done: false };
    void preloadsArrived().then(() => (state.done = true));
    return async () => {
      await new Promise((r) => setTimeout(r, 0));
      return state.done;
    };
  };

  it('resolves once every preloaded image has arrived, not before', async () => {
    document.head.innerHTML = '<link rel="preload" as="fetch" href="/grid/a.webp"><link rel="preload" as="fetch" href="/grid/b.png">';
    const done = arrived();
    report(['http://localhost/grid/a.webp', 'http://localhost/_next/chunk.js']);
    expect(await done()).toBe(false);
    report(['http://localhost/grid/b.png']);
    expect(await done()).toBe(true);
  });

  it('never resolves with nothing preloaded, so the reads decide', async () => {
    expect(await arrived()()).toBe(false);
  });
});

describe('preloadScript', () => {
  // The head script is the functions' own source text: it must run with no imports or outside names.
  it('runs on its own and adds one preload link per image', () => {
    const added: Record<string, string>[] = [];
    const doc = { createElement: () => ({ setAttribute(k: string, v: string) { (this as Record<string, unknown>)[k] = v; } }) as unknown as Record<string, string>, head: { appendChild: (l: Record<string, string>) => added.push(l) } };
    new Function('location', 'document', preloadScript())({ search: '?year=1900' }, doc);
    expect(added.map((l) => l.href)).toEqual(urls('?year=1900'));
    expect(added.every((l) => l.rel === 'preload' && l.as === 'fetch' && l.crossOrigin === 'anonymous')).toBe(true);
  });

  it('preloads nothing for the About page, which draws no map', () => {
    const added: unknown[] = [];
    const doc = { createElement: () => ({ setAttribute() {} }), head: { appendChild: (l: unknown) => added.push(l) } };
    new Function('location', 'document', preloadScript())({ search: '', pathname: '/about' }, doc);
    expect(added).toEqual([]);
  });
});
