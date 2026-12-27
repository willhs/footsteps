#!/usr/bin/env node
// Going in to the 3D close-up and back out (lib/closeUpSteps.ts) in a real browser: nothing may keep running or keep graphics memory.
//
//   settled      ten times in and out, each time until the 3D ground covers the view and is gone again: the same graphics memory after
//                the last as after the first
//   interrupted  ten times in and out again before the year's ground is in: no animation-frame loop is left running
//   fast         ten times back and forth without waiting: the last way in still ends covered, the last way out still ends flat
//   failed       every elevation tile fails: the flat map stays whole; once they load again, going out and in shows the ground
//
//   pnpm build && node scripts/verify-close-up-visits.mjs [--site DIR] [--only settled,fast] [--out report.json] [--shots DIR]
//
// The data is made up (a plain Earth, one biome, rolling hills), so this needs no data/ and no network, and two builds get the same bytes.
// Runs on the CPU's WebGL, so it works in a job: one to two minutes.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { connectDeck } from './page-deck.mjs';
import { serveStatic } from './static-server.mjs';
import { EXTERNAL_DEM } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** WebGL on the CPU. Chrome's watchdog can take a slow frame there for a hung GPU, so it is off. */
const GPU_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'];
const VISITS = 10;
/** The visits after which memory is read (each reading is a few garbage collections). */
const READ_AFTER = [1, 5, VISITS];
/** Sixteen times fewer pixels than CSS says, so the CPU can draw them: the ground tiles and layers are the same. */
const VIEWPORT = { width: 640, height: 400 };
const PIXEL_RATIO = 0.25;
const TIMEOUT_MS = 30_000;
/** How long the page is watched for leftover work. */
const WATCH_MS = 1000;
const QUIET_MS = 300;
/** Out of the close-up, and in it (it opens at 7.5: lib/closeUp.ts CLOSE_UP_FROM_ZOOM). */
const FAR = 7;
const NEAR = 8.1;
/** Loops the page may add over what it ran before the first visit: rounding, never a whole one. */
const EXTRA_LOOPS = 0.5;
/** Script memory moves a little from one collection to the next; graphics memory may not grow at all. */
const SCRIPT_MEMORY = { heapMB: 0.1, arraysMB: 0.1 };

const argv = process.argv.slice(2);
const value = (name) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const site = path.resolve(value('site') ?? path.join(WEB, 'out'));
const only = value('only')?.split(',');
const shots = value('shots');
if (!fs.existsSync(path.join(site, 'index.html'))) throw new Error(`No build at ${site}: run pnpm build`);

// --- The made-up world ---------------------------------------------------------------------------------------------------------------
const flat = (width, height, background) => sharp({ create: { width, height, channels: 3, background } });
const EARTH = await flat(512, 256, { r: 110, g: 120, b: 80 }).webp({ lossless: true }).toBuffer();
/** public/habitat_meta.json: red is the biome (4, temperate forest), green the temperature, blue the rain. */
const HABITAT = await flat(720, 360, { r: 4, g: 120, b: 180 }).webp({ lossless: true }).toBuffer();
const PEOPLE = fs.readFileSync(path.join(WEB, 'e2e/fixtures/humans_-1000.webp'));

/** A Terrarium tile of rolling hills, 200 to 1000 m, that meet across tile edges. */
async function hills(url) {
  const [z, x, y] = url.match(/(\d+)\/(\d+)\/(\d+)\.png/).slice(1).map(Number);
  const px = Buffer.alloc(256 * 256 * 3);
  const turns = (2 * Math.PI * 256) / 2 ** z; // whole waves round the world at every zoom
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      const h = 600 + 200 * Math.sin((x + i / 256) * turns) + 200 * Math.cos((y + j / 256) * turns) + 32768;
      px.set([h >> 8, h & 255, (h % 1) * 256], (j * 256 + i) * 3);
    }
  return sharp(px, { raw: { width: 256, height: 256, channels: 3 } }).png().toBuffer();
}
const tiles = new Map();
const tile = (url) => tiles.get(url) ?? tiles.set(url, hills(url)).get(url);

// --- In the page ---------------------------------------------------------------------------------------------------------------------
/** Keeps a weak hold on every WebGL object made and not deleted, and counts the animation-frame callbacks asked for. After a full garbage
 * collection what is left is what the page still holds: luma.gl 9.1 deletes neither a model's vertex array nor a texture's sampler, and
 * the browser frees those once nothing points at them. */
