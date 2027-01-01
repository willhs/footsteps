import { act, renderHook } from '@testing-library/react';
import useCatchUp, { CATCH_UP_SHARE, CATCH_UP_TAU_MS } from './useCatchUp';

describe('useCatchUp: glide across jumps, follow small moves', () => {
  let now = 0;
  let queued: FrameRequestCallback[] = [];
  beforeEach(() => {
    now = 0;
    queued = [];
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => (queued.push(cb), queued.length));
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());
  const frames = (ms: number, step = 16) =>
    act(() => {
      for (let t = 0; t < ms; t += step) {
        now += step;
        const run = queued;
        queued = [];
        run.forEach((cb) => cb(now));
      }
    });

  test('a small move (a scrub step) is drawn at once', () => {
    const { result, rerender } = renderHook(({ t }) => useCatchUp(t, 100), { initialProps: { t: 1000 } });
    rerender({ t: 1000 + CATCH_UP_SHARE * 100 * 0.9 });
    expect(result.current).toBeCloseTo(1009);
  });

  test('a jump (a year pair landing after a wait) glides there instead of snapping', () => {
    const { result, rerender } = renderHook(({ t }) => useCatchUp(t, 100), { initialProps: { t: 1100 } });
    rerender({ t: 1150 });
    expect(result.current).toBe(1100); // the first frame still shows where the map was
    frames(CATCH_UP_TAU_MS);
    expect(result.current).toBeGreaterThan(1120);
    expect(result.current).toBeLessThan(1150);
    frames(CATCH_UP_TAU_MS * 8);
    expect(result.current).toBe(1150);
  });
});
