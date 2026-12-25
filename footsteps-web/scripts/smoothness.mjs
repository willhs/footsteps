#!/usr/bin/env node
// Smoothness tests: zoom in and drag the time bar as a person does, and measure what jars (docs/ops/smoothness.md).
//
//   pnpm smooth                        every journey, both parts, against out/ (run `pnpm build` first, or pass --build)
//   pnpm smooth --base URL             a running site instead: prod, or a PR's preview
//   pnpm smooth --journeys zoom-aegean,time-north-sea
//   pnpm smooth --parts steps          only the still pictures: needs no real GPU, so it also runs in a cloud container
//   pnpm smooth --out DIR              where report.md, results.json and the picture strips go (default smooth-out/, not in git)
//   pnpm smooth --software             no GPU: draw with SwiftShader (slow; `steps` only means something there)
//   pnpm smooth --keep                 also keep every recording (recordings/*.json.gz, some 100 MB), to try other limits on
//   pnpm smooth --headed               show the browser (it takes focus)
//
// Two parts, because two different things feel rough:
//   steps  the map is stopped every quarter zoom (or 1/24 of the drag) and allowed to finish; neighbours must not differ much in
//          colour. This finds looks that do not agree, whatever the machine's speed.
//   live   the wheel turns, or the bar is dragged, without waiting; every frame drawn is kept. This finds sudden changes, patches
//          that go dark and come back, and hitches.
// Exit code 1 when a journey fails. No baselines: the limits are the same for every place (LIMITS in smoothness-lib.mjs).
import { chromium } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BROWSER_CHANNEL, GPU_ARGS, blankFps, loadPerCore } from './measure-lib.mjs';
import { COPY, JOURNEYS, LIMITS, TIME_STEPS, barPos, journeyUrl, judgeMotion, judgeSteps, renderReport, zoomStops } from './smoothness-lib.mjs';
import { TIME_SLIDER, drawnNow, installFrameRecorder, recordMotion, setZoom, stills, whereNow } from './smoothness-page.mjs';
import { serveStatic } from './static-server.mjs';
import { VIEWPORT, cacheElevationTiles, dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = 'https://footsteps.willhs.me';
const PARTS = ['steps', 'live'];
/** Data served from this machine arrives this much late, as over a slow connection: what shows while tiles load must show here too. */
const DATA_DELAY_MS = 250;

/** Still = nothing arriving for this long, not loading, and this many looks in a row the same. */
const QUIET_MS = 400;
const LOOK_MS = 200;
const SAME_LOOKS = 3;
const SETTLE_CAP_MS = 45_000;
/** A steady two-finger scroll: this much this often is about one and a half zoom levels a second (views/MapCamera.tsx CONTROLLER). */
const WHEEL = { delta: -6, everyMs: 50 };
const ZOOM_CAP_MS = 40_000;
/** How long the drag across a journey's years takes. */
const DRAG_MS = 6000;
const POINTER_EVERY_MS = 16;
/** Recorded after the last input, for what arrives late. */
const AFTER_MS = 3000;

const argv = process.argv.slice(2);
const on = new Set();
const values = {};
for (let i = 0; i < argv.length; i++) {
  const key = argv[i].replace(/^--/, '');
  if (['build', 'software', 'headed', 'keep'].includes(key)) on.add(key);
  else if (['base', 'journeys', 'parts', 'out', 'data'].includes(key)) values[key] = argv[++i];
  else throw new Error(`Unknown argument ${argv[i]}`);
}
const pick = (all, asked) => {
  const unknown = (asked ?? []).filter((id) => !all.includes(id));
  if (unknown.length) throw new Error(`Unknown ${unknown.join(', ')}. Known: ${all.join(', ')}`);
  return all.filter((id) => !asked || asked.includes(id));
};
const wanted = pick(JOURNEYS.map((j) => j.id), values.journeys?.split(','));
const parts = pick(PARTS, values.parts?.split(','));
const outDir = path.resolve(values.out ?? path.join(WEB, 'smooth-out'));
fs.mkdirSync(outDir, { recursive: true });

if (on.has('build') && spawnSync('pnpm', ['build'], { cwd: WEB, stdio: 'inherit' }).status !== 0) throw new Error('pnpm build failed');

let server = null;
let base = values.base;
if (!base) {
  const out = path.join(WEB, 'out');
  if (!fs.existsSync(path.join(out, 'index.html'))) throw new Error('No out/ to serve: pass --build, or --base URL.');
  const data = findDataRoot(WEB, values.data ?? process.env.FOOTSTEPS_DATA);
  // What this machine has not built (the photo tiles, or all of it in a cloud container) comes from the live site, once.
  const upstream = { base: PROD, cache: path.join(WEB, 'smooth-cache') };
  ({ server, base } = await serveStatic([out, ...(data ? dataRoots(data) : [])], { upstream, dataDelayMs: DATA_DELAY_MS }));
}

const browser = await chromium.launch({
  headless: !on.has('headed'),
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: BROWSER_CHANNEL }),
  args: on.has('software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : GPU_ARGS,
});

