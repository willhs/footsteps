// Moving the map rewrites the address once it rests, and never adds to the history (docs/ops/shared-links.md).
import { act, renderHook } from '@testing-library/react';
import { resetFlags } from '@/lib/flags';
import type { Page } from '../mapState/usePage';
import type { View } from '../mapState/useView';
import useSharedAddress from './useSharedAddress';

type At = { time?: number; latitude?: number; longitude?: number; zoom?: number; hour?: number | null; globe?: boolean };
const START: Required<At> = { time: -1000, latitude: 30, longitude: 62, zoom: 2.4, hour: 10.5, globe: false };

/** The two parts of the map's state the address is made from. */
function parts(at: At): [Page, View] {
  const { time, latitude, longitude, zoom, hour, globe } = { ...START, ...at };
  return [
    { time, flags: { globe } } as Page,
    { ctx: { view: { latitude, longitude, zoom } }, sun: { linkHour: hour, linkSun: 'north' } } as View,
  ];
}

function visit(query: string, at: At = {}) {
  resetFlags();
  window.history.replaceState(null, '', `/${query}`);
  return renderHook((next: At) => useSharedAddress(...parts(next)), { initialProps: at });
}
const rest = (ms = 400) => act(() => void jest.advanceTimersByTime(ms));
/** The visitor's hand on the page, which every change they make starts with. */
const press = () => act(() => void window.dispatchEvent(new Event('pointerdown')));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  resetFlags();
  window.history.replaceState(null, '', '/');
});

it('leaves a visit that only looks with the address it came with', () => {
  visit('');
  rest(5000);
  expect(window.location.search).toBe('');
});

it('leaves an old link as it was written until the view moves', () => {
  const link = '?lat=12&lng=7&z=8&tilt=1';
  const { rerender } = visit(link, { latitude: 12, longitude: 7, zoom: 8 });
  rest(5000);
  expect(window.location.search).toBe(link);
  press();
  rerender({ latitude: 13, longitude: 7, zoom: 8 });
  rest();
  expect(window.location.search).toBe('?lat=13&tilt=1&year=-1000&lon=7&zoom=8');
});

it('keeps a link this screen cannot show in full as it was sent, until the visitor acts', () => {
  const link = '?year=-1000&lat=85&lon=62&zoom=3';
  const { rerender } = visit(link, { latitude: 85, zoom: 3 });
  // The map holds the centre short of the pole, by itself.
  rerender({ latitude: 80.87, zoom: 3 });
  rest(5000);
  expect(window.location.search).toBe(link);
  press();
  rerender({ time: 100, latitude: 80.87, zoom: 3 });
  rest();
  expect(window.location.search).toBe('?year=100&lat=80.87&lon=62&zoom=3');
});

it('writes a drag and a scrub once, after they rest, and adds no history entry', () => {
  const written = jest.spyOn(window.history, 'replaceState');
  const { rerender } = visit('?trees=0');
  written.mockClear();
  const entries = window.history.length;
  press();
  for (let step = 1; step <= 50; step++) {
    rerender({ time: -1000 + step, latitude: 30 + step / 100, zoom: 2.4 + step / 10 });
    rest(16);
  }
  expect(written).not.toHaveBeenCalled();
  rest();
  expect(written).toHaveBeenCalledTimes(1);
  expect(window.location.search).toBe('?trees=0&year=-950&lat=30.5&lon=62&zoom=7.4');
  expect(window.history.length).toBe(entries);
  written.mockRestore();
});

it('says the globe this browser saved, which a link would otherwise lose', () => {
  visit('', { globe: true });
  rest();
  expect(window.location.search).toBe('?year=-1000&lat=30&lon=62&zoom=2.4&globe=1');
});

it('writes the way back to the opening view too', () => {
  const { rerender } = visit('');
  press();
  rerender({ globe: true, hour: 22 });
  rest();
  expect(window.location.search).toBe('?year=-1000&lat=30&lon=62&zoom=2.4&hour=22&globe=1');
  rerender({});
  rest();
  expect(window.location.search).toBe('?year=-1000&lat=30&lon=62&zoom=2.4');
});
