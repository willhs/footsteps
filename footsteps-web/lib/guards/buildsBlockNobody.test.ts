// What is drawn first never waits behind a whole year being built (docs/guides/common-mistakes.md). Building a year takes about a
// second and nothing interrupts it, and the fires, the labels and the groups in view have each been made to wait for one (ce7913e,
// e3c9d7d, 4a5ebb1, 868b36e, e937e1b). Here a worker asked for a whole year, or for groups made from whole years, answers nothing
// from then on, whatever else it is asked: all that shows first must still come.
import { act, renderHook } from '@testing-library/react';
import useGridLayer from '@/components/footsteps/hooks/useGridLayer';
import usePresenceLayers from '@/components/footsteps/hooks/usePresenceLayers';
import { loadGridOnly } from '@/components/footsteps/hooks/gridLoader';
import { DEFAULT_VIEW_CONTEXT } from '@/components/footsteps/hooks/viewContext';
import { bracket } from '@/lib/time';

jest.mock('@mapbox/tiny-sdf', () => class {}); // ES-only, pulled in by deck.gl's text layer
jest.mock('../../components/footsteps/layers/cityLayers', () => ({ __esModule: true, cityLayers: () => [] }));
jest.mock('../../components/footsteps/layers/GridYearLayer', () => ({ __esModule: true, default: class { clone = () => this; } }));
jest.mock('../../components/footsteps/layers/FireLayer', () => ({
  __esModule: true,
  default: class {
    constructor(readonly props: { id: string }) {}
    clone = () => this;
  },
  buildFireMarks: () => [],
  fireData: () => ({}),
  fireVisibleFraction: () => 1,
  peoplePerFire: () => 500,
}));

type Ask = { id?: string; year?: number; gridOnly?: true; view?: true };
jest.mock('../../components/footsteps/hooks/gridWorkerClient', () => ({
  createGridWorker: () => {
    let building = false;
    const worker = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      terminate() {},
      postMessage({ id, year, gridOnly, view }: Ask) {
        if (!gridOnly && !view) building = true;
        const points = { length: 1, attributes: {}, info: { kind: [0], people: [30], fromPeople: [30] } };
        const answer = gridOnly ? { id, grid: { length: 1, total: year } } : { id, view: { data: points, citiesFrom: [], citiesTo: [] } };
        setTimeout(() => building || worker.onmessage?.({ data: answer }), 0);
      },
    };
    return worker;
  },
}));

const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
const at = (zoom: number) => {
  const view = { longitude: 12, latitude: 42, zoom };
  return { ...DEFAULT_VIEW_CONTEXT, view, camera: view, globe: false };
};
const setFeatureCount = () => {};

beforeAll(() => window.history.replaceState(null, '', '/?pastwater=0'));

test('the fires are drawn', async () => {
  const time = -2500;
  const { result } = renderHook(() => usePresenceLayers({ enabled: true, time, view: { longitude: 0, latitude: 0, zoom: 2 }, far: 1 }));
  await settle();
  expect(result.current.waiting).toBeNull();
  const { y0, y1 } = bracket(time);
  expect(result.current.layers.map((layer) => (layer as unknown as { props: { id: string } }).props.id)).toEqual([`fire-${y0}`, `fire-${y1}`]);
});

test('the labels have the year\'s cells', async () => {
  const { result } = renderHook(() => useGridLayer({ year: 1000, time: 1000, ctx: at(2), setFeatureCount }));
  await settle();
  expect(result.current.grid).toEqual({ length: 1, total: 1000 });
});

test('the groups in view are drawn, also after a change of year', async () => {
  const { result, rerender } = renderHook(({ year }) => useGridLayer({ year, time: year, ctx: at(7.5), setFeatureCount }), { initialProps: { year: 0 } });
  await settle();
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 500)))); // the fires hand over (useHandover.ts)
  expect([result.current.groupsShown, result.current.loading]).toEqual([true, null]);
  rerender({ year: 1500 });
  await settle();
  expect([result.current.groupsShown, result.current.loading]).toEqual([true, null]);
});

test('the warm-up gets its cells', async () => {
  await expect(loadGridOnly(1800)).resolves.toEqual({ length: 1, total: 1800 });
});
