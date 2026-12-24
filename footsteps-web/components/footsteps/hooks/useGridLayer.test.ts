import { act, renderHook, waitFor } from '@testing-library/react';
import useGridLayer, { loadGrid, neighbourPair } from './useGridLayer';
import { PEOPLE_YEARS } from '../../../lib/constants';
import type { Units } from '../layers/units';

// Exercise the hook's layer inputs without requiring WebGL in jsdom.
// TextLayer pulls an ESM-only font dependency; the default (unflagged) path never builds city layers.
jest.mock('../layers/cityLayers', () => ({ __esModule: true, cityLayers: () => [] }));
jest.mock('../layers/peopleGen', () => ({
  __esModule: true,
  peopleForMorph: () => ({ steady: [], leaving: [], entering: [] }),
  newPeopleCache: () => ({ groups: new Map(), nextId: 0 }),
}));
jest.mock('../layers/PeopleLayer', () => ({
  __esModule: true,
  footprintData: (people: unknown[]) => people,
  PeopleLayer: class {
    props: Record<string, unknown>;
    constructor(props: Record<string, unknown>) {
      this.props = props;
    }
    clone(props: Record<string, unknown>) {
      return { props: { ...this.props, ...props } };
    }
  },
}));
jest.mock('../layers/GridYearLayer', () => ({
  __esModule: true,
  default: class {
    props: Record<string, unknown>;
    constructor(props: Record<string, unknown>) {
      this.props = props;
    }
    get id() {
      return this.props.id;
    }
    clone(props: Record<string, unknown>) {
      return new (this.constructor as new (
        p: Record<string, unknown>,
      ) => typeof this)({ ...this.props, ...props });
    }
  },
}));

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};
const fetchMock = jest.fn();
const bitmapClose = jest.fn();
jest.mock('./gridWorkerClient', () => ({
  createGridWorker: () => {
    const { decodeYearGrid } = jest.requireActual('./gridData');
    const { buildUnitMorph } = jest.requireActual('./unitMorph');
    const { sliceUnits } = jest.requireActual('./unitRegion');
    const years = new Map<number, Units>();
    const worker = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      postMessage(
        request:
          | { year: number }
          | {
              id: string;
              view?: true;
              fromYear: number;
              toYear: number;
              region: unknown;
            },
      ) {
        if ('id' in request) {
          if (request.view) return; // the view-first answer is covered in gridWorker.test.ts and gridLoader.test.ts
          worker.onmessage?.({
            data: {
              id: request.id,
              morph: buildUnitMorph(
                sliceUnits(years.get(request.fromYear)!, 2, request.region),
                sliceUnits(years.get(request.toYear)!, 2, request.region),
              ),
            },
          });
          return;
        }
        const { year } = request;
        void decodeYearGrid(year)
          .then((snapshot: { units: Units }) => {
            years.set(year, snapshot.units);
            worker.onmessage?.({ data: { year, snapshot } });
          })
          .catch((error: Error) => {
            worker.onmessage?.({ data: { year, error: error.message } });
          });
      },
      terminate() {},
    };
    return worker;
  },
}));
beforeAll(() => {
  global.fetch = fetchMock;
  global.createImageBitmap = jest
    .fn()
    .mockResolvedValue({ width: 2, height: 1, close: bitmapClose });
  global.OffscreenCanvas = class {
    getContext() {
      return {
        drawImage() {},
        getImageData: () => ({
          data: new Uint8ClampedArray([0, 242, 0, 255, 1, 63, 0, 255]),
        }),
      };
    }
  } as unknown as typeof OffscreenCanvas;
});
beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => ({
    ok: true,
    blob: async () => new Blob(),
  }));
});

test('deduplicates decoded snapshots, preserves seeded placements, retries failures and bounds the cache', async () => {
  const pending = loadGrid(-10000);
  expect(loadGrid(-10000)).toBe(pending);
  const a = await pending;
  expect(await loadGrid(-10000)).toBe(a);
  expect(a.data.length).toBe(2);
  expect(a.units.length).toBeGreaterThan(2);
  const b = await loadGrid(-9000);
  expect(b.units.counts).toEqual(a.units.counts);
  expect(bitmapClose).toHaveBeenCalled();
  fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
  await expect(loadGrid(-8000)).rejects.toThrow('Grid -8000: HTTP 503');
  expect((await loadGrid(-8000)).data.positions).toEqual(
    new Float32Array([-90, 0, 90, 0]),
  );
  for (const year of [-7000, -6000, -5000, -4000]) await loadGrid(year);
  const reloaded = await loadGrid(-10000);
  expect(reloaded).not.toBe(a);
  expect(reloaded.units.counts).toEqual(a.units.counts);
});

