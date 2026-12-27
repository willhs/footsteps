// Checks the close-up prototypes (`?follow=1`, `?wild=1`, `?sound=1`; docs/ops/close-up-alive.md) in a real browser, on a built `out/`.
//
//   node scripts/alive-shots.mjs shots [scene ...]            pictures of each prototype into --to
//   node scripts/alive-shots.mjs clips                      a clip of the herds and of a followed day
//   node scripts/alive-shots.mjs hands                      a drag, a key, a control or a new year ends the playing and leaves the dial alone; phone pictures
//   node scripts/alive-shots.mjs sound                      what the page plays by day, by night and high up: recordings, spectrograms
//   node scripts/alive-shots.mjs off --against DIR            flags off: the same pixels as another build's `out` folder?
//   node scripts/alive-shots.mjs fps                          frame rate with each flag on, against none, taken in turns
//
// Real data comes from this checkout or, in a worktree, the primary one (visual-lib.mjs findDataRoot). `--to` defaults to alive-shots/.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { BROWSER_CHANNEL, GPU_ARGS, blankFps, installRecorder, loadPerCore, median, windowStats } from './measure-lib.mjs';
import sharp from 'sharp';
import { connectDeck } from './page-deck.mjs';
import { serveStatic } from './static-server.mjs';
import { cacheElevationTiles, dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { to: { type: 'string', default: path.join(WEB, 'alive-shots') }, against: { type: 'string' } },
});
const [command = 'shots', ...only] = positionals;
fs.mkdirSync(values.to, { recursive: true });
const file = (name) => path.join(values.to, name);

const VIEWPORT = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
/** Scenes with people, each as a query. The places shared with docs/ops/close-up-alive.md's links are checked by `pnpm check:links`. */
const SCENES = {
  mammoths: 'year=-18000&lat=50.17057&lon=44.32565&zoom=16.8&wild=1',
  reindeer: 'year=-18000&lat=51.23737&lon=32.17649&zoom=16.8&wild=1',
  moravia: 'year=-28000&lat=48.92689&lon=16.24447&zoom=16.8&wild=1',
  serengeti: 'year=-10000&lat=-1.98600&lon=34.50528&zoom=16.8&wild=1',
  bison: 'year=1000&lat=44.67982&lon=-101.03645&zoom=16.8&wild=1',
  nile: 'year=1500&lat=30.92793&lon=31.12858&zoom=17.4&follow=1',
  band: 'year=-50000&lat=4.65666&lon=36.00811&zoom=16&follow=1',
};

const dataRoot = findDataRoot(WEB);
if (!dataRoot) throw new Error('No real data: need a folder holding data/tiles/grid');
const serve = (out) => serveStatic([out, ...dataRoots(dataRoot)]);
const browser = await chromium.launch({ channel: BROWSER_CHANNEL, args: [...GPU_ARGS, '--autoplay-policy=no-user-gesture-required'] });

/** Opens a scene and waits until the map has loaded, its requests have ended and (`ready`) a selector is there. */
async function open(base, query, { ready, video, init, phone } = {}) {
  const context = await browser.newContext({ viewport: phone ? PHONE : VIEWPORT, ...(phone ? { hasTouch: true, isMobile: true } : {}), ...(video ? { recordVideo: { dir: values.to, size: VIEWPORT } } : {}) });
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), () => {});
  const page = await context.newPage();
  const errors = [];
  let inflight = 0;
  let last = Date.now();
  page.on('request', () => inflight++);
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, () => ((inflight -= 1), (last = Date.now())));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  if (init) await page.addInitScript(init);
  await page.goto(`${base}/?${query}&hints=0`);
  await page.waitForSelector('main[data-loading="false"] canvas', { state: 'attached', timeout: 60_000 });
  const until = Date.now() + 25_000;
  while (Date.now() < until && (inflight > 0 || Date.now() - last < 1200)) await page.waitForTimeout(150);
  if (ready) await page.waitForSelector(ready, { timeout: 15_000 }).catch(() => errors.push(`${ready} never came`));
  return { page, context, errors };
}

