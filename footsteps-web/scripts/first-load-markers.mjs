// The features whose code must load on demand, and the string that says their code is in a script (docs/ops/first-load.md).
// Read by scripts/first-load.mjs --flags (in a browser) and scripts/first-load-budget.mjs (on the built page, in CI).

/**
 * `marker` must survive minification in the feature's own chunk and appear nowhere else. A layer is marked by its
 * `layerName` in quotes: the bare class name also survives in the code that loads it (`new layers.SmokeLayer(…)`), which read
 * as "the smoke layer is in the first load" when it was not.
 */
export const SWEEP = [
  { id: 'close-up 3D', query: 'year=-3000&lat=25.7&lon=32.6&zoom=9', marker: '"Close3DLayer"' },
  { id: 'shelters', query: 'year=1500&lat=9.0&lon=38.7&zoom=10', marker: '"Close3DLayer"' },
  { id: '3D person', query: 'year=-1000&lat=41.9&lon=12.5&zoom=12.8', marker: 'avatar-3d' },
  { id: 'sharper terrain', query: 'year=-1000&lat=41.9&lon=12.5&zoom=5', marker: '"TerrainDetailLayer"' },
  { id: 'trees', query: 'year=-3000&lat=25.7&lon=32.6&zoom=9', marker: '"TreeLayer"' },
  // Zoom 12: smoke is drawn only where walking people are, closer in than the other close-up rows.
  { id: 'smoke', query: 'year=-3000&lat=25.7&lon=32.6&zoom=12', marker: '"SmokeLayer"' },
  { id: 'three.js', query: 'year=-1000&lat=41.9&lon=12.5&zoom=12.8', marker: 'WebGLRenderer' },
  { id: '?bar=old', query: 'bar=old', marker: 'time-overview' },
];
