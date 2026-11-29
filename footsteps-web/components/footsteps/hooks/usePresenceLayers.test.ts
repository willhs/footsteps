import { act, renderHook } from '@testing-library/react';
import { TARGET_YEARS } from '@/lib/constants';
import { loadGridData } from './gridLoader';
import usePresenceLayers from './usePresenceLayers';

jest.mock('./gridLoader', () => ({ loadGridData: jest.fn() }));
jest.mock('../layers/FireLayer', () => ({
  __esModule: true,
  default: class {
    clone() {
      return this;
    }
  },
  buildFireMarks: () => [],
  fireData: () => ({}),
  fireVisibleFraction: () => 1,
}));
jest.mock('../../../lib/pastWater', () => ({ loadPastWater: () => Promise.resolve(null), pastWaterWetAt: () => undefined }));

/** A year near 1000 BCE that is not one of the pair on screen: only the background warm-up asks for it. */
const MISSING_YEAR = -3000;
const load = loadGridData as jest.Mock;

describe('firelight background warm-up', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('asks for a year that cannot load once, and goes on to the other years', async () => {
    load.mockImplementation((year: number) =>
      year === MISSING_YEAR ? Promise.reject(new Error('404')) : Promise.resolve({}),
    );
    renderHook(() => usePresenceLayers({ enabled: true, time: -1000, view: { longitude: 0, latitude: 0, zoom: 2 }, far: 1 }));

    await act(() => jest.advanceTimersByTimeAsync(60_000));

    const asked = load.mock.calls.map(([year]) => year as number);
    expect(asked.filter((year) => year === MISSING_YEAR)).toHaveLength(1);
    // The warm-up holds as many years as there are HYDE years; the missing one takes a place but stops nothing.
    expect(new Set(asked).size).toBe(TARGET_YEARS.length);
  });
});
