#!/usr/bin/env node
// Is this branch faster or slower than main? The app's own builders, in a real Chromium, both sides in turn
// (docs/ops/browser-checks.md "Break, replay, time").
//
//   node scripts/speed.mjs                    every case of scripts/speed-cases.mjs
//   node scripts/speed.mjs groups people      these
//     --against REF   what to compare with (default: where this branch left main)
//     --seconds N     time spent in timed runs, over all cases (default 30; loading comes on top)
//     --pairs N       pages opened for each side (default 6, and fewer cannot call a difference)
//     --data DIR      a folder holding data/tiles, for the real population (default: this checkout's or the primary one's)
//     --anyway        time a case even when both sides run the same code (shows how far the same code moves here)
//
// Nothing is built by Next: each side's TypeScript is compiled file by file and run in the page (scripts/app-modules.mjs),
// with that side's public/ files served to it. So it times the model and people builders, not drawing: for frame rates use
// measure-fps and measure-view. With no real population here, both sides get the same invented one, on the real terrain.
// A difference is called only when every pair of pages agrees (scripts/speed-lib.mjs); otherwise: no clear difference.
// Exit 0: nothing slower. 1: something slower. 2: a case could not run, or the run itself failed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { gather, installModules, nodeApp } from './app-modules.mjs';
import { launch } from './browser.mjs';
import { positive } from './counts.mjs';
import { CASES, YEAR } from './speed-cases.mjs';
import { judge, line } from './speed-lib.mjs';
import { serveStatic } from './static-server.mjs';
import { commitTree, onStop, removeTree } from './trees.mjs';
import { beforeSource } from './visual-before.mjs';
import { dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(WEB, '..');
const SECONDS = 30;
const PAIRS = 6;
const MIN_RUNS = 3;
const WARM_UPS = 2;
const VALUES = ['against', 'seconds', 'pairs', 'data'];

const stop = (message) => {
  console.error(message);
  process.exit(2);
};
// Anything that goes wrong, such as a browser that will not start, is "could not run": Node's own exit 1 would read as
// "something is slower".
process.on('uncaughtException', (error) => stop(error?.message ?? String(error)));

const named = [];
const values = {};
let anyway = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--') continue;
  if (argv[i] === '--anyway') anyway = true;
  else if (!argv[i].startsWith('--')) named.push(argv[i]);
  else if (VALUES.includes(argv[i].slice(2)) && argv[i + 1] !== undefined) values[argv[i].slice(2)] = argv[++i];
  else stop(`Unknown argument ${argv[i]} (see the top of scripts/speed.mjs)`);
}
const unknown = named.filter((id) => !CASES.some((c) => c.id === id));
if (unknown.length) stop(`No case ${unknown.join(', ')}. Known: ${CASES.map((c) => c.id).join(', ')}`);
const asked = named.length ? CASES.filter((c) => named.includes(c.id)) : CASES;
const pairs = positive('--pairs', values.pairs ?? PAIRS, { whole: true });
const budgetS = positive('--seconds', values.seconds ?? SECONDS);

const before = beforeSource(REPO, values.against);
if (before.kind !== 'commit') stop(before.why ?? `${values.against} is a built folder: give a commit`);

const temporary = [];
onStop(() => temporary.forEach(removeTree));
const tree = commitTree(REPO, before.sha);
temporary.push(tree);
const webs = { before: path.join(tree, 'footsteps-web'), now: WEB };

// ---- what each side runs, and whether it differs ------------------------------------------------------------------------
/** A file or folder under public/, as one string: a change to the data a case reads is a change to what it times. */
const content = (file) => {
  if (!fs.existsSync(file)) return '';
  if (!fs.statSync(file).isDirectory()) return fs.readFileSync(file).toString('base64');
  return fs.readdirSync(file).sort().map((f) => `${f}:${content(path.join(file, f))}`).join(',');
};
const skipped = [];
const cases = asked.flatMap((c) => {
  const code = {};
  try {
    for (const [side, web] of Object.entries(webs)) code[side] = gather(web, c.entries);
  } catch (error) {
    skipped.push(`${c.id}: NOT RUN (${error.message})`);
    return [];
  }
  const same = JSON.stringify(code.before) === JSON.stringify(code.now) && c.reads.every((f) => content(path.join(webs.before, 'public', f)) === content(path.join(webs.now, 'public', f)));
  if (same && !anyway) {
    console.log(`${c.id.padEnd(14)} no difference to time: both sides run the same code and data`);
    return [];
  }
  return [{ ...c, code }];
});
if (!cases.length) {
  console.log(skipped.join('\n'));
  process.exit(skipped.length ? 2 : 0);
}

// ---- the data -------------------------------------------------------------------------------------------------------------
const extra = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-'));
temporary.push(extra);
fs.writeFileSync(path.join(extra, 'speed.html'), '<!doctype html><title>speed</title>');
const dataRoot = findDataRoot(WEB, values.data ?? process.env.FOOTSTEPS_DATA);
const real = dataRoot !== null && fs.existsSync(path.join(dataRoot, 'data/tiles/grid', `humans_${YEAR}.webp`));

