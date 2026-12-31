// A shared link always opens the same view (docs/ops/shared-links.md): many views written to an address and opened again, the
// link shapes the repository's docs and history have used, and addresses that are wrong in every way.
import fs from 'node:fs';
import path from 'node:path';
import { openingView, writeView, type SharedView } from './address';
import { FLAGS } from './flagRegistry';
import { parseFlags } from './flags';
import { rng } from './rng';
import { limitView } from './viewLimits';

const SITE = 'https://footsteps.willhs.me/';

/** What a fresh browser opens at a query string: no saved globe, a desktop's width. */
const open = (search: string, savedGlobe = false) => openingView(parseFlags(search), savedGlobe);
const write = (view: SharedView, search = '') => writeView(new URL(SITE + search), view).search;

/** The view a visit without any parameter opens. */
const OPENS: SharedView = { year: -1000, latitude: 30, longitude: 62, zoom: 2.4, hour: 10.5, sun: 'north', globe: false };

// --- the round trip --------------------------------------------------------------------------------------------------

/** Zoom bands with their own look: far out, the fires, the groups, the close-up, people, street. */
const ZOOM_BANDS = [[0.5, 2], [2, 5.6], [5.6, 8], [8, 11.5], [11.5, 14], [14, 17], [17, 20]] as const;
const YEARS = [-100_000, -10_000, -1000.4, -1, -0.4, 0, 0.4, 1, 1499.5, 2025];
const LONGITUDES = [-180, -179.999999, -0.000001, 0, 179.999999, 180];
const LATITUDES = [-85, -84.999999, -0.000001, 0, 85];

/** Views as the map reports them (within its limits): every corner above in every zoom band, then random ones. */
function views(): SharedView[] {
  const random = rng(1);
  const between = (low: number, high: number) => low + random() * (high - low);
  const view = (zoom: number, more: Partial<SharedView>): SharedView => {
    const at = limitView({ zoom, latitude: between(-85, 85), longitude: between(-180, 180), ...more });
    return {
      year: between(-100_000, 2025),
      hour: between(0, 24),
      sun: random() < 0.5 ? 'north' : 'south',
      globe: random() < 0.5,
      ...more,
      latitude: at.latitude,
      longitude: at.longitude,
      zoom: at.zoom,
    };
  };
  return ZOOM_BANDS.flatMap(([low, high]) => [
    ...YEARS.map((year) => view(between(low, high), { year })),
    ...LONGITUDES.map((longitude) => view(between(low, high), { longitude })),
    ...LATITUDES.map((latitude) => view(between(low, high), { latitude })),
    ...Array.from({ length: 200 }, () => view(between(low, high), {})),
  ]);
}

/** The stated rounding: half the last decimal written. Below zoom 2 the east-west limit moves with the rounded zoom, by 90
 * degrees a level, so a view held at that edge may shift with it. */
function expectSame(opened: SharedView, sent: SharedView) {
  const apart = (a: number, b: number) => Math.abs(a - b);
  const hoursApart = (a: number, b: number) => Math.min(apart(a, b), 24 - apart(a, b));
  expect(apart(opened.year, sent.year)).toBeLessThanOrEqual(0.5);
  expect(apart(opened.latitude, sent.latitude)).toBeLessThanOrEqual(0.000005 + 1e-9);
  expect(apart(opened.longitude, sent.longitude)).toBeLessThanOrEqual(sent.zoom < 2 ? 0.045 : 0.000005 + 1e-9);
  expect(apart(opened.zoom, sent.zoom)).toBeLessThanOrEqual(0.0005 + 1e-9);
  expect(hoursApart(opened.hour!, sent.hour!)).toBeLessThanOrEqual(0.005 + 1e-9);
  expect(opened.sun).toBe(sent.sun);
  expect(opened.globe).toBe(sent.globe);
}