/** A journey's page, loaded and still at its start. */
async function open(journey, query) {
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });
  const page = await context.newPage();
  const net = { inflight: 0, lastEnd: Date.now(), errors: [], failed: [] };
  const done = () => {
    net.inflight = Math.max(0, net.inflight - 1);
    net.lastEnd = Date.now();
  };
  page.on('pageerror', (e) => net.errors.push(e.message));
  page.on('request', () => net.inflight++);
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  if (server) await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), (url) => net.failed.push(url));
  await page.goto(journeyUrl(base, journey, query), { waitUntil: 'commit' });
  await installFrameRecorder(page);
  await settle(page, net);
  return { page, net, close: () => context.close() };
}

/** Wait until the picture is finished; false when it never held still. */
async function settle(page, net) {
  const started = Date.now();
  let last = null;
  let same = 0;
  while (Date.now() - started < SETTLE_CAP_MS) {
    await page.waitForTimeout(LOOK_MS);
    const now = await drawnNow(page);
    const quiet = net.inflight === 0 && Date.now() - net.lastEnd >= QUIET_MS;
    same = quiet && now && !now.loading && now.sum === last ? same + 1 : 0;
    if (same >= SAME_LOOKS - 1) return true;
    last = now?.sum;
  }
  return false;
}

/** The time bar on screen, and where on it a year is. */
async function timeBar(page) {
  const box = await page.locator(`${TIME_SLIDER} canvas`).boundingBox();
  return { y: box.y + 17, x: (year) => box.x + barPos(year) * box.width };
}

// ---- steps -------------------------------------------------------------------------------------------------------------------

async function runSteps(journey) {
  const { page, net, close } = await open(journey, { still: 1 });
  const pictures = stills(page);
  let unsettled = 0;
  const keep = async () => {
    if (!(await settle(page, net))) unsettled++;
    await pictures.keep();
  };
  if (journey.kind === 'zoom') {
    for (const zoom of zoomStops(journey.zoom)) {
      await setZoom(page, zoom);
      await keep();
    }
  } else {
    const bar = await timeBar(page);
    const [from, to] = journey.years.map(bar.x);
    await page.mouse.move(from, bar.y);
    await page.mouse.down();
    await keep();
    for (let i = 1; i <= TIME_STEPS; i++) {
      await page.mouse.move(from + ((to - from) * i) / TIME_STEPS, bar.y);
      await keep();
    }
    await page.mouse.up();
  }
  const frames = await pictures.take();
  await close();
  keepRecording(`${journey.id}-steps`, { frames });
  const result = judgeSteps(frames);
  const strip = await saveStrip(frames, `${journey.id}-steps`);
  return { ...result, unsettled, errors: net.errors, failed: net.failed.length, strip };
}

// ---- live -------------------------------------------------------------------------------------------------------------------

