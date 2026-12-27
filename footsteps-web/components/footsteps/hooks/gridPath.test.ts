// From 'the year changed' to 'the picture changed', with the two workers answered by hand: scrubbing faster than they answer, answers
// out of order, a failed fetch, a worker that dies, and going back to a year already in. The real hook over the real loader;
// what the arrays hold is gridPath.pins.test.ts's.
import { act, renderHook } from '@testing-library/react';
import useGridLayer from './useGridLayer';
import { loadGridOnly } from './gridLoader';
import { DEFAULT_VIEW_CONTEXT } from './viewContext';
import { bracket } from '@/lib/time';

jest.mock('@mapbox/tiny-sdf', () => class {});
jest.mock('../layers/cityLayers', () => ({ __esModule: true, cityLayers: () => [] }));
jest.mock('./useHandover', () => ({ __esModule: true, default: (ready: boolean) => (ready ? 1 : 0) }));
jest.mock('./useCatchUp', () => ({ __esModule: true, default: (target: number) => target }));
jest.mock('../layers/GridYearLayer', () => ({
  __esModule: true,
  default: class GridYearLayer {
    constructor(readonly props: Record<string, unknown>) {}
    clone(props: Record<string, unknown>) {
      return new GridYearLayer({ ...this.props, ...props });
    }
  },
}));

type Ask = { id?: string; year?: number; gridOnly?: true; view?: true; fromYear?: number; toYear?: number };
type FakeWorker = {
  asked: Ask[];
  dead: boolean;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: { message: string }) => void) | null;
  postMessage(ask: Ask): void;
  terminate(): void;
};
const mockMade: FakeWorker[] = [];
jest.mock('./gridWorkerClient', () => ({
  createGridWorker: () => {
    const worker: FakeWorker = { asked: [], dead: false, onmessage: null, onerror: null, postMessage: (ask) => void worker.asked.push(ask), terminate: () => void (worker.dead = true) };
    mockMade.push(worker);
    return worker;
  },
}));

const cells = (year: number) => ({ length: 2, total: 100 + year }) as never;
const groups = (tag: string) => ({ tag, length: 3, attributes: {}, info: { kind: new Uint8Array(3), people: Float32Array.of(30, 30, 30), fromPeople: Float32Array.of(30, 30, 30), society: new Uint16Array(3) } });
const snapshotOf = (year: number) => ({ year, data: cells(year), units: { length: 10_000 + year, unresolved: undefined }, gridPoints: null, cities: [] });

