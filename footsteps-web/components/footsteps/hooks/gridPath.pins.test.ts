// Every data array the grid hook gives the map, for 24 times by 4 looks, through the real loader, workers and decoder: recorded
// before the path was given one owner per rule (task 0031), so the picture stays the same. A change that means to move
// people (a correction, the settlement model) re-records it: `pnpm test gridPath.pins -u`.
import { createHash } from 'node:crypto';
import { act, renderHook } from '@testing-library/react';
import useGridLayer from './useGridLayer';
import { inProcess } from './gridPath.testkit';
import { DEFAULT_VIEW_CONTEXT } from './viewContext';
import { PEOPLE_YEARS } from '@/lib/constants';

jest.mock('@mapbox/tiny-sdf', () => class {});
jest.mock('../layers/cityLayers', () => ({ __esModule: true, cityLayers: (cities: unknown, share: number, zoom: number) => [{ id: 'cities', props: { cities, share, zoom } }] }));
jest.mock('../layers/GridYearLayer', () => ({
  __esModule: true,
  default: class GridYearLayer {
    constructor(readonly props: Record<string, unknown>) {}
    get id() {
      return this.props.id;
    }
    clone(props: Record<string, unknown>) {
      return new GridYearLayer({ ...this.props, ...props });
    }
  },
}));
// The two that animate by the clock: here they are where they end up.
jest.mock('./useHandover', () => ({ __esModule: true, default: (ready: boolean) => (ready ? 1 : 0) }));
jest.mock('./useCatchUp', () => ({ __esModule: true, default: (target: number) => target }));
jest.mock('./useYearCrossfade', () => ({ __esModule: true, default: (snapshot: unknown, on: boolean) => (snapshot && on ? [{ snapshot, opacity: 1 }] : []) }));
jest.mock('./gridWorkerClient', () => ({
  createGridWorker: () => jest.requireActual('./gridPath.testkit').makeInProcessWorker({ settlements: true, sites: false }),
}));

/** Twelve data years from the ice age to today, each taken at the year and part of the way to the next. */
const YEARS = [-100000, -50000, -21000, -12000, -10000, -5000, -3000, -1000, 0, 1000, 1700, 1950];
const PART = 0.3;
const TIMES = YEARS.flatMap((year) => [year, year + PART * (PEOPLE_YEARS[PEOPLE_YEARS.indexOf(year) + 1] - year)]);
const LOOKS = [
  { name: 'z5.9', zoom: 5.9 },
  { name: 'z7.5', zoom: 7.5 },
  { name: 'z9.5', zoom: 9.5 },
  { name: 'dots', zoom: 3, mode: 'grid' as const },
];
const PLACES: [number, number][] = [[12, 42], [78, 25], [-90, 17], [178, -10]];

/** Enough to see any change that means something. The last bits of `**` (a city's growth between two figures) differ from
 * one JavaScript runtime to another, so a pin recorded on one machine failed on the next. */
const SIGNIFICANT_DIGITS = 12;

/** The numbers, names and switches of a value, functions left out; typed arrays by their bytes, other numbers rounded. */
function digest(value: unknown): string {
  const hash = createHash('sha1');
  const walk = (v: unknown) => {
    if (ArrayBuffer.isView(v)) hash.update(`${v.constructor.name}:`).update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    else if (v && typeof v === 'object') {
      for (const key of Object.keys(v).sort()) {
        hash.update(`${key}=`);
        walk((v as Record<string, unknown>)[key]);
      }
    }
    else if (typeof v === 'number') hash.update(`${v.toPrecision(SIGNIFICANT_DIGITS)};`);
    else if (typeof v !== 'function') hash.update(`${String(v)};`);
  };
  walk(value);
  return hash.digest('hex').slice(0, 12);
}

type Drawn = { id: string; props: { data?: { length: number; attributes: object }; onReady?: () => void } };

beforeAll(() => {
  jest.requireActual('./gridPath.testkit').fakeBrowser();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

const turn = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
const idle = async () => {
  for (let still = 0; still < 3; still = inProcess.waiting ? 0 : still + 1) await turn();
};

test('the same arrays at every time, in every look', async () => {
  const rows: string[] = [];
  const marks = LOOKS.map(() => 0);
  for (const [i, time] of TIMES.entries()) {
    const [longitude, latitude] = PLACES[i % PLACES.length];
    for (const [k, { name, zoom, mode }] of LOOKS.entries()) {
      const view = { longitude, latitude, zoom };
      const ctx = { ...DEFAULT_VIEW_CONTEXT, view, camera: view, globe: false };
      let count = 0;
      const { result, unmount } = renderHook(() => useGridLayer({ year: YEARS[i >> 1], time, mode, ctx, setFeatureCount: (n) => (count = n) }));
      await idle();
      const layers = () => result.current.layers as unknown as Drawn[];
      layers().forEach((layer) => act(() => layer.props.onReady?.())); // Grid's dots take over once uploaded
      await idle();
      marks[k] += layers().reduce((n, layer) => n + (layer.props.data?.length ?? 0), 0);
      const { grid, unresolved, blend, loading } = result.current;
      expect(loading).toBeNull();
      if (k === 0) rows.push(`${time} grid[${grid?.length}] ${digest(grid)}`);
      rows.push(`  ${name} count ${count} ${digest({ unresolved, blend })} ${layers().map((l) => `${l.id}[${l.props.data?.length ?? ''}] ${digest(l.props)}`).join(' ')}`);
      unmount();
    }
  }
  expect(Math.min(...marks)).toBeGreaterThan(1000); // the made-up world has people in every look
  expect(rows.join('\n')).toMatchSnapshot();
}, 120_000);