function installCounters() {
  const gl = (window.__gl = { made: {}, size: new WeakMap(), frames: 0, callbacks: 0, draw: false });
  const proto = WebGL2RenderingContext.prototype;
  const wrap = (name, after) => {
    const real = proto[name];
    proto[name] = function (...args) {
      const out = real.apply(this, args);
      after(this, args, out);
      return out;
    };
  };
  for (const kind of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program', 'Shader', 'Sampler', 'TransformFeedback']) {
    const made = (gl.made[kind] = new Map());
    const ids = new WeakMap();
    let next = 0;
    wrap(`create${kind}`, (_, __, it) => {
      ids.set(it, next);
      made.set(next++, new WeakRef(it));
    });
    wrap(`delete${kind}`, (_, [it]) => it && made.delete(ids.get(it)));
  }
  const hold = (it, bytes) => it && gl.size.set(it, bytes);
  const bufferOf = new Map([[0x8892, 0x8894], [0x8893, 0x8895], [0x8a11, 0x8a28], [0x8f36, 0x8f36], [0x8f37, 0x8f37], [0x8c8e, 0x8c8f]]);
  wrap('bufferData', (ctx, [target, data]) => hold(ctx.getParameter(bufferOf.get(target)), typeof data === 'number' ? data : (data?.byteLength ?? 0)));
  wrap('texStorage2D', (ctx, [target, levels, , w, h]) => target === 0x0de1 && hold(ctx.getParameter(0x8069), w * h * 4 * (levels > 1 ? 4 / 3 : 1)));

  // Nothing is drawn but for a screenshot: the CPU takes half a second a frame over the ground's vertices, and everything counted here is
  // made, kept and deleted the same.
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    const real = proto[name];
    proto[name] = function (...args) {
      if (gl.draw) real.apply(this, args);
    };
  }

  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    gl.callbacks++;
    return raf(cb);
  };
  const tick = () => {
    gl.frames++;
    raf(tick);
  };
  raf(tick);
}

const { server, base } = await serveStatic([site]);
// Shared memory in /dev/shm, not (Playwright's default) in files under /tmp: where a disk quota is nearly used up, those end the browser.
const browser = await chromium.launch({ args: GPU_ARGS, ignoreDefaultArgs: ['--disable-dev-shm-usage'] });

/** A page at FAR, flat, with its first people in. `net` steers the made-up servers. */
async function open(net = {}) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: PIXEL_RATIO, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const image = (body, contentType = 'image/webp') => ({ body, contentType, headers: { 'access-control-allow-origin': '*' } });
  await page.addInitScript(installCounters);
  await page.route('**/terrain/earth_*', (r) => r.fulfill(image(EARTH)));
  await page.route('**/grid/humans_*', (r) => r.fulfill(image(PEOPLE)));
  await page.route('**/habitat/bp_*', async (r) => {
    if (net.holdHabitat) await net.holdHabitat;
    await r.fulfill(image(HABITAT));
  });
  await page.route(EXTERNAL_DEM, async (r) => (net.demFails ? r.abort() : r.fulfill(image(await tile(r.request().url()), 'image/png'))));
  await page.goto(`${base}/?year=-1000&lat=0.5&lon=0.5&zoom=${FAR}&still=1&terrain_tiles=0&spread=0&hints=0`);
  await connectDeck(page);

  /** Moves the view through these zooms, one a frame, as the map's own controller would (wheel notches are merged when the page is busy, and
   * the view then ends somewhere else). */
  const zoomTo = (...zooms) =>
    page.evaluate(async (list) => {
      for (const zoom of list) {
        const d = window.__deck;
        const { longitude, latitude } = d.getViewports()[0];
        d.props.onViewStateChange({ viewId: 'map', viewState: { longitude, latitude, zoom, pitch: 0, bearing: 0 }, interactionState: { isZooming: true } });
        await new Promise((done) => requestAnimationFrame(done));
      }
    }, zooms);
  const read = async () => {
    for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
    const graphics = await page.evaluate(() => {
      const out = { graphicsMB: 0 };
      for (const [kind, made] of Object.entries(window.__gl.made)) {
        const left = [...made.values()].map((ref) => ref.deref()).filter(Boolean);
        out[kind] = left.length;
        for (const it of left) out.graphicsMB += (window.__gl.size.get(it) ?? 0) / 1e6;
      }
      return { ...out, graphicsMB: +out.graphicsMB.toFixed(2) };
    });
    const heap = await cdp.send('Runtime.getHeapUsage');
    return { ...graphics, heapMB: Math.round(heap.usedSize / 1e6), arraysMB: Math.round((heap.backingStorageSize ?? 0) / 1e6) };
  };
  /** What deck.gl holds: `scene` the close-up, `ground` its drawn tiles, `flat` the relief only the whole flat map has. */
  const holds = (want, timeout = TIMEOUT_MS) =>
    page.waitForFunction(
      (w) => {
        const ids = window.__deck.layerManager.getLayers().map((l) => l.id);
        const has = { scene: ids.includes('close3d'), ground: ids.some((id) => /^close3d-dem-.*-ground$/.test(id)), flat: ids.includes('terrain-relief') };
        return Object.entries(w).every(([k, v]) => has[k] === v);
      },
      want,
      { timeout },
    );
  const flatMap = { scene: false, ground: false, flat: true };
  await holds(flatMap);
  await page.waitForTimeout(WATCH_MS);
  return {
    page,
    errors,
    holds,
    reaches: (want, timeout) => holds(want, timeout).then(() => true, () => false),
    flatMap,
    covered: { scene: true, ground: true, flat: false },
    /** Every elevation tile in view has been answered, with heights or with a failure. */
    tilesIn: () => page.waitForFunction(() => window.__deck.layerManager.getLayers().find((l) => l.id === 'close3d-dem')?.state?.isLoaded, undefined, { timeout: TIMEOUT_MS }),
    into: () => zoomTo(NEAR),
    out: () => zoomTo(FAR),
    zoomTo,
    /** What is held after a garbage collection, once two readings agree (the flat map's own tiles and fades land after the change):
     * graphics memory (MB) and objects by kind, and the script's own memory. */
    held: async () => {
      let before = '';
      for (;;) {
        const { heapMB, arraysMB, ...graphics } = await read();
        const now = JSON.stringify(graphics);
        if (now === before) return { ...graphics, heapMB, arraysMB };
        before = now;
        await page.waitForTimeout(QUIET_MS);
      }
    },
    /** Animation-frame callbacks asked for per frame: each loop left running adds one. */
    loops: () =>
      page.evaluate(async (ms) => {
        const { frames, callbacks } = window.__gl;
        await new Promise((done) => setTimeout(done, ms));
        return +((window.__gl.callbacks - callbacks) / Math.max(1, window.__gl.frames - frames)).toFixed(2);
      }, WATCH_MS),
    shot: async (name) => {
      if (!shots) return;
      await page.evaluate(() => (window.__gl.draw = true));
      await page.waitForTimeout(WATCH_MS);
      await page.screenshot({ path: path.join(shots, `${name}.png`) });
      await page.evaluate(() => (window.__gl.draw = false));
    },
    close: () => context.close(),
  };
}