const act0 = (what: () => void = () => {}) =>
  act(async () => {
    what();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
/** The question, on whichever live worker holds it, and its answer. */
const answer = (find: (ask: Ask) => boolean, reply: (ask: Ask) => object) =>
  act0(() => {
    const worker = mockMade.find((w) => !w.dead && w.asked.some(find));
    if (!worker) throw new Error(`nobody was asked ${find}`);
    worker.onmessage!({ data: reply(worker.asked.filter(find).slice(-1)[0]) });
  });
const wholeYear = (year: number) => (ask: Ask) => ask.year === year && !ask.gridOnly;
const pairOf = (y0: number, y1: number, view: boolean) => (ask: Ask) => ask.fromYear === y0 && ask.toYear === y1 && !!ask.view === view;
const answerYear = (year: number) => answer(wholeYear(year), () => ({ year, snapshot: snapshotOf(year) }));
const answerWhole = (y0: number, y1: number) => answer(pairOf(y0, y1, false), ({ id }) => ({ id, morph: groups(`whole ${y0}:${y1}`) }));
const answerView = (y0: number, y1: number) => answer(pairOf(y0, y1, true), ({ id }) => ({ id, view: { data: groups(`view ${y0}:${y1}`), citiesFrom: [], citiesTo: [] } }));
const timesAsked = (find: (ask: Ask) => boolean) => mockMade.flatMap((w) => w.asked).filter(find).length;
const allAsked = () => timesAsked(() => true);

/** The map at a year, zoomed in on the groups. */
function openMap(year: number) {
  const view = { longitude: 12, latitude: 42, zoom: 7.5 };
  const ctx = { ...DEFAULT_VIEW_CONTEXT, view, camera: view, globe: false };
  const count = jest.fn();
  const { result, rerender, unmount } = renderHook(({ year }) => useGridLayer({ year, time: year, ctx, setFeatureCount: count }), { initialProps: { year } });
  return {
    count,
    unmount,
    goTo: (next: number) => act0(() => rerender({ year: next })),
    /** What is drawn: the groups' tag, or null for none. */
    drawn: () => (result.current.layers as unknown as { props: { data?: { tag: string } } }[]).map((layer) => layer.props.data?.tag)[0] ?? null,
    grid: () => result.current.grid,
    loading: () => result.current.loading,
  };
}
/** All a year on screen needs, answered. */
async function settle(year: number) {
  const { y0, y1 } = bracket(year);
  await answerYear(y0);
  await answerYear(y1);
  await answerWhole(y0, y1);
  return [y0, y1] as const;
}
const whole = (year: number) => `whole ${bracket(year).y0}:${bracket(year).y1}`;

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

test('the view\'s own groups are drawn first, then the whole map\'s; a view that comes after those changes nothing', async () => {
  const map = openMap(-90000);
  await act0();
  const { y0, y1 } = bracket(-90000);
  expect([map.drawn(), map.loading()]).toEqual([null, null]); // the fires stand in, and say what is waited for (usePresenceLayers)
  await answerView(y0, y1);
  expect([map.drawn(), map.loading()]).toEqual([`view ${y0}:${y1}`, null]);
  await settle(-90000);
  expect(map.drawn()).toBe(whole(-90000));
  await map.goTo(-88000);
  await settle(-88000);
  await answerView(bracket(-88000).y0, bracket(-88000).y1);
  expect(map.drawn()).toBe(whole(-88000));
  map.unmount();
});

test('scrubbing faster than the workers answer: the last picture stays, each year is asked for once, and only the last year is drawn', async () => {
  const map = openMap(-80000);
  await act0();
  await settle(-80000);
  const years = [-79000, -78000, -77000, -76000, -75000, -74000, -73000, -72000];
  for (const year of years) {
    await map.goTo(year);
    expect([map.drawn(), map.loading(), map.grid()]).toEqual([whole(-80000), [bracket(year).y0, bracket(year).y1], null]);
  }
  for (const year of years) expect(timesAsked(wholeYear(year))).toBe(1);
  map.count.mockClear();
  for (const year of years) await answerYear(year);
  await answerWhole(-73000, -72000);
  expect(map.drawn()).toBe('whole -73000:-72000');
  expect(map.grid()).toEqual(cells(-72000));
  expect(map.count.mock.calls).toEqual([[10_000 - 72000]]); // nothing of the years passed through
  map.unmount();
});

test('answers out of order: a late one for a year or pair already left changes nothing on screen, and is kept for going back', async () => {
  const map = openMap(-60000);
  await act0();
  await settle(-60000);
  await map.goTo(-59000);
  await map.goTo(-57000);
  await answerYear(-58000);
  await answerYear(-57000);
  await answerWhole(-58000, -57000);
  expect([map.drawn(), map.grid()]).toEqual(['whole -58000:-57000', cells(-57000)]);
  await answerYear(-59000); // the year left behind
  await answerWhole(-60000, -59000);
  expect([map.drawn(), map.grid(), map.loading()]).toEqual(['whole -58000:-57000', cells(-57000), null]);
  expect(map.count).toHaveBeenLastCalledWith(10_000 - 57000);
  const before = allAsked();
  await map.goTo(-59000);
  expect([map.drawn(), map.grid(), allAsked()]).toEqual(['whole -60000:-59000', cells(-59000), before]);
  map.unmount();
});

test('going back to a year already in asks nothing for it, and gives its count again (the page clears it on every change of year)', async () => {
  const map = openMap(-50000);
  await act0();
  await settle(-50000);
  await map.goTo(-49000);
  await settle(-49000);
  // The pair on screen and its years. (Turning back also builds the pair before it, which is new.)
  const asked = () => [wholeYear(-50000), wholeYear(-49000), pairOf(-51000, -50000, false), pairOf(-50000, -49000, false)].map(timesAsked);
  map.count.mockClear();
  await map.goTo(-50000);
  expect([map.drawn(), map.grid(), map.loading()]).toEqual([whole(-50000), cells(-50000), null]);
  expect(map.count).toHaveBeenCalledWith(10_000 - 50000);
  await map.goTo(-49000);
  await map.goTo(-50000);
  expect(map.count).toHaveBeenLastCalledWith(10_000 - 50000);
  expect(asked()).toEqual([1, 1, 1, 1]);
  map.unmount();
});

test('a failed fetch keeps the last picture and says what it waits for; the year is asked for again next time', async () => {
  const map = openMap(-40000);
  await act0();
  await settle(-40000);
  await map.goTo(-39000);
  await answer(wholeYear(-39000), () => ({ year: -39000, error: 'HTTP 503' }));
  expect([map.drawn(), map.grid(), map.loading()]).toEqual([whole(-40000), null, [-40000, -39000]]);
  expect(warn).toHaveBeenCalled();
  await map.goTo(-40000);
  expect([map.drawn(), map.loading()]).toEqual([whole(-40000), null]);
  await map.goTo(-39000);
  expect(timesAsked(wholeYear(-39000))).toBe(2);
  await answerYear(-39000);
  await answerWhole(-40000, -39000);
  expect([map.drawn(), map.grid()]).toEqual(['whole -40000:-39000', cells(-39000)]);
  map.unmount();
});

test('the whole-year worker dies: the picture stays, what waited has failed, and the next year is asked of a new worker', async () => {
  const map = openMap(-30000);
  await act0();
  await settle(-30000);
  await map.goTo(-29000);
  const dying = mockMade.find((w) => !w.dead && w.asked.some(wholeYear(-29000)))!;
  const made = mockMade.length;
  await act0(() => dying.onerror!({ message: 'out of memory' }));
  expect(dying.dead).toBe(true);
  expect([map.drawn(), map.grid(), map.loading()]).toEqual([whole(-30000), null, [-30000, -29000]]);
  await map.goTo(-28000);
  expect(mockMade).toHaveLength(made + 1);
  await answerYear(-29000);
  await answerYear(-28000);
  await answerWhole(-29000, -28000);
  expect([map.drawn(), map.grid()]).toEqual(['whole -29000:-28000', cells(-28000)]);
  map.unmount();
});

test('the view worker dies: the whole map\'s groups still come, and the next cells are asked of a new worker', async () => {
  const map = openMap(-20000);
  await act0();
  const dying = mockMade.find((w) => !w.dead && w.asked.some(pairOf(-21000, -20000, true)))!;
  await act0(() => dying.onerror!({ message: 'out of memory' }));
  await settle(-20000);
  expect([map.drawn(), map.grid()]).toEqual(['whole -21000:-20000', cells(-20000)]);
  const only = loadGridOnly(-15000);
  await answer((ask) => !!ask.gridOnly && ask.year === -15000, ({ id }) => ({ id, grid: cells(-15000) }));
  await expect(only).resolves.toEqual(cells(-15000));
  map.unmount();
});