it('opens what was written, in every zoom band, either side of year zero, on the date line and at the poles', () => {
  const all = views();
  expect(all).toHaveLength(ZOOM_BANDS.length * 221);
  for (const sent of all) {
    const address = write(sent);
    const opened = open(address);
    expectSame(opened, sent);
    expect(write(opened, address)).toBe(address);
    expect(write(opened)).toBe(address);
  }
});

it('writes a view in words like these', () => {
  expect(write(OPENS)).toBe('?year=-1000&lat=30&lon=62&zoom=2.4');
  expect(write({ year: -0.4, latitude: -0.000001, longitude: 179.9999999, zoom: 14.0004, hour: 21.754, sun: 'north', globe: true })).toBe('?year=0&lat=0&lon=180&zoom=14&hour=21.75&globe=1');
  expect(write({ ...OPENS, latitude: -23.94 })).toBe('?year=-1000&lat=-23.94&lon=62&zoom=2.4&sun=north');
  expect(write({ ...OPENS, sun: 'south' })).toBe('?year=-1000&lat=30&lon=62&zoom=2.4&sun=south');
  expect(write({ ...OPENS, hour: 10.7699999 })).toBe('?year=-1000&lat=30&lon=62&zoom=2.4&hour=10.77');
  expect(write({ ...OPENS, hour: 23.999 })).toBe('?year=-1000&lat=30&lon=62&zoom=2.4&hour=0');
});

/** Each switch turned away from its default, and each flag that takes a value. */
const SWITCHED = FLAGS.flatMap((f): [string, string][] => {
  if (f.kind === 'off-switch' || f.kind === 'opt-in') return [[f.name, f.on]];
  if (f.kind === 'view') return [];
  return [[f.name, { mode: 'grid', bar: 'old', dwellings: 'big,roofs', utc: '6.5', warp: '60', dpr: '1.5', still: '1', fps: '1' }[f.name as string]!]];
});

it.each(SWITCHED)('keeps ?%s=%s through writing and opening', (name, value) => {
  const [sent] = views().slice(100);
  const address = write(sent, `?${name}=${value}`);
  expect(parseFlags(address).value(name as 'mode')).toBe(value);
  expectSame(open(address), sent);
  expect(write(open(address), address)).toBe(address);
});

it('writes mid-morning when a clock in the address would otherwise win', () => {
  expect(write(OPENS, '?utc=3')).toBe('?utc=3&year=-1000&lat=30&lon=62&zoom=2.4&hour=10.5');
  expect(write({ ...OPENS, hour: null }, '?warp=60')).toBe('?warp=60&year=-1000&lat=30&lon=62&zoom=2.4');
  expect(open('?warp=60').hour).toBeNull();
  expect(open('?warp=60&sun=south').sun).toBeNull();
});

// --- links already out there -----------------------------------------------------------------------------------------

