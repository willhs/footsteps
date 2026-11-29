#!/usr/bin/env node
// What happens after first people: the background warm-up of other years (hooks/usePresenceLayers.ts), which
// first-load.mjs stops short of (docs/ops/first-load.md).
//
//   node scripts/measure-warmup.mjs --base https://footsteps.willhs.me [--profiles desktop,phone] [--seconds 30] [--runs 3] [--json out.json] [--headed]
//
// Each run is a cold visit to the default view. From the `footsteps:first-people` mark, for `--seconds`:
//   bytes on the wire, people images fetched and requests that failed; busy time on each worker thread and the main thread
//   (from a Chrome trace: the DevTools timeline's RunTask, as `toplevel` alone misses most of a worker's long builds);
//   frames and long tasks. The page is left alone, as by a reader looking at the globe.
// With `--seconds` of 60 or more it also gives the frame rate of the first and the last 30 s: while warming, and after.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { BROWSER_CHANNEL, GPU_ARGS, PROFILES, blankFps, installRecorder, loadPerCore, median, windowStats } from './measure-lib.mjs';

const MARK = 'footsteps:first-people';
const PART_S = 30;
const opts = { base: 'https://footsteps.willhs.me', profiles: 'desktop,phone', seconds: '30', runs: '3', query: '' };
let headed = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--headed') headed = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i];
  else throw new Error(`Unexpected argument ${argv[i]}`);
}
const seconds = Number(opts.seconds);

/** Milliseconds each thread of the page spent running tasks inside [from, to] (trace microseconds). Nested tasks count once. */
function busyByThread(events, from, to) {
  const names = new Map();
  const spans = new Map();
  for (const e of events) {
    const key = `${e.pid}:${e.tid}`;
    if (e.name === 'thread_name') names.set(key, e.args.name);
    else if (e.ph === 'X' && /RunTask$/.test(e.name)) {
      const a = Math.max(from, e.ts);
      const b = Math.min(to, e.ts + (e.dur ?? 0));
      if (b > a) (spans.get(key) ?? spans.set(key, []).get(key)).push([a, b]);
    }
  }
  return [...spans].map(([key, list]) => {
    list.sort((x, y) => x[0] - y[0]);
    let busy = 0;
    let end = -Infinity;
    for (const [a, b] of list) {
      if (b <= end) continue;
      busy += b - Math.max(a, end);
      end = b;
    }
    return { thread: names.get(key) ?? 'unknown', busyMs: Math.round(busy / 1000) };
  });
}

