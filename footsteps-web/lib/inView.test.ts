import { globeWindow, maskInBox, maskOnGlobe } from './inView';

// One wet pixel at 10° E, 20° N on the 2.5′ world grid, in a patch that spans far around it.
const DEG = 24;
const mask = { x0: 0, y0: 0, width: 8640, height: 4320, wet: new Uint8Array(8640 * 4320) };
mask.wet[(90 - 20) * DEG * 8640 + 190 * DEG] = 1;

test('a mask is in view only when a wet pixel is, not merely its patch box', () => {
  expect(maskInBox(mask, { west: 9, south: 19, east: 11, north: 21 })).toBe(true);
  expect(maskInBox(mask, { west: 40, south: 19, east: 50, north: 21 })).toBe(false);
  expect(maskInBox(mask, { west: 9, south: -21, east: 11, north: -19 })).toBe(false);
});

test('a view running past the date line still finds it', () => {
  expect(maskInBox(mask, { west: 360 + 9, south: 19, east: 360 + 11, north: 21 })).toBe(true);
  expect(maskInBox(mask, { west: 170, south: 19, east: 375, north: 21 })).toBe(true);
});

test('on the globe a mask counts only on the near side, and within the screen when zoomed in', () => {
  const at = (longitude: number, latitude: number, zoom: number) => maskOnGlobe(mask, globeWindow({ longitude, latitude, zoom }, 1280, 800, 0.25));
  expect(at(10, 20, 1.5)).toBe(true);
  expect(at(80, 20, 1.5)).toBe(true); // 65° away: still on the facing side
  expect(at(120, 20, 1.5)).toBe(false); // past the horizon
  expect(at(-170, -20, 1.5)).toBe(false); // the far side
  expect(at(10, 20, 6)).toBe(true);
  expect(at(60, 20, 6)).toBe(false); // zoomed in elsewhere
});
