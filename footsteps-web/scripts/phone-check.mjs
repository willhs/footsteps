#!/usr/bin/env node
// Phone check (docs/ops/mobile.md): five scenes in headless Chromium dressed as a phone (touch, 390x844 at 3x, CPU slowed 4x),
// each screenshot and measured. Headless emulation is not a real phone: the GPU is this machine's, and the CPU slowdown does not
// reach the web workers.
//
//   pnpm build && node scripts/phone-check.mjs [--out DIR] [--base URL] [--data DIR] [--scenes a,b] [--cpu 4]
//
// Writes <out>/<scene>.png and <out>/report.json (default phone-out/, not in git).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from './static-server.mjs';
import { connectDeck, pickPerson } from './page-deck.mjs';
import { DEVICES, DRAWN, cacheElevationTiles, dataRoots, findDataRoot, sceneUrl } from './visual-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const PHONE = { ...DEVICES.phone, deviceScaleFactor: 3 }; // a real phone's pixel count, for the frame rate
const CPU_SLOWDOWN = 4;
const FPS_SAMPLE_MS = 4000;
/** Full Chromium's headless mode. Playwright's default, the headless shell, delivered about 24 frames a second on this Mac even to
 * a blank page (2026-11-29), so it measured itself, not the app. */
const BROWSER = 'chromium';
/** A blank page slower than this means the browser or the machine sets the frame rate and the readings say nothing. 60 is a phone's
 * usual refresh; the margin allows for sampling. */
const MIN_BLANK_FPS = 50;
/** Where the groups start to fade in (peopleView.ts ZOOM.unitsIn). */
const GROUPS_ZOOM = 5.6;
const SETTLE_QUIET_MS = 1500;
const SETTLE_TIMEOUT_MS = 120_000;
/** The smallest comfortable touch target, CSS pixels (Apple Human Interface Guidelines). */
const MIN_TARGET_PX = 44;

const SCENES = [
  { id: 'globe', year: 1900, lat: 20, lon: 0, zoom: 1.5 }, // the whole world, not the app's closer opening view
  { id: 'rome-1000bce', year: -1000, lat: 41.9, lon: 12.5, zoom: 9 },
  { id: 'nile-3000bce-closeup', year: -3000, lat: 25.7, lon: 32.6, zoom: 12 },
  { id: 'person-card', year: -1000, lat: 41.9, lon: 12.5, zoom: 12.8, act: 'person' },
  { id: 'time-scrub', year: -1000, lat: 41.9, lon: 12.5, zoom: 5, act: 'scrub' },
];

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []));
const out = path.resolve(args.out ?? path.join(WEB, 'phone-out'));
const cpu = Number(args.cpu ?? CPU_SLOWDOWN);
const wanted = args.scenes?.split(',');
fs.mkdirSync(out, { recursive: true });

let server = null;
let base = args.base;
if (!base) {
  const dataRoot = findDataRoot(WEB, args.data ?? process.env.FOOTSTEPS_DATA);
  if (!dataRoot) throw new Error('No real data: pass --data DIR (a folder holding data/tiles) or set FOOTSTEPS_DATA.');
  ({ server, base } = await serveStatic([path.join(WEB, 'out'), ...dataRoots(dataRoot)]));
}

/** Wait for the year's groups (the settlement model, built in a worker): the counter of what is drawn leaves zero. */
const groupsDrawn = (page) =>
  page
    .waitForFunction((drawn) => new RegExp(drawn).test(document.querySelector('main')?.textContent ?? '') && performance.now(), DRAWN, { timeout: SETTLE_TIMEOUT_MS, polling: 200 })
    .then((at) => at.jsonValue())
    .then(Math.round);

/** Wait until no request is in flight for a while and the app's loading flag is off. */
async function settle(page, net) {
  const started = Date.now();
  while (Date.now() - started < SETTLE_TIMEOUT_MS) {
    const quiet = net.inflight === 0 && Date.now() - net.lastEnd >= SETTLE_QUIET_MS;
    if (quiet && (await page.evaluate(() => document.querySelector('main')?.getAttribute('data-loading') === 'false'))) return true;
    await page.waitForTimeout(200);
  }
  return false;
}

