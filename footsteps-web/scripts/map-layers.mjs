#!/usr/bin/env node
// What the map hands deck.gl, compared between two builds: for changes that must not alter the picture (docs/guides/common-mistakes.md).
//
//   node scripts/map-layers.mjs --build out --save DIR          open every state of a build; write DIR/layers.json and a screenshot each
//   node scripts/map-layers.mjs --compare DIR_A DIR_B           exit 1 if a layer, an input or a pixel differs
//     [--states a,b]   only these   [--data DIR]   as in visual.mjs
//     [--made-up]      with no data/ and no graphics card: a made-up world (scripts/made-up-world.mjs), drawn small on the CPU
//
// A state = { id, year, lat?, lon?, zoom?, query? }. Per state: every layer deck.gl holds (sublayers too), in draw order, with its id, type
// and props. Data, buffers and pictures are kept as a hash or a size. Left out: functions, and `updateTriggers`, which count tiles as they land.
// A repeated id fails the save: deck.gl then drops or swaps one of the two.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPU_BROWSER, drawOnDemand, madeUpWorld } from './made-up-world.mjs';
import { connectDeck } from './page-deck.mjs';
import { serveStatic } from './static-server.mjs';
import { DATA_NOT_BUILT, SCENES, VIEWPORT, cacheElevationTiles, dataRoots, findDataRoot, sceneUrl } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const QUIET_MS = 1500; // no request for this long
const STABLE_MS = 700;
const STABLE_SHOTS = 3; // identical screenshots in a row
const SETTLE_TIMEOUT_MS = 90_000;
/** Views open at once. Each still waits until it holds still, so this changes how long a run takes, not what it finds. */
const AT_ONCE = process.argv.includes('--made-up') ? 2 : 5; // a page on the CPU keeps several cores busy

const madeUp = process.argv.includes('--made-up');
/** A quarter of the pixels, which a CPU can draw in time; the layers and what they are given are the same. */
const CPU_VIEWPORT = { width: 640, height: 400 };

const ROME = { lat: 41.9, lon: 12.5 };
/** Beside the still scenes of `pnpm visual`: between data years, the ice handing over, the look changes by zoom, and flags. */
const STATES = [
  ...SCENES.filter((s) => !s.interact && !s.device),
  { id: 'globe-between-years', year: 1850, lat: 20, lon: 0, zoom: 1.5 },
  { id: 'rome-between-years-z7', year: -1500, ...ROME, zoom: 7 },
  { id: 'rome-fires-to-groups-z6', year: -1000, ...ROME, zoom: 6 },
  { id: 'rome-1000bce-z10', year: -1000, ...ROME, zoom: 10 },
  { id: 'rome-between-years-z13', year: 150, ...ROME, zoom: 13 },
  { id: 'nile-3000bce-z15', year: -3000, lat: 25.7, lon: 32.6, zoom: 15 },
  { id: 'nile-3000bce-z13-flat', year: -3000, lat: 25.7, lon: 32.6, zoom: 13, query: { close3d: '0' } },
  { id: 'nile-3000bce-z13-bare', year: -3000, lat: 25.7, lon: 32.6, zoom: 13, query: { sky: '0', trees: '0', fields: '0', weather: '0', ground: '0' } },
  { id: 'nile-3000bce-z14-herds', year: -3000, lat: 25.7, lon: 32.6, zoom: 14, query: { herds: '1' } },
  { id: 'scandinavia-ice-z4', year: -19000, lat: 62, lon: 15, zoom: 4 },
  { id: 'scandinavia-ice-handover-z4', year: -19300, lat: 62, lon: 15, zoom: 4 },
  { id: 'chad-6000bce-lake-z8', year: -6000, lat: 13.5, lon: 15, zoom: 8 },
  { id: 'coast-and-no-ice-z4', year: -19000, lat: 62, lon: 15, zoom: 4, query: { coast: '1', ice: '0' } },
].map((s) => ({ ...s, query: { ...s.query, ...DATA_NOT_BUILT, hints: '0' } }));