test('prefetches neighbours, retains data while loading, ignores stale requests and changes only opacity during a fade', async () => {
  const setFeatureCount = jest.fn();
  const { result, rerender } = renderHook(
    ({ year }) =>
      useGridLayer({
        year,
        mode: 'units',
        setFeatureCount,
      }),
    { initialProps: { year: 0 } },
  );
  await flush();
  await flush();
  // Units at every zoom: the glow texture is off, so only unit layers remain.
  const layers = () => result.current.layers as unknown[];
  const layer = () => layers()[0] as { props: Record<string, unknown> };
  act(() => (layer().props.onReady as () => void)());
  await waitFor(() => expect(layer().props.opacity).toBe(1));
  expect(layer().props.id).toBe('units-0@-180,-90,180,90');
  expect(layer().props.opacity).toBe(1);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(
    expect.arrayContaining([expect.stringMatching(/^\/grid\/humans_-1000\.webp/), expect.stringMatching(/^\/grid\/humans_100\.webp/)]),
  );
  const initialData = layer().props.data;
  jest.useFakeTimers();
  rerender({ year: 100 });
  await act(async () => {
    await Promise.resolve();
  });
  expect(
    layers().map(
      (l) => (l as { props: { visible: boolean } }).props.visible,
    ),
  ).toEqual([true, false]);
  expect(layer().props.opacity).toBe(1);
  act(() =>
    (
      layers()[1] as unknown as { props: { onReady: () => void } }
    ).props.onReady(),
  );
  act(() => jest.advanceTimersByTime(150));
  expect(layers()).toHaveLength(2);
  expect(layer().props.data).toBe(initialData);
  // The incoming union draws alone; its year morph runs in `progress`, while
  // opacity stays free for the zoom fade.
  const incoming = (layers()[1] as { props: Record<string, number | boolean> }).props;
  expect(incoming.visible).toBe(true);
  expect(incoming.opacity).toBe(1);
  expect(Math.pow(incoming.progress as number, 1 / 2.2)).toBeCloseTo(0.5, 1);
  expect((layers()[0] as { props: { visible: boolean } }).props.visible).toBe(false);
  act(() => jest.advanceTimersByTime(180));
  expect(layer().props.id).toBe('units-100@-180,-90,180,90');
  expect(layer().props.opacity).toBe(1);
  jest.useRealTimers();
  let resolveOld!: (v: unknown) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
  );
  rerender({ year: 700 });
  expect(layer().props.id).toBe('units-100@-180,-90,180,90');
  rerender({ year: 900 });
  await flush();
  const count =
    setFeatureCount.mock.calls[
      setFeatureCount.mock.calls.length - 1
    ]?.[0];
  await act(async () => {
    resolveOld({ ok: true, blob: async () => new Blob() });
  });
  expect(
    setFeatureCount.mock.calls[
      setFeatureCount.mock.calls.length - 1
    ]?.[0],
  ).toBe(count);
  expect(setFeatureCount).toHaveBeenCalledTimes(3);
  expect(
    setFeatureCount.mock.calls[setFeatureCount.mock.calls.length - 1]?.[0],
  ).toBe((await loadGrid(900)).units.length);
});

test('with no morph on screen a jump in time is taken at once, without animation frames', async () => {
  const frames = jest.spyOn(window, 'requestAnimationFrame');
  const setFeatureCount = jest.fn();
  const { rerender } = renderHook(({ time }) => useGridLayer({ year: 0, time, mode: 'grid', setFeatureCount }), {
    initialProps: { time: 0 },
  });
  await flush();
  frames.mockClear();
  rerender({ time: 20 });
  await flush();
  expect(frames).not.toHaveBeenCalled();
  frames.mockRestore();
});

describe('stickyBox', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { stickyBox } = require('./useGridLayer');
  const view = { west: 10, east: 11, south: 20, north: 21 };
  it('grows the view by half each way, then keeps that box while the view stays inside it', () => {
    const box = stickyBox(null, view);
    expect(box).toEqual({ west: 9.5, east: 11.5, south: 19.5, north: 21.5 });
    expect(stickyBox(box, { west: 10.3, east: 11.3, south: 20.2, north: 21.2 })).toBe(box);
  });
  it('moves on when the view leaves it, or when zooming in leaves it far too big', () => {
    const box = stickyBox(null, view);
    expect(stickyBox(box, { west: 11, east: 12, south: 20, north: 21 })).not.toBe(box);
    expect(stickyBox(box, { west: 10.4, east: 10.6, south: 20.4, north: 20.6 })).not.toBe(box);
  });
});