/** Runs `work` over `names`, `AT_ONCE` pages at a time: more and the pages starve each other. */
const AT_ONCE = 3;
let broken = 0;
async function each(names, work) {
  const queue = [...names];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let name; (name = queue.shift()); ) await work(name).catch((e) => (broken++, console.log(name, 'FAILED', e.message.slice(0, 900))));
  }));
}

const wanted = (names) => (only.length ? names.filter((n) => only.includes(n)) : names);

async function shots() {
  const { server, base } = await serve(path.join(WEB, 'out'));
  await each(wanted(Object.keys(SCENES)), async (name) => {
    const query = SCENES[name];
    const follow = query.includes('follow=1');
    const { page, context, errors } = await open(base, query, { ready: follow ? '[data-testid="follow-start"]' : '[data-testid="wild-herd-label"]' });
    if (!follow) {
      for (const [i, wait] of [0, 25_000].entries()) {
        await page.waitForTimeout(wait);
        await page.screenshot({ path: file(`${name}-${i}.png`) });
      }
    } else {
      await page.screenshot({ path: file(`${name}-0.png`) });
      await page.click('[data-testid="follow-start"]');
      for (let i = 1; i <= 8 && !(await page.getByText('Again').count()); i++) {
        await page.waitForTimeout(7000);
        await page.screenshot({ path: file(`${name}-${i}.png`) });
        console.log(name, i, (await page.textContent('[data-testid="follow-words"]').catch(() => '(over)')) ?? '');
      }
    }
    console.log(name, 'labels:', await page.locator('[data-testid="wild-herd-label"]').allTextContents(), errors.length ? `ERRORS ${errors.slice(0, 3).join(' | ').slice(0, 1500)}` : 'no page errors');
    await context.close();
  });
  server.close();
}

async function clips() {
  const { server, base } = await serve(path.join(WEB, 'out'));
  const CLIPS = { mammoths: 16_000, band: 62_000 };
  await each(wanted(Object.keys(CLIPS)), async (name) => {
    const started = Date.now();
    const { page, context } = await open(base, SCENES[name], { video: true, ready: name === 'band' ? '[data-testid="follow-start"]' : '[data-testid="wild-herd-label"]' });
    if (name === 'band') await page.click('[data-testid="follow-start"]');
    const skip = (Date.now() - started) / 1000;
    await page.waitForTimeout(CLIPS[name]);
    const raw = await page.video().path();
    await context.close();
    ffmpeg('-ss', String(skip), '-i', raw, '-c:v', 'libx264', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file(`clip-${name}.mp4`));
    fs.rmSync(raw);
    console.log(name, `${(fs.statSync(file(`clip-${name}.mp4`)).size / 1e6).toFixed(1)} MB`);
  });
  server.close();
}