/** With no real grid: HYDE-sized, people in every 5′ cell from the Sahel to Scandinavia (as made-up-world.mjs, finer). */
async function inventPopulation(file) {
  const app = nodeApp(WEB);
  const { peopleToLevel } = app('lib/peopleLevels.ts');
  const { hash3 } = app('lib/rng.ts');
  const { HYDE_WIDTH } = app(`components/footsteps/hooks/correctWorld.ts`);
  const height = HYDE_WIDTH / 2;
  const perDegree = HYDE_WIDTH / 360;
  const pixels = Buffer.alloc(HYDE_WIDTH * height * 3);
  for (let row = (90 - 66) * perDegree; row < (90 - 4) * perDegree; row++) {
    for (let col = (180 - 11) * perDegree; col < (180 + 51) * perDegree; col++) {
      const level = peopleToLevel(2 ** (11 * hash3(row, col, 0))); // 1 to 2,000 a cell, unlike the cells beside it
      pixels.set([level >> 8, level & 255, 0], (row * HYDE_WIDTH + col) * 3);
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(pixels, { raw: { width: HYDE_WIDTH, height, channels: 3 } }).webp({ lossless: true, effort: 0 }).toFile(file);
}
if (!real) await inventPopulation(path.join(extra, 'grid', `humans_${YEAR}.webp`));

// ---- time -----------------------------------------------------------------------------------------------------------------
const servers = {};
for (const [side, web] of Object.entries(webs)) {
  servers[side] = await serveStatic([extra, ...(real ? dataRoots(dataRoot) : []), path.join(web, 'public')]);
}
const browser = await launch();
const failed = new Map(); // case id -> why it cannot run

/** A page of one side with every case loaded and warm. */
async function open(side) {
  const context = await browser.newContext();
  const page = await context.newPage();
  // The app answers a file it cannot load with a warning and carries on: that warning is why a case cannot run.
  let warning = '';
  page.on('console', (message) => ['warning', 'error'].includes(message.type()) && (warning = message.text()));
  await page.goto(`${servers[side].base}/speed.html`);
  await page.evaluate(installModules, Object.assign({}, ...cases.map((c) => c.code[side])));
  for (const c of cases) {
    if (failed.has(c.id)) continue;
    try {
      const text = (f) => (f ? f.toString() : 'undefined');
      const shared = Object.entries(c.shared).map(([name, f]) => `${name}: ${f}`).join(',');
      // The functions arrive as text, and are made once here.
      await page.evaluate(
        `(async () => {
          const load = window.__load;
          const shared = {${shared}};
          const before = ${text(c.before)};
          const run = ${text(c.run)};
          // Cases that set up the same way share it: the site images are large.
          const setups = (window.__setups ??= {});
          const state = await (setups[${JSON.stringify(text(c.setup))}] ??= (${text(c.setup)})(load));
          const once = () => {
            const arg = before?.(load, state, shared);
            const from = performance.now();
            run(load, state, arg, shared);
            return performance.now() - from;
          };
          for (let i = 0; i < ${WARM_UPS}; i++) once();
          (window.__cases ??= {})[${JSON.stringify(c.id)}] = once;
        })()`,
      );
    } catch (error) {
      failed.set(c.id, `${side === 'before' ? `at ${before.sha.slice(0, 8)}` : 'in this checkout'}: ${error.message.split('\n')[0]}${warning ? `; the page said: ${warning}` : ''}`);
    }
  }
  return { page, context };
}

const sample = (page, id, forMs) =>
  page.evaluate(
    ({ id, forMs, least }) => {
      const times = [];
      const from = performance.now();
      while (times.length < least || performance.now() - from < forMs) times.push(window.__cases[id]());
      return times;
    },
    { id, forMs, least: MIN_RUNS },
  );

const forMs = (budgetS * 1000) / (pairs * 2 * cases.length);
const results = new Map(cases.map((c) => [c.id, []]));
const started = Date.now();
for (let i = 0; i < pairs; i++) {
  // Which side goes first turns about, so neither always meets the quieter machine.
  const order = i % 2 ? ['now', 'before'] : ['before', 'now'];
  const pages = {};
  for (const side of order) pages[side] = await open(side);
  for (const c of cases) {
    if (failed.has(c.id)) continue;
    const pair = {};
    for (const side of order) pair[side] = await sample(pages[side].page, c.id, forMs);
    results.get(c.id).push(pair);
  }
  for (const side of order) await pages[side].context.close();
}
await browser.close();
for (const { server } of Object.values(servers)) server.close();

console.log(`\n${before.sha.slice(0, 8)} (before) against this checkout (now), ${pairs} pairs of pages in Chromium, ${((Date.now() - started) / 1000).toFixed(0)} s`);
console.log(`Population ${YEAR}: ${real ? `real (${path.join(dataRoot, 'data/tiles/grid')})` : 'invented (no data/tiles/grid here); terrain, water, rivers and catalogue are real'}`);
console.log(`Load ${os.loadavg()[0].toFixed(1)} on ${os.availableParallelism()} cores${os.loadavg()[0] > os.availableParallelism() ? ': busy, so a small real change can stay hidden' : ''}`);
let slower = false;
for (const c of cases) {
  if (failed.has(c.id)) continue;
  const summary = judge(results.get(c.id));
  slower ||= summary.verdict === 'slower';
  console.log(line(c.id, summary));
}
for (const [id, why] of failed) skipped.push(`${id}: NOT RUN (${why})`);
if (skipped.length) console.log(skipped.join('\n'));
process.exit(skipped.length ? 2 : slower ? 1 : 0);