async function turnWheel(page, journey) {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
  const started = Date.now();
  while ((await whereNow(page)).zoom < journey.zoom[1] && Date.now() - started < ZOOM_CAP_MS) {
    await page.mouse.wheel(0, WHEEL.delta);
    await page.waitForTimeout(WHEEL.everyMs);
  }
}

async function dragBar(page, journey, bar) {
  const [from, to] = journey.years.map(bar.x);
  await page.mouse.move(from, bar.y);
  await page.mouse.down();
  // By the clock, not by step count: on a slow page the drag takes as long, with fewer moves.
  const started = Date.now();
  for (let share = 0; share < 1; ) {
    share = Math.min(1, (Date.now() - started) / DRAG_MS);
    await page.mouse.move(from + (to - from) * share, bar.y);
    await page.waitForTimeout(POINTER_EVERY_MS);
  }
  await page.mouse.up();
}

async function runLive(journey) {
  const { page, net, close } = await open(journey);
  const bar = journey.kind === 'time' ? await timeBar(page) : null;
  const move = () => (bar ? dragBar(page, journey, bar) : turnWheel(page, journey));
  const motion = await recordMotion(page, move, () => page.waitForTimeout(AFTER_MS));
  await close();
  keepRecording(`${journey.id}-live`, motion);
  const result = judgeMotion(motion);
  for (const [n, event] of result.events.entries()) {
    const { from, worst, to } = event;
    const last = motion.frames.length - 1;
    event.strip = await saveStrip([Math.max(0, from - 6), from, worst, to, Math.min(last, to + 6)].map((i) => motion.frames[i]), `${journey.id}-live-${n + 1}-${event.kind}`);
  }
  return { ...result, seconds: +((motion.to - motion.from) / 1000).toFixed(1), frames: motion.frames.length, errors: net.errors, failed: net.failed.length };
}

function keepRecording(name, recording) {
  if (!on.has('keep')) return;
  const dir = path.join(outDir, 'recordings');
  fs.mkdirSync(dir, { recursive: true });
  const frames = recording.frames.map((f) => ({ ...f, rgb: f.rgb.toString('base64') }));
  fs.writeFileSync(path.join(dir, `${name}.json.gz`), gzipSync(JSON.stringify({ ...recording, frames })));
}

/** The kept copies of some frames side by side, to see what a number means. Returns the file's name. */
async function saveStrip(frames, name) {
  const perRow = 8;
  const gap = 2;
  const [w, h] = [COPY.width + gap, COPY.height + gap];
  const cols = Math.min(perRow, frames.length);
  const tiles = frames.map((f, i) => ({ input: f.rgb, raw: { ...COPY, channels: 3 }, left: (i % perRow) * w, top: Math.floor(i / perRow) * h }));
  await sharp({ create: { width: cols * w, height: Math.ceil(frames.length / perRow) * h, channels: 3, background: '#888' } })
    .composite(tiles)
    .png()
    .toFile(path.join(outDir, `${name}.png`));
  return `${name}.png`;
}

// ---- run -------------------------------------------------------------------------------------------------------------------

const meta = { date: new Date().toISOString(), base: values.base ?? 'out/', software: on.has('software'), blankFps: parts.includes('live') ? await blankFps(browser) : null, load: loadPerCore(), limits: LIMITS };
const results = [];
const run = { steps: runSteps, live: runLive };
try {
  for (const journey of JOURNEYS.filter((j) => wanted.includes(j.id)))
    for (const part of parts) {
      const result = await run[part](journey).catch((e) => ({ pass: false, error: String(e.message).split('\n')[0] }));
      results.push({ journey: journey.id, label: journey.label, part, ...result });
      fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ meta, results }, null, 1));
      fs.writeFileSync(path.join(outDir, 'report.md'), renderReport({ meta, results }));
      console.log(renderReport({ meta, results: results.slice(-1) }, { short: true }));
    }
} finally {
  await browser.close();
  server?.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length} of ${results.length} passed. Report: ${path.join(outDir, 'report.md')}`);
process.exitCode = failed.length ? 1 : 0;