async function hands() {
  const { server, base } = await serve(path.join(WEB, 'out'));
  let failed = 0;
  const [cx, cy] = [VIEWPORT.width / 2, VIEWPORT.height / 2 - 100];
  const ENDS = {
    drag: async (page) => { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 80, cy + 20, { steps: 5 }); await page.mouse.up(); },
    escape: (page) => page.keyboard.press('Escape'),
    stop: (page) => page.click('[data-testid="follow-stop"]'),
    wasd: (page) => page.keyboard.press('KeyD'),
    dial: (page) => page.click('[aria-label^="Time of day"]', { position: { x: 50, y: 30 } }),
    // An arrow on the dial must also move it, by one step (a quarter hour) from the hour it showed. Read and pressed in one go, so the
    // playing cannot move on in between.
    'dial-key': async (page) => {
      const dial = '[aria-label^="Time of day"]';
      const was = await page.$eval(dial, (el) => {
        el.focus();
        const hour = Number(el.getAttribute('aria-valuenow'));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true }));
        return hour;
      });
      await page.waitForTimeout(300);
      const now = Number(await page.getAttribute(dial, 'aria-valuenow'));
      const stepped = Math.round((was + 0.25) * 4) / 4; // the dial snaps to quarter hours
      if (Math.abs(now - stepped) > 1e-6) throw new Error(`the arrow moved the dial from ${was} to ${now}, not to ${stepped}`);
    },
    // A press on the time bar: only the change of year can end it.
    year: (page) => page.mouse.click(700, VIEWPORT.height - 52),
  };
  await each(wanted(Object.keys(ENDS)), async (name) => {
    const { page, context, errors } = await open(base, SCENES.band, { ready: '[data-testid="follow-start"]' });
    const dial = () => page.evaluate(() => document.querySelector('[role="slider"][aria-label*="ime of day"]')?.getAttribute('aria-valuetext') ?? null);
    const before = await dial();
    await page.click('[data-testid="follow-start"]');
    await page.waitForTimeout(6000);
    await ENDS[name](page);
    await page.waitForTimeout(400);
    const playing = await page.locator('[data-testid="follow-words"]').count();
    const [a, b] = [await dial(), (await page.waitForTimeout(1500), await dial())];
    const ok = !playing && a === b && a !== before && !errors.length;
    if (!ok) failed++;
    console.log(ok ? 'PASS' : 'FAIL', name, `still playing: ${!!playing}; dial ${before} -> ${a}, later ${b}`, errors.slice(0, 2).join(' | '));
    await context.close();
  });
  const { page, context } = await open(base, `${SCENES.band}&wild=1&sound=1`, { phone: true, ready: '[data-testid="follow-start"]' });
  await page.screenshot({ path: file('phone-0.png') });
  await page.tap('[data-testid="follow-start"]');
  await page.waitForTimeout(8000);
  await page.screenshot({ path: file('phone-1.png') });
  await context.close();
  server.close();
  return failed;
}

/** What to listen to, and voices the caption must and must not name there. */
const LISTENS = {
  'camp-day': ['year=-18000&lat=50.17057&lon=44.32565&zoom=17.5&hour=10.5&wild=1&sound=1', /knapping/, /crickets/],
  'camp-night': ['year=-10000&lat=-1.98600&lon=34.50528&zoom=17.5&hour=22.5&sound=1', /crickets.*fire|fire.*crickets/i, /birds|knapping/],
  'high-up': ['year=-10000&lat=-2.15156&lon=34.51485&zoom=8&sound=1', /^Wind ·/, /fire|birds/],
};
const LISTEN_MS = 14_000;

/** Keeps what the page sends to the speakers: whatever connects to them is also recorded. */
function tapSpeakers() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !window.__tap) {
      const out = this.context.createMediaStreamDestination();
      const chunks = [];
      const recorder = new MediaRecorder(out.stream, { audioBitsPerSecond: 128_000 });
      recorder.ondataavailable = (e) => chunks.push(e.data);
      window.__tap = { context: this.context, stop: () => new Promise((done) => {
        recorder.onstop = async () => {
          const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
          let text = '';
          for (const b of bytes) text += String.fromCharCode(b);
          done(btoa(text));
        };
        recorder.stop();
      }) };
      connect.call(this, out);
      recorder.start();
    }
    return connect.call(this, to, ...rest);
  };
}

const ffmpeg = (...args) => spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' });

