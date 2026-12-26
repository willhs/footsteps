// How far between two data years the map draws, and that it costs nothing while there is nothing to draw.
import { act, renderHook } from '@testing-library/react';
import usePairProgress, { type HeldPair } from './usePairProgress';

let queued: FrameRequestCallback[] = [];
let now = 0;
beforeEach(() => {
  queued = [];
  now = 0;
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => queued.push(cb));
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
const run = (frames: number) =>
  act(() => {
    for (let i = 0; i < frames; i++) {
      now += 16;
      const due = queued;
      queued = [];
      due.forEach((cb) => cb(now));
    }
  });
const mount = (held: HeldPair | null, time: number) =>
  renderHook((p: { held: HeldPair | null; time: number }) => usePairProgress(p.held, p.time), { initialProps: { held, time } });

const PAIR = { y0: 1000, y1: 1100 };

test('with nothing held, a jump in time asks for no animation frame', () => {
  const { result, rerender } = mount(null, 1000);
  rerender({ held: null, time: -50000 });
  expect(result.current).toEqual({ progress: 0, fresh: false });
  expect(queued).toHaveLength(0);
});

test('the pair for the time: its share, and fresh', () => {
  expect(mount(PAIR, 1025).result.current).toEqual({ progress: 0.25, fresh: true });
});

test('a pair held from another time stays at its nearer end, then the next one glides in from there', () => {
  const { result, rerender } = mount(PAIR, 1100);
  rerender({ held: PAIR, time: 1150 });
  expect(result.current).toEqual({ progress: 1, fresh: false });
  rerender({ held: { y0: 1100, y1: 1200 }, time: 1150 });
  expect(result.current).toEqual({ progress: 0, fresh: true }); // no snap: it starts where the map was
  run(200);
  expect(result.current.progress).toBe(0.5);
});

test('with one end not loaded, only that end can be drawn, and it is fresh only there', () => {
  const later = { ...PAIR, ends: [1100, 1100] as const };
  expect(mount(later, 1100).result.current).toEqual({ progress: 1, fresh: true });
  expect(mount(later, 1050).result.current).toEqual({ progress: 1, fresh: false });
});
