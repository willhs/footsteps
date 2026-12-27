import { act, renderHook } from '@testing-library/react';
import { loadGridData, loadGridOnly } from './gridLoader';
import usePresenceLayers from './usePresenceLayers';

jest.mock('./gridLoader', () => ({ loadGridData: jest.fn(), loadGridOnly: jest.fn() }));
jest.mock('../layers/FireLayer', () => ({
  __esModule: true,
  default: class {
    constructor(public props: Record<string, unknown>) {}
    clone(props: Record<string, unknown>) {
      return { props: { ...this.props, ...props } };
    }
  },
  buildFireMarks: () => ({ ids: new Uint32Array() }),
  fireData: () => ({ length: 0, attributes: { getPosition: { value: [] }, getRank: { value: [] } } }),
  fireVisibleFraction: () => 1,
}));
jest.mock('../../../lib/pastWater', () => ({ loadPastWater: () => Promise.resolve(null), pastWaterWetAt: () => undefined }));

/** A year within the warm-up window of 1000 BCE that is not the pair on screen: only the background warm-up asks for it. */
const MISSING_YEAR = 100;
/** The warm-up window (WARM_YEARS in usePresenceLayers.ts) is six years; the pair on screen counts in it. */
const WARM_YEARS_UPPER = 6;
const load = loadGridOnly as jest.Mock; // the warm-up asks for the grid alone
const loadFull = loadGridData as jest.Mock; // the pair on screen still starts the full request

describe('firelight background warm-up', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  beforeEach(() => {
    load.mockReset();
    loadFull.mockReset().mockResolvedValue({});
  });

  test('asks for a year that cannot load once, and goes on to the other years', async () => {
    load.mockImplementation((year: number) =>
      year === MISSING_YEAR ? Promise.reject(new Error('404')) : Promise.resolve({}),
    );
    renderHook(() => usePresenceLayers({ enabled: true, time: -1000, view: { longitude: 0, latitude: 0, zoom: 2 }, far: 1, scene: null }));

    await act(() => jest.advanceTimersByTimeAsync(60_000));

    const asked = load.mock.calls.map(([year]) => year as number);
    expect(asked.filter((year) => year === MISSING_YEAR)).toHaveLength(1);
    // The missing year takes a place in the warm-up window but stops nothing.
    expect(new Set(asked).size).toBeGreaterThan(1);
  });

  // Years built by an earlier test stay built (module state), so this one starts from a time they did not warm.
  test('warms only the few years nearest the time, as grid alone, and follows the slider', async () => {
    load.mockResolvedValue({});
    const props = { enabled: true, time: 1500, view: { longitude: 0, latitude: 0, zoom: 2 }, far: 1, scene: null };
    const { rerender } = renderHook((p) => usePresenceLayers(p), { initialProps: props });

    await act(() => jest.advanceTimersByTimeAsync(60_000));

    const onScreen = loadFull.mock.calls.map(([year]) => year as number);
    const warmed = load.mock.calls.map(([year]) => year as number);
    expect(onScreen.length).toBeGreaterThan(0);
    expect(warmed.length).toBeGreaterThan(0);
    expect(warmed.length + onScreen.length).toBeLessThanOrEqual(WARM_YEARS_UPPER);
    expect(warmed.some((year) => onScreen.includes(year))).toBe(false);

    // Moving the slider warms the years round the new time.
    load.mockClear();
    rerender({ ...props, time: -6000 });
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(load.mock.calls.length).toBeGreaterThan(0);
  });
});

describe('at a data year, only that year is waited for', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('draws it without the other year, then holds it while the other loads once time moves towards it', async () => {
    let arrive = () => {};
    // 500 CE is the year before the one on screen: nothing shows of it at 600, and here it is slow to load.
    const slow = new Promise<object>((resolve) => (arrive = () => resolve({})));
    loadFull.mockReset().mockImplementation((year: number) => (year === 500 ? slow : Promise.resolve({})));
    load.mockReset().mockResolvedValue({});
    const props = { enabled: true, time: 600, view: { longitude: 0, latitude: 0, zoom: 2 }, far: 1, scene: null };
    const { result, rerender } = renderHook((p) => usePresenceLayers(p), { initialProps: props });
    const drawn = () => (result.current.layers as unknown as { props: { id: string; visible: boolean } }[]).filter((l) => l.props.visible).map((l) => l.props.id);

    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(drawn()).toEqual(['fire-600']);
    expect(result.current.waiting).toBeNull();

    rerender({ ...props, time: 550 });
    await act(() => jest.advanceTimersByTimeAsync(2000));
    expect(drawn()).toEqual(['fire-600']); // held, not blank
    expect(result.current.waiting).toEqual([500, 600]);

    await act(async () => arrive());
    await act(() => jest.advanceTimersByTimeAsync(2000));
    expect(drawn()).toEqual(['fire-500', 'fire-600']);
    expect(result.current.waiting).toBeNull();
  });
});
