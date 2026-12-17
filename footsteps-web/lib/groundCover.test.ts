import { COVER_SHADER_MODULE, COVER_SHORE, COVER_WATER, COVER_WET, LIT_LAND } from './groundCover';

test('the shoreline lies between open water and wet ground, and land is above it', () => {
  expect(COVER_WATER).toBeLessThan(COVER_SHORE);
  expect(COVER_SHORE).toBeLessThan(COVER_WET);
  expect(COVER_SHORE).toBe(-0.75);
  expect(LIT_LAND.layer).toBeGreaterThan(COVER_SHORE);
});

test('the shaders read the same numbers the mesh writes', () => {
  const fs = COVER_SHADER_MODULE.fs;
  expect(fs).toContain('const float COVER_WATER = -1.0;');
  expect(fs).toContain('const float COVER_WET = -0.5;');
  expect(fs).toContain('const float COVER_SHORE = -0.75;');
});

test('the shader helpers agree with the encoding (evaluated as the GLSL is written)', () => {
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const offshore = (layer: number) => clamp((COVER_SHORE - layer) / (COVER_SHORE - COVER_WATER));
  const wet = (layer: number) => clamp(layer / COVER_WET);
  expect(offshore(COVER_SHORE)).toBe(0);
  expect(offshore(COVER_WATER)).toBe(1);
  expect(wet(COVER_WET)).toBe(1);
  expect(wet(0)).toBe(0);
  expect(wet(0.8)).toBe(0); // canopy is dry
  // Before: `clamp(-layer * 2.0, 0.0, 1.0)` and `(-0.75 - layer) / 0.25`.
  for (const layer of [-1, -0.9, -0.75, -0.6, -0.5, -0.2, 0, 0.5, 1]) {
    expect(wet(layer)).toBeCloseTo(clamp(-layer * 2), 12);
    expect(offshore(layer)).toBeCloseTo(clamp((-0.75 - layer) / 0.25), 12);
  }
});