/** Runs in the page: deck.gl's layers as plain values. */
function describeLayers() {
  const hash = (bytes) => {
    let h = 0x811c9dc5; // FNV-1a
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
    return (h >>> 0).toString(16);
  };
  const text = (s) => hash(new TextEncoder().encode(s));
  const LONG = 400;
  const MAX_DEPTH = 7;
  const plain = (v, depth = 0) => {
    if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'string') return v ?? null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
    if (typeof v === 'function') return undefined;
    if (ArrayBuffer.isView(v)) return `${v.constructor.name}(${v.length}) ${hash(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))}`;
    if (v instanceof Date) return v.toISOString();
    if (v instanceof ImageBitmap) return `image ${v.width}x${v.height}`;
    if (v instanceof Promise) return 'promise';
    if (depth > MAX_DEPTH) return '...';
    if (v instanceof Map || v instanceof Set) return plain([...v], depth + 1);
    if (Array.isArray(v)) return v.map((x) => plain(x, depth + 1) ?? null);
    if (v.device || v.handle) return `gpu ${v.width ?? ''}x${v.height ?? ''}`;
    const out = {};
    for (const k of Object.keys(v).sort()) {
      const value = plain(v[k], depth + 1);
      if (value !== undefined) out[k] = value;
    }
    return out;
  };
  const LEFT_OUT = new Set(['updateTriggers', '_subLayerProps', 'tile', 'extensions']);
  return window.__deck.layerManager.getLayers().map((layer) => {
    const props = {};
    for (const key of Object.keys(layer.props).sort()) {
      if (LEFT_OUT.has(key)) continue;
      const value = plain(layer.props[key]);
      if (value === undefined) continue;
      const json = JSON.stringify(value);
      props[key] = json.length > LONG ? `${json.length} chars ${text(json)}` : value;
    }
    return { id: layer.id, type: layer.constructor.layerName, extensions: (layer.props.extensions ?? []).map((e) => e.constructor.extensionName), props };
  });
}

/** On a busy machine a page can go a second without a frame, and then it only looks settled. */
const FRAMES_BETWEEN = 20;
/** Runs in the page. */
async function framesPass(count) {
  for (let i = 0; i < count; i++) await new Promise((done) => requestAnimationFrame(done));
}

const shot = (page) => page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });

async function capture(browser, base, state) {
  const context = await browser.newContext({ viewport: madeUp ? CPU_VIEWPORT : VIEWPORT, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  if (madeUp) {
    await madeUpWorld(context);
    await context.addInitScript(drawOnDemand);
  } else await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), (url) => console.warn('elevation tile failed', url));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let inflight = 0;
  let lastEnd = Date.now();
  const done = () => {
    inflight = Math.max(0, inflight - 1);
    lastEnd = Date.now();
  };
  page.on('request', () => inflight++);
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  await page.goto(sceneUrl(base, state), { waitUntil: 'commit' });
  await connectDeck(page);
  const started = Date.now();
  let previous = null;
  for (let held = 0; held < STABLE_SHOTS - 1; ) {
    if (Date.now() - started > SETTLE_TIMEOUT_MS) throw new Error(`${state.id}: did not settle`);
    await page.waitForTimeout(STABLE_MS);
    const ready = inflight === 0 && Date.now() - lastEnd >= QUIET_MS && (await page.$('main[data-loading="false"]')) && (!state.drawn || (await page.$(state.drawn)));
    // On the CPU only the settled view is drawn, so what must hold still is what deck.gl is given.
    if (ready && madeUp) await page.evaluate(framesPass, FRAMES_BETWEEN);
    const now = !ready ? null : madeUp ? Buffer.from(JSON.stringify(await page.evaluate(describeLayers))) : await shot(page);
    const empty = madeUp && now?.equals(Buffer.from('[]')); // the page is up before its first layer
    held = now && !empty && previous?.equals(now) ? held + 1 : 0;
    previous = now;
  }
  if (madeUp) {
    // One frame, then none: a second or more each here, they would keep the screenshot waiting.
    await page.evaluate(async () => {
      const { animationLoop } = window.__deck;
      animationLoop.stop();
      window.__draw = true;
      window.__deck.redraw('screenshot');
      await new Promise((done) => requestAnimationFrame(done));
    });
    previous = await shot(page);
  }
  const layers = await page.evaluate(describeLayers);
  await context.close();
  return { layers, png: previous, errors };
}