async function sound() {
  const { server, base } = await serve(path.join(WEB, 'out'));
  let failed = 0;
  await each(wanted(Object.keys(LISTENS)), async (name) => {
    const [query, must, mustNot] = LISTENS[name];
    const { page, context, errors } = await open(base, query, { ready: '[data-testid="sound-toggle"]', init: tapSpeakers });
    const silentBefore = await page.evaluate(() => !window.__tap);
    await page.click('[data-testid="sound-toggle"]');
    await page.waitForTimeout(LISTEN_MS);
    const words = await page.getAttribute('[data-testid="sound-toggle"]', 'title');
    await page.screenshot({ path: file(`sound-${name}.png`) });
    fs.writeFileSync(file(`sound-${name}.webm`), Buffer.from(await page.evaluate(() => window.__tap.stop()), 'base64'));
    await page.click('[data-testid="sound-toggle"]');
    await page.waitForTimeout(1500);
    const closed = await page.evaluate(() => window.__tap.context.state);
    ffmpeg('-i', file(`sound-${name}.webm`), file(`sound-${name}.wav`));
    ffmpeg('-i', file(`sound-${name}.wav`), '-lavfi', 'showspectrumpic=s=1000x360:legend=1:stop=8000', file(`sound-${name}-spectrum.png`));
    const { stderr } = ffmpeg('-i', file(`sound-${name}.wav`), '-af', 'volumedetect', '-f', 'null', '-');
    const [mean, max] = ['mean', 'max'].map((k) => Number(stderr.match(new RegExp(`${k}_volume: (-?[\\d.]+)`))?.[1]));
    const ok = silentBefore && must.test(words) && !mustNot.test(words) && mean > -60 && max < 0 && closed === 'closed' && !errors.length;
    if (!ok) failed++;
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(words), `mean ${mean} dB, peak ${max} dB; silent before the click: ${silentBefore}; after switching off: ${closed}`, errors.slice(0, 2).join(' | '));
    await context.close();
  });
  server.close();
  return failed;
}

/** A colour step of this much is the GPU's rounding: a build differs from itself by it here and there at night. */
const ROUNDING = 1;
/** Scenes for the flags-off comparison: no flag, still, so equal builds give equal pixels. */
const OFF = {
  band: 'year=-50000&lat=4.65666&lon=36.00811&zoom=16',
  village: 'year=1500&lat=30.92793&lon=31.12858&zoom=17.4',
  steppe: 'year=1000&lat=49.754&lon=105.8273&zoom=16.5&hour=22',
  far: 'year=-3000&lat=25.7&lon=32.6&zoom=9',
};

/** The page is at rest once this many more shots in a row are the same. */
const SAME_SHOTS = 3;

async function off() {
  if (!values.against) throw new Error('--against DIR: the `out` of the build to compare with');
  const [mine, theirs] = await Promise.all([serve(path.join(WEB, 'out')), serve(path.resolve(values.against))]);
  let failed = 0;
  /** The picture once two shots in a row are the same. */
  const settled = async (base, query) => {
    const { page, context, errors } = await open(base, `${query}&still=1`);
    const requests = await page.evaluate(() => performance.getEntriesByType('resource').length);
    await page.waitForFunction(() => Number(document.querySelector('[data-marks]')?.dataset.marks) > 0, undefined, { timeout: 30_000 });
    let last = null;
    for (let i = 0, same = 0; i < 40 && same < SAME_SHOTS; i++) {
      const png = await page.screenshot({ animations: 'disabled' });
      same = last?.equals(png) ? same + 1 : 0;
      last = png;
      await page.waitForTimeout(700);
    }
    const layers = await connectDeck(page).then(() => page.evaluate(() => window.__deck.props.layers.flat(Infinity).filter(Boolean).map((l) => l.id).sort().join(' ')));
    const extras = await page.locator('[data-testid="follow-day"], [data-testid="wild-herd-labels"], [data-testid="sound-toggle"]').count();
    await context.close();
    return { png: last, requests, layers, extras, errors };
  };
  await each(wanted(Object.keys(OFF)), async (name) => {
    await settled(theirs.base, OFF[name]); // a scene's first load rounds some icon edges differently, even against itself
    const [a, b] = [await settled(theirs.base, OFF[name]), await settled(mine.base, OFF[name])];
    const [x, y] = await Promise.all([a, b].map(({ png }) => sharp(png).raw().toBuffer({ resolveWithObject: true })));
    const { width, height, channels } = x.info;
    let differ = 0;
    let rounded = 0;
    for (let i = 0; i < x.data.length; i += channels) {
      const most = Math.max(...[0, 1, 2].map((c) => Math.abs(x.data[i + c] - y.data[i + c])));
      if (most > ROUNDING) differ++;
      else if (most) rounded++;
    }
    const ok = differ === 0 && a.layers === b.layers && b.extras === 0;
    if (!ok) failed++;
    fs.writeFileSync(file(`off-${name}-before.png`), a.png);
    fs.writeFileSync(file(`off-${name}-after.png`), b.png);
    console.log(ok ? 'PASS' : 'FAIL', name, `${differ} of ${width * height} pixels differ (${rounded} more by rounding); same layers: ${a.layers === b.layers}; prototype elements: ${b.extras}; requests ${a.requests} then ${b.requests}`);
  });
  mine.server.close();
  theirs.server.close();
  return failed;
}