const DOCS = path.resolve(__dirname, '../../docs');
const DOC_LINKS = [
  ...new Set(
    fs
      .readdirSync(DOCS, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.md'))
      .flatMap((file) => fs.readFileSync(path.join(DOCS, file), 'utf8').match(/https:\/\/footsteps\.willhs\.me\/\?[A-Za-z0-9_=&.,-]+/g) ?? [])
      .map((url) => url.replace(/[.,]+$/, '')),
  ),
];

it('opens every link written in the docs at the place, year and zoom it says', () => {
  expect(DOC_LINKS.length).toBeGreaterThan(10);
  for (const link of DOC_LINKS) {
    const search = new URL(link).search;
    const said = new URLSearchParams(search);
    const opened = open(search);
    const meant = (key: 'year' | 'lat' | 'lon' | 'zoom', got: number) => {
      if (said.has(key)) expect([link, key, got]).toEqual([link, key, Number(said.get(key))]);
    };
    meant('year', opened.year);
    meant('lat', opened.latitude);
    meant('lon', opened.longitude);
    meant('zoom', opened.zoom);
  }
});

/** Shapes from the docs, the browser scripts and git history. */
it.each<[string, Partial<SharedView>]>([
  ['?year=-6000', { year: -6000 }],
  ['?mode=grid', {}],
  ['?mode=dots', {}], // the Dots view, retired 2026-12: the zoom-chosen look
  ['?hour=22', { hour: 22 }],
  ['?year=100&lat=30.6&lon=31.3&zoom=7', { year: 100, latitude: 30.6, longitude: 31.3, zoom: 7 }],
  ['?lat=20&lon=0&zoom=1.5', { latitude: 20, longitude: 0, zoom: 1.5 }],
  ['?lat=12&lng=7&z=8', { latitude: 12, longitude: 7, zoom: 8 }],
  ['?lat=50.3&lon=-1.5&zoom=8&bar=old', { latitude: 50.3, longitude: -1.5, zoom: 8 }],
  ['?year=1500&lat=30.8885&lng=31.131&zoom=17.4&routine=1&utc=10', { year: 1500, latitude: 30.8885, longitude: 31.131, zoom: 17.4, hour: null, sun: null }],
  ['?year=-1000&lat=41.91&lon=12.508&zoom=16&dwellings=big,roofs', { latitude: 41.91, longitude: 12.508, zoom: 16 }],
  ['?mode=units&lat=41.9&lon=12.5&zoom=7&settlements=0', { latitude: 41.9, longitude: 12.5, zoom: 7 }], // flag removed 2026-12-28
  ['?year=-18000&lat=50.17057&lon=44.32565&zoom=16.8&wild=1&tilt=1&chart=1&tour=1', { year: -18_000, latitude: 50.17057, longitude: 44.32565, zoom: 16.8 }],
])('opens the old link %s', (search, view) => {
  expect(open(search)).toEqual({ ...OPENS, ...view });
});

// --- broken links ----------------------------------------------------------------------------------------------------

it.each<[string, string, Partial<SharedView>]>([
  ['nothing', '', {}],
  ['blank values', '?year=&lat=&lon=&zoom=&hour=', {}],
  ['only spaces', '?year=%20&lat=+', {}],
  ['text for a number', '?year=rome&lat=51.5N&lon=12,5&zoom=close&hour=dusk', {}],
  ['not a number at all', '?year=NaN&lat=Infinity&lon=-Infinity&zoom=1e999', {}],
  ['a year before the time bar', '?year=-99999999', { year: -100_000 }],
  ['a year after it', '?year=3000', { year: 2025 }],
  ['past the north pole', '?lat=200', { latitude: 85 }],
  ['past the south pole', '?lat=-90', { latitude: -85, sun: 'south' }],
  ['once and a half round the world', '?lon=540', { longitude: -180 }],
  ['just over the date line', '?lon=190', { longitude: -170 }],
  ['closer than the map goes', '?zoom=1000', { zoom: 20 }],
  ['further than the map goes', '?zoom=-5', { zoom: 0.5, longitude: 45 }], // the east-west limit at that zoom
  ['a sun that is no hemisphere', '?lat=-30&sun=up', { latitude: -30, sun: 'south' }],
  ['an hour past midnight', '?hour=25', { hour: 1 }],
  ['repeated keys: the first counts', '?year=100&year=200&zoom=7&zoom=9', { year: 100, zoom: 7 }],
  ['unknown keys', '?utm_source=chat&fbclid=x&Year=5&LAT=1', {}],
  ['switches set to nonsense', '?mode=banana&sky=maybe&bar=&dpr=-1&utc=noon&warp=fast', {}],
  ['broken encoding', '?lat=%&lon=%zz&year=%E0%A4', {}],
])('opens the nearest view for %s: %s', (_, search, view) => {
  expect(open(search)).toEqual({ ...OPENS, ...view });
});

it('opens the globe as the link says, and as saved only without a view in the link', () => {
  expect(open('', true).globe).toBe(true);
  expect(open('?mode=grid', true).globe).toBe(true);
  expect(open('?zoom=7', true).globe).toBe(false);
  expect(open('?globe=1', false).globe).toBe(true);
  expect(open('?globe=yes', true).globe).toBe(false);
});