async function save(build, dir, states, data) {
  const dataRoot = madeUp ? null : findDataRoot(WEB, data ?? process.env.FOOTSTEPS_DATA);
  if (!madeUp && !dataRoot) throw new Error('No real data: need a folder holding data/tiles/grid (--data DIR), or --made-up');
  fs.mkdirSync(dir, { recursive: true });
  const { server, base } = await serveStatic([path.resolve(build), ...(dataRoot ? dataRoots(dataRoot) : [])]);
  const browser = await chromium.launch(madeUp ? CPU_BROWSER : { args: GPU_ARGS });
  const all = {};
  let bad = 0;
  try {
    const queue = [...states];
    const work = async () => {
      for (let state = queue.shift(); state; state = queue.shift()) {
        const { layers, png, errors } = await capture(browser, base, state);
        const ids = layers.map((l) => l.id);
        const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
        const broken = errors.filter((e) => !e.includes('HTTP 404')); // a year not built on this machine is no fault of the build
        if (repeated.length || broken.length || !layers.length) bad++;
        all[state.id] = layers;
        fs.writeFileSync(path.join(dir, `${state.id}.png`), png);
        console.log(`${state.id.padEnd(30)} ${String(layers.length).padStart(4)} layers${repeated.length ? `  REPEATED IDS ${repeated}` : ''}${broken.length ? `  ERRORS ${broken}` : ''}`);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  } finally {
    await browser.close();
    server.close();
  }
  fs.writeFileSync(path.join(dir, 'layers.json'), JSON.stringify(all, null, 1));
  return bad;
}

/** What differs between two saves, one line each. */
function differences(a, b) {
  const [was, now] = [a, b].map((dir) => JSON.parse(fs.readFileSync(path.join(dir, 'layers.json'), 'utf8')));
  const out = [];
  for (const state of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (!was[state] || !now[state]) {
      out.push(`${state}: only in one`);
      continue;
    }
    const order = (layers) => layers.map((l) => l.id).join('\n');
    if (order(was[state]) !== order(now[state])) out.push(`${state}: the layers or their order differ`);
    const byId = new Map(now[state].map((l) => [l.id, l]));
    for (const layer of was[state]) {
      const other = byId.get(layer.id);
      if (!other) out.push(`${state}: ${layer.id} is gone`);
      else {
        if (layer.type !== other.type || `${layer.extensions}` !== `${other.extensions}`) out.push(`${state}: ${layer.id}: type or extensions`);
        for (const key of new Set([...Object.keys(layer.props), ...Object.keys(other.props)])) {
          const [x, y] = [layer.props[key], other.props[key]].map((v) => JSON.stringify(v));
          if (x !== y) out.push(`${state}: ${layer.id}.${key}: ${x} -> ${y}`);
        }
      }
    }
    const [p, q] = [a, b].map((dir) => fs.readFileSync(path.join(dir, `${state}.png`)));
    if (!p.equals(q)) out.push(`${state}: the pictures differ`);
  }
  return { out, states: Object.keys(was).length, layers: Object.values(was).flat().length };
}

const argv = process.argv.slice(2);
const arg = (name) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
if (argv.includes('--compare')) {
  const at = argv.indexOf('--compare');
  const { out, states, layers } = differences(argv[at + 1], argv[at + 2]);
  console.log(out.length ? out.map((line) => line.slice(0, 400)).join('\n') : `same: ${states} states, ${layers} layers, every input and every pixel`);
  process.exit(out.length ? 1 : 0);
}
const wanted = arg('states')?.split(',');
process.exit((await save(arg('build') ?? path.join(WEB, 'out'), arg('save') ?? 'map-layers', STATES.filter((s) => !wanted || wanted.includes(s.id)), arg('data'))) ? 1 : 0);
