import { rememberGround, wetAt } from './groundHeights';
import { worldFrom } from './worldAt';

// One loaded tile of ground at 300 m: the hearths' smoke reads it back (hooks/useSmokeLayer.ts).
const bbox = { west: 31.0, east: 31.1, south: 30.0, north: 30.1 };
rememberGround('13/0/0', bbox, new Float32Array(256 * 256).fill(300));

test('a hearth is over water where the world says sea, past water or ice, and nowhere without a loaded tile', () => {
  const lake = { key: 'mega-chad', levelAt: (lon: number, _lat: number, h: number) => (lon < 31.03 && h < 329 ? 329 : null) };
  const ice = { key: 'ice22500', shareAt: (lon: number) => (lon > 31.07 ? 1 : 0) };
  const world = worldFrom({ seaLevel: 0, lake, ice });
  expect(wetAt(31.01, 30.05, world)).toBe(true); // in the lake
  expect(wetAt(31.05, 30.05, world)).toBe(false);
  expect(wetAt(31.09, 30.05, world)).toBe(true); // on the ice
  expect(wetAt(31.05, 30.05, worldFrom({ seaLevel: 300 }))).toBe(true); // the sea at the ground's height
  expect(wetAt(40, 30.05, worldFrom({ seaLevel: 1000 }))).toBe(false); // no tile loaded there
});