// --- The four checks -----------------------------------------------------------------------------------------------------------------
const CHECKS = {
  async settled() {
    const p = await open();
    const loops = await p.loops();
    const held = [];
    for (let i = 0; i < VISITS; i++) {
      await p.into();
      await p.holds(p.covered);
      if (i === 0) await p.shot('covered');
      await p.out();
      await p.holds(p.flatMap);
      if (READ_AFTER.includes(i + 1)) held.push(await p.held());
    }
    const loopsAfter = await p.loops();
    await p.shot('after-ten-visits');
    await p.close();
    const [first, last] = [held[0], held.at(-1)];
    const grew = Object.keys(first).filter((k) => last[k] > first[k] * (k in SCRIPT_MEMORY ? 1 + SCRIPT_MEMORY[k] : 1));
    return { loops, loopsAfter, first, last, graphicsMB: held.map((m) => m.graphicsMB), grew, errors: p.errors, ok: !grew.length && loopsAfter <= loops + EXTRA_LOOPS };
  },
  async interrupted() {
    let release;
    const p = await open({ holdHabitat: new Promise((done) => (release = done)) });
    const loops = await p.loops();
    for (let i = 0; i < VISITS; i++) {
      await p.into();
      await p.tilesIn(); // the tiles are in, the year's ground is not: half way
      await p.out();
      await p.holds(p.flatMap);
    }
    const loopsAfter = await p.loops();
    release();
    await p.close();
    return { loops, loopsAfter, errors: p.errors, ok: loopsAfter <= loops + EXTRA_LOOPS };
  },
  async fast() {
    const p = await open();
    const loops = await p.loops();
    const backAndForth = Array(VISITS).fill([NEAR, FAR]).flat();
    await p.zoomTo(...backAndForth, NEAR);
    const covered = await p.reaches(p.covered);
    await p.zoomTo(...backAndForth);
    const flatAgain = await p.reaches(p.flatMap);
    const loopsAfter = await p.loops();
    await p.close();
    return { loops, loopsAfter, covered, flatAgain, errors: p.errors, ok: covered && flatAgain && loopsAfter <= loops + EXTRA_LOOPS };
  },
  async failed() {
    const net = { demFails: true };
    const p = await open(net);
    await p.into();
    await p.tilesIn();
    await p.page.waitForTimeout(WATCH_MS); // time for a wrong "covered" to take the flat map's relief away
    const flatStays = await p.reaches({ scene: true, ground: false, flat: true }, WATCH_MS);
    await p.shot('failed-tiles');
    net.demFails = false;
    await p.out();
    await p.holds(p.flatMap);
    await p.into();
    const recovers = await p.reaches(p.covered);
    await p.close();
    return { flatStays, recovers, errors: p.errors, ok: flatStays && recovers };
  },
};

if (shots) fs.mkdirSync(shots, { recursive: true });
const wanted = Object.entries(CHECKS).filter(([name]) => !only || only.includes(name));
let result;
try {
  // At once: each has its own page, and none measures time.
  const done = await Promise.all(wanted.map(async ([name, run]) => [name, await run().catch((e) => ({ ok: false, error: String(e) }))]));
  result = { site, visits: VISITS, ...Object.fromEntries(done) };
} finally {
  await browser.close();
  server.close();
}
console.log(JSON.stringify(result, null, 1));
if (value('out')) fs.writeFileSync(value('out'), `${JSON.stringify(result, null, 2)}\n`);
process.exit(wanted.every(([name]) => result[name].ok) ? 0 : 1);