async function run(browser, profile) {
  const context = await browser.newContext({ ...profile.context, serviceWorkers: 'block' });
  if (profile.deviceMemory) {
    await context.addInitScript((gb) => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => gb }), profile.deviceMemory);
  }
  await context.addInitScript(installRecorder);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  if (profile.network) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...profile.network });
  if (profile.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });

  const done = [];
  const pending = [];
  // A 4xx or 5xx answer, or no answer: a retry loop shows here and nowhere else (the failed ones do not "finish").
  const failed = [];
  page.on('response', (r) => r.status() >= 400 && failed.push({ url: r.url(), at: Date.now() }));
  page.on('requestfinished', (r) =>
    pending.push(
      r.sizes().then(
        (s) => done.push({ url: r.url(), bytes: Math.max(0, s.responseBodySize) + Math.max(0, s.responseHeadersSize), at: Date.now() }),
        () => {},
      ),
    ),
  );
  const load = loadPerCore();
  await browser.startTracing(page, { categories: ['toplevel', '__metadata', 'blink.user_timing', 'disabled-by-default-devtools.timeline'] });
  await page.goto(`${opts.base.replace(/\/$/, '')}/${opts.query ? `?${opts.query}` : ''}`, { waitUntil: 'commit', timeout: 120_000 });
  await page.waitForFunction((m) => performance.getEntriesByName(m).length > 0, MARK, { timeout: 120_000, polling: 50 });
  const { first, wall } = await page.evaluate((m) => {
    const at = performance.getEntriesByName(m)[0].startTime;
    return { first: at, wall: performance.timeOrigin + at };
  }, MARK);
  await page.waitForTimeout(Math.max(0, wall + seconds * 1000 - Date.now()));
  const rec = await page.evaluate(() => window.__rec);
  const trace = JSON.parse((await browser.stopTracing()).toString());
  await Promise.all(pending);
  await context.close();

  const events = trace.traceEvents ?? trace;
  const mark = events.find((e) => e.name === MARK);
  if (!mark) throw new Error('the trace holds no first-people mark');
  const to = mark.ts + seconds * 1e6;
  // A full trace buffer stops recording: busy times from a trace that ends before the window does would undercount.
  const traced = events.reduce((m, e) => (e.ts > m ? e.ts : m), 0) >= to - 2e6;
  const threads = busyByThread(events, mark.ts, to);
  const workers = threads.filter((t) => /DedicatedWorker/.test(t.thread)).sort((a, b) => b.busyMs - a.busyMs);
  const main = Math.max(0, ...threads.filter((t) => t.thread === 'CrRendererMain').map((t) => t.busyMs));
  const within = done.filter((r) => r.at > wall && r.at <= wall + seconds * 1000);
  const people = within.filter((r) => /\/grid\/(adjusted\/)?humans_/.test(r.url));
  const sum = (rows) => rows.reduce((n, r) => n + r.bytes, 0);
  return {
    load,
    firstPeopleS: +(first / 1000).toFixed(2),
    bytesBefore: sum(done.filter((r) => r.at <= wall)),
    bytesAfter: sum(within),
    peopleBytesAfter: sum(people),
    peopleImagesAfter: new Set(people.map((r) => r.url)).size,
    lastPeopleImageS: people.length ? +((Math.max(...people.map((r) => r.at)) - wall) / 1000).toFixed(1) : null,
    // When each further year arrived (seconds after first people): with a long `--seconds`, where the warm-up ends.
    timeline: people.map((r) => ({ year: Number(/humans_(-?\d+)/.exec(r.url)[1]), at: +((r.at - wall) / 1000).toFixed(1), bytes: r.bytes })),
    failedAfter: failed.filter((r) => r.at > wall && r.at <= wall + seconds * 1000).length,
    failedPaths: [...new Set(failed.map((r) => new URL(r.url).pathname))].slice(0, 5),
    workerBusyMs: traced ? workers.reduce((n, t) => n + t.busyMs, 0) : null,
    mainBusyMs: traced ? main : null,
    ...windowStats(rec, first, first + seconds * 1000),
    ...(seconds >= 2 * PART_S && {
      first30Fps: windowStats(rec, first, first + PART_S * 1000).fps,
      last30Fps: windowStats(rec, first + (seconds - PART_S) * 1000, first + seconds * 1000).fps,
    }),
    errors,
  };
}

const KEYS = ['load', 'firstPeopleS', 'bytesBefore', 'bytesAfter', 'peopleBytesAfter', 'peopleImagesAfter', 'lastPeopleImageS', 'failedAfter', 'workerBusyMs', 'mainBusyMs', 'fps', 'p95FrameMs', 'maxFrameMs', 'longTasks', 'longTaskTotalMs', 'longestTaskMs', 'first30Fps', 'last30Fps'];
const browser = await chromium.launch({ headless: !headed, channel: BROWSER_CHANNEL, args: GPU_ARGS });
const result = { date: new Date().toISOString(), base: opts.base, query: opts.query, seconds, headed, profiles: {} };
try {
  result.blankFps = await blankFps(browser);
  console.log(`blank page ${result.blankFps} fps`);
  for (const name of opts.profiles.split(',')) {
    const runs = [];
    for (let i = 0; i < Number(opts.runs); i++) {
      const r = await run(browser, PROFILES[name]);
      runs.push(r);
      console.log(`${name} run ${i + 1}: ${JSON.stringify(r)}`);
    }
    result.profiles[name] = { median: Object.fromEntries(KEYS.map((k) => [k, median(runs.map((r) => r[k]))])), runs };
    console.log(`${name} median: ${JSON.stringify(result.profiles[name].median)}`);
  }
} finally {
  await browser.close();
  if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(result, null, 2));
}
