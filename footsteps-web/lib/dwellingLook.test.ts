import { metersPerPixel } from './close3d';
import { dwellingGrow, parseDwellingLook, PLAIN_LOOK, roofColour } from './dwellingLook';

it('changes nothing unless asked', () => {
  for (const raw of [null, '', '1', 'nonsense']) expect(parseDwellingLook(raw)).toEqual(PLAIN_LOOK);
  expect(roofColour([138, 100, 62], PLAIN_LOOK)).toEqual([138, 100, 62]);
});

it('takes any mix of options', () => {
  expect(parseDwellingLook('big,yard')).toEqual({ big: true, roofs: false, yard: true });
  expect(parseDwellingLook('roofs')).toEqual({ big: false, roofs: true, yard: false });
});

it('with big, doubles a dwelling at village zoom and leaves it real size close in', () => {
  const big = parseDwellingLook('big');
  const village = metersPerPixel(16, 41.9);
  expect(dwellingGrow(village, big)).toBeGreaterThan(2 * dwellingGrow(village, PLAIN_LOOK) - 0.01);
  expect(dwellingGrow(metersPerPixel(18, 41.9), big)).toBe(1);
});

it('with roofs, every channel gets paler', () => {
  const [r, g, b] = roofColour([138, 100, 62], parseDwellingLook('roofs'));
  expect(r).toBeGreaterThan(138);
  expect(g).toBeGreaterThan(100);
  expect(b).toBeGreaterThan(62);
});