const startFrames = (page) =>
  page.evaluate(() => {
    window.__frames = { n: 0, from: performance.now(), on: true };
    const tick = () => {
      if (!window.__frames.on) return;
      window.__frames.n++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const stopFrames = (page) =>
  page.evaluate(() => {
    window.__frames.on = false;
    return Math.round((window.__frames.n / (performance.now() - window.__frames.from)) * 10000) / 10;
  });
async function fps(page, ms = FPS_SAMPLE_MS) {
  await startFrames(page);
  await page.waitForTimeout(ms);
  return stopFrames(page);
}

/** Frames a second, and the main thread's busy milliseconds for each of those frames (the cost, which a frame cap does not hide). */
async function frameCost(cdp, page) {
  const busy = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const before = await busy();
  const rate = await fps(page);
  const after = await busy();
  const frames = rate * (after.Timestamp - before.Timestamp);
  return { fps: rate, mainMsPerFrame: Math.round(((after.TaskDuration - before.TaskDuration) * 10000) / frames) / 10 };
}

/** The frame rate this browser, on this machine now, gives a page that does nothing: the most any scene can read. */
async function blankFps(browser) {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await page.setContent('<body></body>');
  const rate = await fps(page);
  await context.close();
  return rate;
}

/** Real touch events (Playwright has only `tap`). `fingers(t)` gives each finger's [x, y] at t from 0 to 1. */
async function gesture(cdp, page, fingers, steps = 20) {
  const points = (t) => fingers(t).map(([x, y], id) => ({ x, y, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(i / steps) });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
}

const view = (page) =>
  page.evaluate(() => {
    const v = window.__deck.getViewports()[0];
    const round = (n) => Math.round((n ?? 0) * 100) / 100;
    return { zoom: round(v.zoom), lat: round(v.latitude), lon: round(v.longitude), pitch: round(v.pitch), bearing: round(v.bearing) };
  });

/** What each touch gesture does to the map, from its middle. */
async function probeGestures(cdp, page) {
  await connectDeck(page);
  const cx = PHONE.viewport.width / 2;
  const cy = PHONE.viewport.height / 2 + 40; // clear of the panels above and below
  const tries = {
    oneFingerDrag: (t) => [[cx - 80 * t, cy]],
    pinchOut: (t) => [[cx - 30 - 60 * t, cy], [cx + 30 + 60 * t, cy]],
    pinchIn: (t) => [[cx - 90 + 60 * t, cy], [cx + 90 - 60 * t, cy]],
    twoFingerTwist: (t) => [
      [cx - 70 * Math.cos(t), cy - 70 * Math.sin(t)],
      [cx + 70 * Math.cos(t), cy + 70 * Math.sin(t)],
    ],
    twoFingerSwipeUp: (t) => [[cx - 50, cy + 80 - 160 * t], [cx + 50, cy + 80 - 160 * t]],
  };
  const results = {};
  const changes = async (name, act) => {
    const before = await view(page);
    await act();
    const after = await view(page);
    results[name] = Object.fromEntries(Object.keys(before).filter((k) => before[k] !== after[k]).map((k) => [k, `${before[k]} -> ${after[k]}`]));
  };
  for (const [name, fingers] of Object.entries(tries)) await changes(name, () => gesture(cdp, page, fingers));
  await changes('doubleTap', async () => {
    await page.touchscreen.tap(cx, cy);
    await page.touchscreen.tap(cx, cy);
    await page.waitForTimeout(1000);
  });
  return results;
}

/** Panels on screen, where they cover each other, what is cut off, and the controls too small for a finger. */
const layout = (page) =>
  page.evaluate((min) => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    const name = (el) => (el.getAttribute('data-testid') || el.getAttribute('aria-label') || el.innerText || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
    // Outermost panels only: a card inside a scrolling panel is clipped by it.
    const panels = [...document.querySelectorAll('.ov-panel')].filter((el) => shown(el) && !el.parentElement.closest('.ov-panel'));
    const overlaps = [];
    for (let i = 0; i < panels.length; i++)
      for (let j = i + 1; j < panels.length; j++) {
        const a = panels[i].getBoundingClientRect();
        const b = panels[j].getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) overlaps.push({ a: name(panels[i]), b: name(panels[j]), w: Math.round(w), h: Math.round(h) });
      }
    const cut = panels
      .filter((el) => el.scrollHeight > el.clientHeight + 4)
      .map((el) => ({ panel: name(el), hidden: el.scrollHeight - el.clientHeight, scrolls: getComputedStyle(el).overflowY === 'auto' && getComputedStyle(el).pointerEvents !== 'none' }));
    const targets = [...document.querySelectorAll('button, a[href], input, summary, label, [role="slider"], [data-testid="time-bar"]')].filter(shown);
    const small = targets
      .filter((el) => !(el.tagName === 'INPUT' && el.closest('label'))) // the label is the target
      .map((el) => ({ target: name(el), ...box(el) }))
      .filter((t) => t.w < min || t.h < min);
    return { panels: panels.map((el) => ({ panel: name(el), ...box(el) })), overlaps, cut, small };
  }, MIN_TARGET_PX);

const browser = await chromium.launch({ channel: BROWSER, args: GPU_ARGS });
const report = { when: new Date().toISOString(), viewport: PHONE.viewport, deviceScaleFactor: PHONE.deviceScaleFactor, cpuSlowdown: cpu, scenes: [] };
try {
  report.blankFps = await blankFps(browser);
  report.loadAverage = os.loadavg().map(Math.round);
  console.log(`blank page ${report.blankFps} fps · load average ${report.loadAverage.join(' ')}`);
  if (report.blankFps < MIN_BLANK_FPS) console.warn(`WARNING: a blank page reads under ${MIN_BLANK_FPS} fps, so the frame rates below measure the harness, not the app.`);
  for (const scene of SCENES.filter((s) => !wanted || wanted.includes(s.id))) {
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const net = { inflight: 0, lastEnd: Date.now() };
    const done = () => {
      net.inflight = Math.max(0, net.inflight - 1);
      net.lastEnd = Date.now();
    };
    page.on('request', () => net.inflight++);
    page.on('requestfinished', done);
    page.on('requestfailed', done);
    await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), (url) => errors.push(`tile failed: ${url}`));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await cdp.send('Performance.enable');

    const row = { id: scene.id, errors };
    const url = sceneUrl(base, scene).replace(/[?&]still=1/, ''); // moving, as a visitor sees it: this measures frames
    row.url = url.slice(base.length);
    await page.goto(url, { waitUntil: 'commit' });
    const mark = await page.waitForFunction(() => performance.getEntriesByName('footsteps:first-people')[0]?.startTime, undefined, { timeout: SETTLE_TIMEOUT_MS });
    row.firstPeopleMs = Math.round(await mark.jsonValue());
    // When the groups of the view are on the map (close enough in to show them); `groupsMs` is the whole map's counter.
    const onMap = scene.zoom >= GROUPS_ZOOM
      ? page.waitForFunction(() => performance.getEntriesByName('footsteps:first-groups')[0]?.startTime, undefined, { timeout: SETTLE_TIMEOUT_MS }).then((at) => at.jsonValue()).then(Math.round)
      : null;
    row.groupsMs = await groupsDrawn(page);
    row.groupsOnMapMs = await onMap;
    row.settled = await settle(page, net);
    await page.waitForTimeout(1500);
    Object.assign(row, await frameCost(cdp, page));

    if (scene.act === 'person') {
      await connectDeck(page);
      const anchor = await pickPerson(page, DEVICES.phone.pickMargin);
      if (!anchor) throw new Error('no person on screen to tap');
      await page.goto(sceneUrl(base, scene, { lat: anchor.lat, lon: anchor.lon, zoom: 16 }).replace(/[?&]still=1/, ''), { waitUntil: 'commit' });
      await groupsDrawn(page);
      await settle(page, net);
      await connectDeck(page);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `${scene.id}-before-tap.png`) });
      row.beforeTap = await layout(page);
      // People walk, so tap straight after picking.
      const target = await pickPerson(page, DEVICES.phone.pickMargin);
      if (!target) throw new Error('no person to tap at street zoom');
      await page.touchscreen.tap(target.x, target.y);
      await page.waitForSelector('[aria-label="What we know here"]', { timeout: 15_000 });
      await settle(page, net);
      row.fpsCardOpen = await fps(page);
    }
    if (scene.act === 'scrub') {
      const bar = await page.locator('[data-testid="time-bar"]').boundingBox();
      const y = bar.y + 17;
      const yearBefore = await page.locator('[data-testid="year-label"]').innerText();
      await startFrames(page);
      await gesture(cdp, page, (t) => [[bar.x + bar.width * (0.85 - 0.6 * t), y]], 60);
      row.fpsScrubbing = await stopFrames(page);
      row.scrubbed = `${yearBefore} -> ${await page.locator('[data-testid="year-label"]').innerText()}`;
      // Screenshot with the finger still down: that is when the bar's labels show.
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bar.x + bar.width * 0.4, y, id: 0 }] });
      for (const dy of [0, 25, 50]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bar.x + bar.width * 0.5, y: y - dy, id: 0 }] });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, `${scene.id}-finger-down.png`) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await settle(page, net);
    }

    await page.screenshot({ path: path.join(out, `${scene.id}.png`) });
    row.layout = await layout(page);
    if (scene.id === 'rome-1000bce') row.gestures = await probeGestures(cdp, page);
    if (scene.id === 'globe') {
      // The other reading of "the globe": the 3D globe behind its button.
      await page.getByRole('button', { name: 'Globe view' }).tap();
      await settle(page, net);
      row.fpsGlobe3d = await fps(page);
      await page.screenshot({ path: path.join(out, 'globe-3d.png') });
    }
    report.scenes.push(row);
    console.log(`${scene.id.padEnd(24)} first people ${row.firstPeopleMs} ms · groups ${row.groupsOnMapMs ?? '-'} ms on map, ${row.groupsMs} ms counted · ${row.fps} fps (${row.mainMsPerFrame} ms main thread a frame) · ${row.layout.overlaps.length} overlap(s) · ${row.layout.small.length} small target(s)${errors.length ? ` · errors: ${errors.slice(0, 2).join(' | ')}` : ''}`);
    await context.close();
  }
} finally {
  await browser.close();
  server?.close();
  fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
}
