// The page's side of the steps into the close-up (lib/closeUpSteps.ts): what is mounted while the code loads, fails or is already there.
import { act, renderHook } from '@testing-library/react';
import { CLOSE_UP_FROM_ZOOM, NO_CLOSE_UP_FLAGS } from '@/lib/closeUp';
import { PLAIN_LOOK } from '@/lib/dwellingLook';
import { useCloseUp } from './useCloseUp';

const mockLoad = jest.fn();
let mockCode: object | null = null;
jest.mock('../../../lib/lazyModule', () => {
  const { useLazy } = jest.requireActual('../../../lib/lazyModule');
  return { useLazy, prefetchAfterFirstView: () => () => {}, lazy: () => ({ load: () => mockLoad(), current: () => mockCode }) };
});
jest.mock('@mapbox/tiny-sdf', () => class {}); // ES-only, pulled in by deck.gl's text layer; no text is drawn here

const CODE = { default: class {} };
const IN = CLOSE_UP_FROM_ZOOM + 0.5;
const OUT = CLOSE_UP_FROM_ZOOM - 0.5;
const flush = () => act(async () => {});

type At = { zoom: number; globe?: boolean; year?: number };
function visit() {
  const { result, rerender } = renderHook(
    ({ zoom, globe = false, year = 1000 }: At) =>
      useCloseUp({ flags: { ...NO_CLOSE_UP_FLAGS, close3d: true }, dwellingLook: PLAIN_LOOK, zoom, globe, settlements: true, mode: 'auto', year }),
    { initialProps: { zoom: OUT } as At },
  );
  return {
    go: rerender,
    now: () => [result.current.step, result.current.scene !== null],
    report: (covered: boolean) => act(() => result.current.onCover(covered)),
  };
}

beforeEach(() => {
  mockCode = null;
  mockLoad.mockReset().mockResolvedValue(CODE);
});

test('in for the first time: the code, then the ground, then the view is covered; out again at once', async () => {
  const v = visit();
  expect(v.now()).toEqual(['flat', false]);
  v.go({ zoom: IN });
  expect(v.now()).toEqual(['fetching', false]);
  await flush();
  expect(v.now()).toEqual(['building', true]);
  v.report(true);
  expect(v.now()).toEqual(['covered', true]);
  v.go({ zoom: OUT });
  expect(v.now()).toEqual(['flat', false]);
});

test('out while the code is on its way: it arrives to a flat map, and the next way in does not wait', async () => {
  const v = visit();
  v.go({ zoom: IN });
  v.go({ zoom: OUT });
  await flush();
  expect(v.now()).toEqual(['flat', false]);
  mockCode = CODE; // it is kept by the module
  v.go({ zoom: IN });
  await flush();
  expect(v.now()).toEqual(['building', true]);
});

test('the code fails to load: the flat map stays, and coming back in asks again', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockLoad.mockRejectedValueOnce(new Error('offline'));
  const v = visit();
  v.go({ zoom: IN });
  await flush();
  expect(v.now()).toEqual(['fetching', false]);
  v.go({ zoom: OUT });
  v.go({ zoom: IN });
  await flush();
  expect(v.now()).toEqual(['building', true]);
  warn.mockRestore();
});

test('another year keeps the step; the globe leaves the close-up as zooming out does', async () => {
  const v = visit();
  v.go({ zoom: IN });
  await flush();
  v.report(true);
  v.go({ zoom: IN, year: -5000 });
  expect(v.now()).toEqual(['covered', true]);
  v.go({ zoom: IN, globe: true });
  expect(v.now()).toEqual(['flat', false]);
  v.report(true); // from the visit that ended
  expect(v.now()).toEqual(['flat', false]);
});