describe('neighbourPair: the pair ahead of the scrub', () => {
  test('later and earlier, and nothing past either end', () => {
    const i = PEOPLE_YEARS.indexOf(1000);
    expect(neighbourPair(PEOPLE_YEARS[i], PEOPLE_YEARS[i + 1], 1)).toEqual([PEOPLE_YEARS[i + 1], PEOPLE_YEARS[i + 2]]);
    expect(neighbourPair(PEOPLE_YEARS[i], PEOPLE_YEARS[i + 1], -1)).toEqual([PEOPLE_YEARS[i - 1], PEOPLE_YEARS[i]]);
    const n = PEOPLE_YEARS.length;
    expect(neighbourPair(PEOPLE_YEARS[n - 2], PEOPLE_YEARS[n - 1], 1)).toBeNull();
    expect(neighbourPair(PEOPLE_YEARS[0], PEOPLE_YEARS[1], -1)).toBeNull();
  });
});

describe('groupsInView: the close-up scene follows the year, not the half-way point', () => {
  const { groupsInView } = jest.requireActual('./useGridLayer') as typeof import('./useGridLayer');
  // Four groups: kept (100 -> 300), arriving (0 -> 50), leaving (80 -> 0), and one outside the view.
  const n = 40;
  const scene = (() => {
    const lon = Float32Array.from({ length: n }, (_, i) => 10 + i * 0.001);
    const position = new Float32Array(n * 2);
    lon.forEach((x, i) => { position[i * 2] = x; position[i * 2 + 1] = 45; });
    position[(n - 1) * 2] = 50; // far outside
    const from = Float32Array.from({ length: n }, (_, i) => (i === 0 ? 100 : i < n / 2 ? 0 : 80));
    const to = Float32Array.from({ length: n }, (_, i) => (i === 0 ? 300 : i < n / 2 ? 50 : 0));
    return {
      y0: 1000, y1: 1100, citiesFrom: [], citiesTo: [],
      data: { attributes: { getPosition: { value: position } }, info: { kind: new Uint8Array(n).fill(1), people: to, fromPeople: from, society: new Int16Array(n) } },
    } as never;
  })();
  const bounds = { west: 9, east: 11, south: 44, north: 46 };
  const at = (share: number) => groupsInView(scene, bounds, share, 1000, (x, y) => [x, y]);

  test('a group at both years grows with the blended count', () => {
    expect(at(0).groups[0].people).toBe(100);
    expect(at(0.25).groups[0].people).toBe(150);
    expect(at(1).groups[0].people).toBe(300);
  });

  test('arrivals and departures are spread across the pair, not all at the half-way point', () => {
    const counts = [0, 0.25, 0.5, 0.75, 1].map((s) => at(s).groups.length);
    // Kept group always there; arrivals rise and departures fall gradually, so the count changes at several steps.
    expect(new Set(counts).size).toBeGreaterThan(2);
    expect(at(0).groups.filter((g) => g.people === 50)).toHaveLength(0);
    expect(at(1).groups.filter((g) => g.people === 80)).toHaveLength(0);
    expect(at(1).groups.some((g) => g.lon >= 49)).toBe(false);
  });

  test('blends named cities into towns and keeps planPeople at the larger endpoint', () => {
    const city = (id: string, lon: number, people: number) => ({ id, name: id, position: [lon, 45] as [number, number], requested: people, people });
    const withCities = {
      ...(scene as Record<string, unknown>),
      citiesFrom: [city('a', 10, 20_000), city('far', 30, 90_000)],
      citiesTo: [city('a', 10, 30_000), city('b', 10.2, 8_000)],
    } as never;
    expect(groupsInView(withCities, bounds, 0, 1000, (x, y) => [x, y]).towns).toEqual([
      { lon: 10, lat: 45, people: 20_000, planPeople: 30_000 },
    ]);
    expect(groupsInView(withCities, bounds, 0.5, 1000, (x, y) => [x, y]).towns).toEqual([
      { lon: 10, lat: 45, people: 25_000, planPeople: 30_000 },
      { lon: 10.2, lat: 45, people: 4_000, planPeople: 8_000 },
    ]);
  });
});

describe('cityTowns: named cities walk as towns', () => {
  const { cityTowns } = jest.requireActual('./useGridLayer') as typeof import('./useGridLayer');
  const city = (id: string, lon: number, people: number) => ({ id, name: id, position: [lon, 45] as [number, number], requested: people, people });
  const bounds = { west: 9, east: 11, south: 44, north: 46 };

  test('gives each city in view its people at the two years, as a town (glow) group', () => {
    const towns = cityTowns(
      [city('a', 10, 20_000), city('gone', 10.5, 5_000), city('far', 30, 90_000)],
      [city('a', 10, 30_000), city('new', 10.2, 8_000), city('far', 30, 95_000)],
      bounds,
    );
    expect(towns).toEqual([
      { lon: 10, lat: 45, kind: 2, from: 20_000, to: 30_000 },
      { lon: 10.5, lat: 45, kind: 2, from: 5_000, to: 0 },
      { lon: 10.2, lat: 45, kind: 2, from: 0, to: 8_000 },
    ]);
  });
});