/** Frame rate: each case is measured with and without its flag on one page, `ROUNDS` times in turns, so the machine's mood is shared. */
const ROUNDS = 3;
const WINDOW_MS = 4000;
const FPS = {
  wild: { place: 'year=1000&lat=44.67982&lon=-101.03645&zoom=16.8', flag: 'wild=1', ready: '[data-testid="wild-herd-label"]' },
  sound: { place: 'year=1000&lat=44.67982&lon=-101.03645&zoom=16.8', flag: 'sound=1', press: '[data-testid="sound-toggle"]' },
  // Followed, against the same view panned by hand: both move the camera and rebuild the page every frame.
  follow: { place: 'year=1000&lat=44.67982&lon=-101.03645&zoom=16.8', flag: 'follow=1', press: '[data-testid="follow-start"]', pan: true },
};

async function fps() {
  const { server, base } = await serve(path.join(WEB, 'out'));
  console.log(`blank page ${await blankFps(browser)} fps, load per core ${loadPerCore()}`);
  let failed = 0;
  for (const name of wanted(Object.keys(FPS))) {
    const { place, flag, ready, press, pan } = FPS[name];
    const without = await open(base, place, { init: installRecorder });
    const withIt = await open(base, `${place}&${flag}`, { init: installRecorder, ready: ready ?? press });
    const got = { off: [], on: [] };
    const measure = async ({ page }, into, on) => {
      await page.bringToFront();
      if (on && press) await page.click(press);
      if (!on && pan) await page.keyboard.down('KeyD');
      await page.waitForTimeout(1000);
      const from = await page.evaluate(() => performance.now());
      await page.waitForTimeout(WINDOW_MS);
      const [rec, to] = await page.evaluate(() => [window.__rec, performance.now()]);
      into.push(windowStats(rec, from, to));
      if (on && press) await page.click(name === 'follow' ? '[data-testid="follow-stop"]' : press);
      if (!on && pan) await page.keyboard.up('KeyD');
    };
    for (let round = 0; round < ROUNDS; round++) {
      await measure(without, got.off, false);
      await measure(withIt, got.on, true);
    }
    const [a, b] = [got.off, got.on].map((runs) => ({ fps: median(runs.map((r) => r.fps)), p95: median(runs.map((r) => r.p95FrameMs)) }));
    const ok = b.fps >= 0.9 * a.fps;
    if (!ok) failed++;
    console.log(ok ? 'PASS' : 'FAIL', name, `off ${a.fps} fps (p95 ${a.p95} ms), on ${b.fps} fps (p95 ${b.p95} ms): ${Math.round((100 * b.fps) / a.fps)}%`, `load per core ${loadPerCore()}`);
    await without.context.close();
    await withIt.context.close();
  }
  server.close();
  return failed;
}

const commands = { shots, clips, hands, sound, off, fps };
let failures = 0;
try {
  failures = ((await commands[command]()) ?? 0) + broken;
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
