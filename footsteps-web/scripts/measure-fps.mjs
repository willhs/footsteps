#!/usr/bin/env node
// Frame rate of the close-up default view, and what each close-up feature costs (docs/ops/first-load.md).
//
//   node scripts/measure-fps.mjs --base https://footsteps.willhs.me --json out.json
//     [--scenes rome,memphis,amazon,alps] [--zooms 10,13,15] [--variants default,trees=0] [--headless] [--shots DIR] [--wait-quiet 0.5] [--stop-if-active 30]
//
// Headed Chrome by default, 1440 x 900 at device scale 2 (a Retina screen). For each view it loads the default, then each variant
// (one feature off), then the default again, so a view's numbers are taken minutes apart and the two defaults show the noise.
// Per load: wait until the groups are drawn and the page has been calm (no request, no long task) for a few seconds, then
//   still: 3 s untouched;  pan: one 4 s drag over ground not yet built;  again: the same drag over ground now built.
// `--wait-quiet N` waits before each load until the 1-minute load average per core is under N (default 0: do not wait).
// `--stop-if-active S` stops (keeping what it has) once someone has used the keyboard or mouse in the last S seconds: the
// windows take focus, and the numbers would be of a shared machine (macOS only).
// The app reports 4 GB of memory, so the background warm-up of other years holds 12 years, not 30, and a load calms sooner.
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { connectDeck } from './page-deck.mjs';
import { BROWSER_CHANNEL, GPU_ARGS, HEADED_ARGS, installRecorder, loadPerCore, median, windowStats } from './measure-lib.mjs';

/** The terrain goal's relief and forest scenes (terrain-bench-lib.mjs) plus a farmed European village. */
const SCENES = {
  rome: { year: -1000, lat: 41.9, lon: 12.5 },
  memphis: { year: -3000, lat: 29.85, lon: 31.25 },
  amazon: { year: 1000, lat: -3.1, lon: -60.0 },
  alps: { year: 1000, lat: 46.55, lon: 8.0 },
};
/** Default-on features that draw in the close-up (docs/ops/flags.md). `avatar` is the 3D person in the "Someone in view" card, up by default close in. */
const FEATURES = ['sky', 'trees', 'fields', 'shelters', 'smoke', 'ground', 'weather', 'routine', 'avatar', 'ice', 'pastwater', 'terrain_tiles'];
const VARIANTS = {
  default: '',
  ...Object.fromEntries(FEATURES.map((f) => [`${f}=0`, `${f}=0`])),
  'all-off': FEATURES.map((f) => `${f}=0`).join('&'),
  'close3d=0': 'close3d=0',
};
const VIEWPORT = { width: 1440, height: 900 };
const CALM_MS = 3000; // no request and no long task for this long
const CALM_CAP_MS = 90_000;
const STILL_MS = 3000;
const DRAG_MS = 4000;
const DRAG = { x: 300, y: 120 };
const QUIET_WAIT_CAP_MS = 5 * 60_000;

const opts = { base: 'https://footsteps.willhs.me', scenes: Object.keys(SCENES).join(','), zooms: '10,13,15', variants: Object.keys(VARIANTS).join(','), 'wait-quiet': '0' };
let headless = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--headless') headless = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i];
  else throw new Error(`Unexpected argument ${argv[i]}`);
}
const pick = (table, ids) =>
  ids.split(',').map((id) => {
    if (!(id in table)) throw new Error(`Unknown ${id}: ${Object.keys(table).join(', ')}`);
    return id;
  });
const scenes = pick(SCENES, opts.scenes);
const variants = pick(VARIANTS, opts.variants);
const zooms = opts.zooms.split(',').map(Number);
const quietUnder = Number(opts['wait-quiet']);
const stopIfActive = Number(opts['stop-if-active'] ?? 0);
const idleSeconds = () => Number(execSync("ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print int($NF/1000000000); exit}'").toString());
class Stopped extends Error {}
if (opts.shots) fs.mkdirSync(opts.shots, { recursive: true });

const browser = await chromium.launch({ headless, channel: BROWSER_CHANNEL, args: headless ? GPU_ARGS : [...GPU_ARGS, ...HEADED_ARGS] });

async function waitForQuietMachine() {
  const started = Date.now();
  while (quietUnder && loadPerCore() > quietUnder && Date.now() - started < QUIET_WAIT_CAP_MS) await new Promise((r) => setTimeout(r, 10_000));
}

