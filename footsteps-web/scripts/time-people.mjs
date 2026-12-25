// How long the close-up's people take to rebuild when a pan leaves the view box (components/footsteps/hooks/useStreetScene.ts):
// river siting, `peopleForMorph` and `footprintData`, timed in plain Node on dense towns and dense villages by the Nile, with the
// shipped rivers (public/water/rivers.json). Not a frame rate: headless frames are throttled (docs/ops/close-up-scene.md).
//
//   node scripts/time-people.mjs
//
// "from scratch" builds the panned box with nothing kept; "after a pan" builds it with the cache left by the box before the pan.
import Module, { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// The app's TypeScript, loaded as it is: transpiled on require, `@/` from the package root. The layer class is not drawn here, so
// deck.gl (ESM, WebGL) is stubbed.
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  let path = request.startsWith('@/') ? join(root, request.slice(2)) : request;
  // A `.ts` before anything else of that name (lib/demography.ts sits beside lib/demography.json).
  if (path.startsWith('.') && parent) path = join(dirname(parent.filename), path);
  if (existsSync(`${path}.ts`)) path = `${path}.ts`;
  return resolve.call(this, path, parent, ...rest);
};
const load = Module._load;
Module._load = function (request, ...rest) {
  return request.startsWith('@deck.gl/') ? { ScatterplotLayer: class {} } : load.call(this, request, ...rest);
};
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};

const people = { ...require('../components/footsteps/layers/peopleGen.ts'), ...require('../components/footsteps/layers/PeopleLayer.ts') };
const { UnitKind } = require('../components/footsteps/layers/units.ts');
const { decodeRivers } = require('../lib/rivers.ts');
const { riverBanks } = require('../lib/riverBanks.ts');
const { siteClose } = require('../lib/campSiting.ts');
const { planOf, planAttributes } = require('../lib/routine.ts');

const rivers = decodeRivers(JSON.parse(readFileSync(join(root, 'public/water/rivers.json'), 'utf8')));
const banks = riverBanks(rivers);
const YEAR = 1500;
const LAYOUT = 'households';
const RUNS = 15;
const WARMUPS = 3;

/** Groups on a grid of `columns` × `rows`, `step` degrees apart. */
const gridOf = (columns, rows, step, group) =>
  Array.from({ length: columns }, (_, c) =>
    Array.from({ length: rows }, (_, r) => ({ lon: 30.9 + c * step, lat: 29.9 + r * step, ...group })),
  );

const SCENES = [
  // The view box holds `held` columns; the pan moves it `pan` columns on, so most groups stay.
  { name: 'dense towns (15 of 100,000 in view, 12 kept)', columns: gridOf(6, 3, 0.07, { kind: UnitKind.Glow, from: 95_000, to: 100_000 }), held: 5, pan: 1 },
  { name: 'dense villages (250 of 300 in view, 190 kept)', columns: gridOf(31, 10, 0.02, { kind: UnitKind.Village, from: 280, to: 300 }), held: 25, pan: 6 },
];

/** The hook's build: each group sited by its river, its people generated, then laid out three prints a person. */
function build(columns, cache) {
  const groups = columns.flat().map((g) => {
    const [lon, lat] = siteClose(rivers, banks, g.lon, g.lat, g.kind);
    return { ...g, lon, lat, home: [g.lon, g.lat] };
  });
  const built = people.peopleForMorph(groups, YEAR, LAYOUT, banks, cache);
  for (const part of [built.steady, built.leaving, built.entering]) people.footprintData(part);
  return built;
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const timed = (f) => {
  const t0 = performance.now();
  const value = f();
  return [performance.now() - t0, value];
};

for (const { name, columns, held, pan } of SCENES) {
  const before = columns.slice(0, held);
  const after = columns.slice(pan, pan + held);
  const rows = { 'from scratch': [], 'after a pan': [] };
  const plans = { 'from scratch': [], 'after a pan': [] };
  let count = 0;
  for (let run = 0; run < WARMUPS + RUNS; run++) {
    for (const mode of Object.keys(rows)) {
      const cache = people.newPeopleCache?.();
      // What the box before the pan left behind, day plans and all (they are worked out as deck.gl uploads).
      if (mode === 'after a pan') {
        const first = build(before, cache);
        for (const p of [first.steady, first.leaving, first.entering].flat()) planOf(p, 0);
      }
      const [ms, built] = timed(() => build(after, mode === 'after a pan' ? cache : people.newPeopleCache?.()));
      const all = [built.steady, built.leaving, built.entering].flat();
      const [planMs] = timed(() => all.forEach((p) => planAttributes(planOf(p, 0))));
      count = all.length;
      if (run < WARMUPS) continue;
      rows[mode].push(ms);
      plans[mode].push(planMs);
    }
  }
  console.log(`${name}: ${count.toLocaleString()} people`);
  for (const mode of Object.keys(rows)) {
    console.log(`  ${mode.padEnd(14)} build ${median(rows[mode]).toFixed(1).padStart(6)} ms (max ${Math.max(...rows[mode]).toFixed(1)}), then day plans at upload ${median(plans[mode]).toFixed(1).padStart(6)} ms`);
  }
}
