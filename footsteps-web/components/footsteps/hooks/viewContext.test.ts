import { WebMercatorViewport } from '@deck.gl/core';
import { screenBox, screenSize } from './viewContext';

it('bounds the screen as deck.gl does, latitudes clamped', () => {
  const view = { longitude: 12, latitude: 41, zoom: 8, pitch: 30, bearing: 10 };
  const [west, south, east, north] = new WebMercatorViewport({ ...view, width: 1200, height: 800 }).getBounds();
  expect(screenBox(view, { width: 1200, height: 800 })).toEqual({ west, south, east, north });
  const far = screenBox({ longitude: 0, latitude: 80, zoom: 1 }, { width: 1200, height: 800 });
  expect(far.north).toBeLessThanOrEqual(90);
  expect(far.south).toBeGreaterThanOrEqual(-90);
});

it('treats a missing pitch and bearing as zero', () => {
  const size = { width: 800, height: 600 };
  expect(screenBox({ longitude: 5, latitude: 5, zoom: 6 }, size)).toEqual(screenBox({ longitude: 5, latitude: 5, zoom: 6, pitch: 0, bearing: 0 }, size));
});

it('reads the window size', () => {
  expect(screenSize()).toEqual({ width: window.innerWidth, height: window.innerHeight });
});
