// Before the first view is on screen, the map asks only for the years that show in it (docs/guides/common-mistakes.md). Past mistakes: the
// other year of the pair and the neighbours of the slider shared the line with the picture being waited for (72546d44, d1f74d42), and the
// terrain detail data was loaded at a zoom that draws none of it (6a92a3dd). The loading order inside gridLoader is its own test's.
import { act, renderHook } from '@testing-library/react';
import { FIRST_PEOPLE, markOnce } from '@/lib/firstLoadMarks';
import useTerrainLayers from '@/components/footsteps/hooks/useTerrainLayers';
import usePresenceLayers from '@/components/footsteps/hooks/usePresenceLayers';
import useUnitMorph from '@/components/footsteps/hooks/useUnitMorph';
import { DETAIL_MANIFEST_URL, DETAIL_MIN_ZOOM, DETAIL_REF_URL } from '@/lib/terrainDetail';
import { WORLD } from '@/components/footsteps/hooks/unitRegion';

jest.mock('@mapbox/tiny-sdf', () => class {}); // ES-only, pulled in by deck.gl's text layer
jest.mock('@deck.gl/geo-layers', () => ({ TileLayer: class {} })); // does not load under Jest

/** Every year a loader was asked for. */
const asked = { terrain: new Set<number>(), fires: new Set<number>(), groups: new Set<number>() };
const askedYears = (kind: keyof typeof asked) => [...asked[kind]].sort((a, b) => a - b);
const fetched: string[] = [];
const detailAsked = () => fetched.filter((url) => url === DETAIL_MANIFEST_URL || url === DETAIL_REF_URL);
const mockAsked = asked;
jest.mock('../../components/footsteps/hooks/gridLoader', () => {
  const pair = (y0: number, y1: number) => [y0, y1].forEach((y) => mockAsked.groups.add(y));
  const year = async (y: number) => (mockAsked.fires.add(y), {});
  return {
    loadGridData: year,
    loadGridOnly: year,
    loadGrid: async () => ({ cities: [] }),
    loadUnitMorph: async (y0: number, y1: number) => (pair(y0, y1), {}),
    loadViewMorph: async (y0: number, y1: number) => (pair(y0, y1), {}),
    prefetchUnitMorph: () => {}, // built from years already in: no request
    prefetchViewMorph: pair,
  };
});
jest.mock('../../components/footsteps/layers/FireLayer', () => ({
  __esModule: true,
  default: class {
    constructor(public props: object) {}
    clone = () => this;
  },
  buildFireMarks: () => ({ ids: new Uint32Array() }),
  fireData: () => ({ length: 0, attributes: { getPosition: { value: [] }, getRank: { value: [] } } }),
  fireVisibleFraction: () => 1,
}));
jest.mock('../pastWater', () => ({ ...jest.requireActual('../pastWater'), loadPastWater: async () => null }));

beforeAll(() => {
  window.history.replaceState(null, '', '/?ice=0&pastwater=0&terrain_tiles=1');
  global.fetch = (async (url: string) => {
    fetched.push(url);
    const earth = /earth_(-?\d+)/.exec(url);
    if (earth) asked.terrain.add(Number(earth[1]));
    return { ok: true, blob: async () => new Blob() };
  }) as unknown as typeof fetch;
  global.createImageBitmap = (async () => ({ width: 1, height: 1 })) as unknown as typeof createImageBitmap;
  performance.mark ??= (() => {}) as unknown as typeof performance.mark;
  jest.useFakeTimers();
});
afterAll(() => jest.useRealTimers());

const YEAR = -1000;
const VIEW = { longitude: 0, latitude: 0, zoom: 2 };
/** Well under FIRST_VIEW_WAIT_MS, after which held work starts anyway. */
const WHILE_MS = 5000;

test('only the years that show are asked for until the first view is drawn, and the ones round them after', async () => {
  renderHook(() => useTerrainLayers(YEAR));
  renderHook(() => usePresenceLayers({ enabled: true, time: YEAR, view: VIEW, far: 1, scene: null }));
  const { result } = renderHook(() => useUnitMorph({ wanted: true, time: YEAR, region: WORLD }));
  await act(() => jest.advanceTimersByTimeAsync(WHILE_MS));
  expect(askedYears('terrain')).toEqual([YEAR]);
  expect(askedYears('fires')).toEqual([YEAR]);
  expect(askedYears('groups')).toEqual(result.current.years); // the groups are one morph of the pair

  act(() => void markOnce(FIRST_PEOPLE));
  await act(() => jest.advanceTimersByTimeAsync(WHILE_MS));
  expect(askedYears('terrain').length).toBeGreaterThan(1);
  expect(askedYears('fires').length).toBeGreaterThan(1);
  expect(askedYears('groups').length).toBeGreaterThan(2);
});

test('the terrain detail data is asked for only from the zoom that draws it', async () => {
  const { rerender } = renderHook(({ zoom }) => useTerrainLayers(YEAR, 'whole', zoom), { initialProps: { zoom: VIEW.zoom } });
  await act(() => jest.advanceTimersByTimeAsync(WHILE_MS));
  expect(detailAsked()).toEqual([]);

  rerender({ zoom: DETAIL_MIN_ZOOM });
  await act(() => jest.advanceTimersByTimeAsync(WHILE_MS));
  expect(detailAsked().length).toBeGreaterThan(0);
});
