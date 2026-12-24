// On the close-up ground nobody stands in water, nor belongs to a home that does (architecture review 2026-12, bug B: beside a past
// lake the huts in it were left out and their people still drawn). The hook runs on one village with a lake over everything west of it.
import { renderHook, waitFor } from '@testing-library/react';
import useGridLayer from './useGridLayer';
import { rememberGround, wetAt } from '../../../lib/demTiles';
import { worldFrom } from '../../../lib/worldAt';
import type { ViewContext } from './viewContext';

jest.mock('@mapbox/tiny-sdf', () => class {});
jest.mock('../../../lib/rivers', () => ({ ...jest.requireActual('../../../lib/rivers'), loadRivers: () => new Promise(() => {}) }));
jest.mock('../layers/cityLayers', () => ({ __esModule: true, cityLayers: () => [] }));
jest.mock('../layers/GridYearLayer', () => ({
  __esModule: true,
  default: class {
    clone() {
      return this;
    }
  },
}));

const VILLAGE: [number, number] = [14.2, 13.1];
/** The lake lies west of here: through the middle of the village. */
const SHORE = VILLAGE[0];
jest.mock('./gridLoader', () => {
  const morph = () => ({
    length: 1,
    attributes: { getPosition: { value: new Float64Array([14.2, 13.1]) } },
    // A farming village (layers/units.ts UnitKind.Village).
    info: { kind: [1], people: [200], fromPeople: [200], society: [65535] },
  });
  return {
    loadViewMorph: () => undefined,
    prefetchViewMorph: () => {},
    prefetchUnitMorph: () => {},
    loadUnitMorph: async () => morph(),
    loadGrid: async (year: number) => ({ year, units: { length: 1 }, data: { length: 1 }, gridPoints: null, cities: [] }),
    loadGridData: async () => ({}),
  };
});

const world = worldFrom({ seaLevel: 0, lake: { key: 'lake', levelAt: (lon, _lat, h) => (lon < SHORE && h < 329 ? 329 : null) } });
rememberGround('dry-test', { west: 14.1, east: 14.3, south: 13.0, north: 13.2 }, new Float32Array(256 * 256).fill(300));

const view = { longitude: VILLAGE[0], latitude: VILLAGE[1], zoom: 16 };
const ctx: ViewContext = {
  view, camera: view, size: { width: 1280, height: 800 }, globe: false, routineEpoch: null, onGround: true,
  wet: (lon, lat) => wetAt(lon, lat, world),
};

it('draws nobody in the lake, and nobody of a household whose home is in it', async () => {
  const setFeatureCount = () => {};
  const { result } = renderHook(() => useGridLayer({ year: -7000, time: -7000, ctx, households: true, smoke: true, setFeatureCount }));
  await waitFor(() => expect(result.current.people.length).toBeGreaterThan(0));
  const { people, hearths } = result.current;
  expect(people.filter((p) => p.position[0] < SHORE)).toEqual([]);
  // Each person's household, by the hearth list's homes: the village's households whose home is dry.
  const dryHomes = hearths.filter((h) => (h.home[0]) >= SHORE).length;
  expect(new Set(people.map((p) => p.household)).size).toBeLessThanOrEqual(dryHomes);
  expect(people.filter((p) => !p.dwelling || p.dwelling[0] < SHORE)).toEqual([]);
});
