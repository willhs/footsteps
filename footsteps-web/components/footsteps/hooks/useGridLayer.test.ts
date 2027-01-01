import { act, renderHook, waitFor } from '@testing-library/react';
import useGridLayer from './useGridLayer';
import { loadGrid } from './gridLoader';
import { FIRST_PEOPLE, markOnce } from '@/lib/firstLoadMarks';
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
// deck.gl's scatterplot does not load in jest; the hook asks FireLayer only for this number.
jest.mock('../layers/FireLayer', () => ({ __esModule: true, peoplePerFire: () => 500 }));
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
    const { decodeYearGrid } = jest.requireActual('./gridData.testkit');
    const { prepareYearGrid } = jest.requireActual('./gridData');
    // The page's worker reads the settlement model's files too; stand in a catalog with nothing recorded.
    const settlement = { catalog: jest.requireActual('./unitFixtures').emptyCatalog(), habitat: null };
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
        void decodeYearGrid(year, { cellsOnly: true })
          .then((cells: { data: unknown }) => prepareYearGrid(year, cells.data, settlement))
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
  // Grid mode is the one look that cross-fades whole years: units morph continuously instead.
  const { result, rerender } = renderHook(
    ({ year }) =>
      useGridLayer({
        year,
        time: year,
        mode: 'grid',
        setFeatureCount,
      }),
    { initialProps: { year: 0 } },
  );
  await flush();
  await flush();
  const layers = () => result.current.layers as unknown[];
  const layer = () => layers()[0] as { props: Record<string, unknown> };
  act(() => (layer().props.onReady as () => void)());
  await waitFor(() => expect(layer().props.opacity).toBe(1));
  expect(layer().props.id).toBe('grid-0');
  expect(layer().props.opacity).toBe(1);
  // The neighbouring years wait until the first view is on screen (lib/firstLoadMarks.ts).
  expect(fetchMock.mock.calls.map(([url]) => url)).not.toContainEqual(expect.stringMatching(/^\/grid\/humans_100\.webp/));
  performance.mark ??= (() => {}) as unknown as typeof performance.mark;
  act(() => void markOnce(FIRST_PEOPLE));
  await flush();
  await flush();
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
  // Half way through, both years are drawn, each at its eased share.
  const [outgoing, incoming] = layers().map((l) => (l as { props: Record<string, number | boolean> }).props);
  expect([outgoing.visible, incoming.visible]).toEqual([true, true]);
  expect(Math.pow(incoming.opacity as number, 1 / 2.2)).toBeCloseTo(0.5, 1);
  act(() => jest.advanceTimersByTime(180));
  expect(layer().props.id).toBe('grid-100');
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
  expect(layer().props.id).toBe('grid-100');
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
  ).toBe((await loadGrid(900)).data.length);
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