async function drag(page) {
  const cx = VIEWPORT.width / 2;
  const cy = VIEWPORT.height / 2;
  await page.mouse.move(cx - DRAG.x, cy);
  await page.mouse.down();
  // By the clock, not by step count: a move waits for the page to take it, so on a slow page a fixed number of steps
  // stretched a 4 s drag to 22 s and each variant covered the ground at a different speed.
  const started = Date.now();
  for (let t = 0; t < 1; t = (Date.now() - started) / DRAG_MS) {
    await page.mouse.move(cx - DRAG.x + 2 * DRAG.x * Math.sin(t * Math.PI), cy + DRAG.y * Math.sin(t * 2 * Math.PI));
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

const now = (page) => page.evaluate(() => performance.now());

async function during(page, action) {
  const from = await now(page);
  await action();
  const to = await now(page);
  return windowStats(await page.evaluate(() => window.__rec), from, to);
}

async function load(context, scene, zoom, variant, shot) {
  await waitForQuietMachine();
  if (stopIfActive && idleSeconds() < stopIfActive) throw new Stopped('someone is using the machine');
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let inflight = 0;
  let lastNet = Date.now();
  page.on('request', () => inflight++);
  for (const done of ['requestfinished', 'requestfailed'])
    page.on(done, () => {
      inflight = Math.max(0, inflight - 1);
      lastNet = Date.now();
    });
  const { year, lat, lon } = SCENES[scene];
  const q = `year=${year}&lat=${lat}&lon=${lon}&zoom=${zoom}&hover=0${VARIANTS[variant] ? `&${VARIANTS[variant]}` : ''}`;
  const startLoad = loadPerCore();
  const started = Date.now();
  await page.goto(`${opts.base.replace(/\/$/, '')}/?${q}`, { waitUntil: 'commit', timeout: 120_000 });
  await connectDeck(page);
  const drawn = await page
    // The groups: `people` close in, `units-continuous@…` further out (zoom 10).
    .waitForFunction(() => window.__deck.props.layers.flat(Infinity).some((l) => /^(people$|units-continuous)/.test(l?.id) && l.props.data?.length > 0), undefined, { timeout: CALM_CAP_MS, polling: 250 })
    .then(() => true, () => false);
  // Calm: nothing arriving and no long task. The background warm-up of other years may keep the network busy past the cap.
  let calm = false;
  while (Date.now() - started < CALM_CAP_MS) {
    const sinceLong = await page.evaluate(() => {
      const last = window.__rec.long.at(-1);
      return performance.now() - (last ? last.start + last.duration : 0);
    });
    if (inflight === 0 && Date.now() - lastNet >= CALM_MS && sinceLong >= CALM_MS) {
      calm = true;
      break;
    }
    await page.waitForTimeout(500);
  }
  const settleS = +((Date.now() - started) / 1000).toFixed(1);
  const layers = await page.evaluate(() => window.__deck.props.layers.flat(Infinity).filter((l) => l && l.props.visible !== false).map((l) => l.id));
  const still = await during(page, () => page.waitForTimeout(STILL_MS));
  const pan = await during(page, () => drag(page));
  await page.waitForTimeout(1500);
  const again = await during(page, () => drag(page));
  if (shot) await page.screenshot({ path: shot });
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown', dpr: devicePixelRatio, visible: document.visibilityState };
  });
  await page.close();
  return { scene, zoom, variant, load: startLoad, endLoad: loadPerCore(), drawn, calm, settleS, still, pan, again, layers: layers.length, errors, gpu };
}

const results = { date: new Date().toISOString(), base: opts.base, headless, viewport: VIEWPORT, deviceScaleFactor: 2, runs: [] };
const save = () => opts.json && fs.writeFileSync(opts.json, JSON.stringify(results, null, 2));
try {
  for (const zoom of zooms)
    for (const scene of scenes) {
      // One context per view: the HTTP cache is shared, so the variants after the first settle quickly.
      const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, serviceWorkers: 'block' });
      await context.addInitScript(installRecorder);
      await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 4 }));
      const order = variants.includes('default') && variants.length > 1 ? [...variants, 'default'] : variants;
      let warmed = false;
      for (const variant of order) {
        if (!warmed) {
          // fills the cache; not recorded
          await load(context, scene, zoom, variant).catch((e) => {
            if (e instanceof Stopped) throw e;
          });
          warmed = true;
        }
        const shot = opts.shots && variant === 'default' ? path.join(opts.shots, `${scene}-z${zoom}.png`) : null;
        const run = await load(context, scene, zoom, variant, shot).catch((e) => {
          if (e instanceof Stopped) throw e;
          return { scene, zoom, variant, failed: String(e.message).split('\n')[0] };
        });
        results.runs.push(run);
        save();
        console.log(
          run.failed
            ? `${scene} z${zoom} ${variant}: FAILED ${run.failed}`
            : `${scene} z${zoom} ${variant.padEnd(16)} still ${run.still.fps}  pan ${run.pan.fps}  again ${run.again.fps} fps  (p95 ${run.again.p95FrameMs} ms, load ${run.load}, settled ${run.settleS}s${run.calm ? '' : ' CAP'}${run.drawn ? '' : ' NO PEOPLE'})`,
        );
      }
      await context.close();
    }
} catch (e) {
  if (!(e instanceof Stopped)) throw e;
  results.stopped = e.message;
  console.log(`stopped: ${e.message}`);
  process.exitCode = 3;
} finally {
  await browser.close();
  // One line per view and variant: medians over its runs (the default has two).
  const keys = [...new Set(results.runs.filter((r) => !r.failed).map((r) => `${r.scene}|${r.zoom}|${r.variant}`))];
  results.summary = keys.map((key) => {
    const rows = results.runs.filter((r) => !r.failed && `${r.scene}|${r.zoom}|${r.variant}` === key);
    const [scene, zoom, variant] = key.split('|');
    const of = (f) => median(rows.map(f));
    return { scene, zoom: Number(zoom), variant, runs: rows.length, still: of((r) => r.still.fps), pan: of((r) => r.pan.fps), again: of((r) => r.again.fps), load: of((r) => r.load) };
  });
  save();
}
