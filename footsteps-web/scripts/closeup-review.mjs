// Sceptical review of the close-up features (research 0019): each feature at the scenes its job claimed, default (on) and `?<flag>=0` (off),
// on a real deployed build. Per load: console errors and warnings, page errors, failed requests, the close-up note text, and a screenshot;
// per pair: the share of pixels that differ (pixelmatch), so "the flag changes nothing" shows as ~0.
//   node scripts/closeup-review.mjs --base https://footsteps.willhs.me --out DIR [--cases id,id] [--fps] [--headed]
// `--fps` also counts requestAnimationFrame frames for 4 s still and 4 s while dragging the map, on and off (run it `--headed`:
// headless Chrome throttles to ~14 fps here, so a headless fps number says nothing about the feature).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import pixelmatch from 'pixelmatch';

const VIEWPORT = { width: 1280, height: 800 };
const SETTLE_MS = 2500; // network quiet for this long counts as settled
const MAX_WAIT_MS = 60_000;
const PIXEL_THRESHOLD = 0.1; // as scripts/visual-lib.mjs
const GROUPS_WAIT_MS = 120_000;
const DRAWN = 'whole map [1-9]'; // the stats panel's group count, as visual-lib.mjs DRAWN

/** `utc` hours on 21 June (with still=1); local sun time = utc + lon / 15. Night scenes need it, day ones pin the light. */
const S = {
  rome14: { year: -1000, lat: 41.9, lon: 12.5, zoom: 14, utc: 9 },
  nile14: { year: -3000, lat: 25.7, lon: 32.6, zoom: 14, utc: 9.8 },
  naples13: { year: 100, lat: 40.72, lon: 14.22, zoom: 13, utc: 16.6 },
  nileFields13: { year: -3000, lat: 29.85, lon: 31.25, zoom: 13, utc: 9.8 },
  meseta13: { year: 1000, lat: 41.6, lon: -4.75, zoom: 13, utc: 12.3 },
  mongolia13: { year: 1000, lat: 49.708, lon: 105.958, zoom: 13, utc: 5 },
  mesetaNight15: { year: 1000, lat: 41.6, lon: -4.75, zoom: 15, utc: 22.3 },
  romeNight14: { year: 100, lat: 41.9, lon: 12.5, zoom: 14, utc: 21 },
  britain14: { year: 1000, lat: 52.0, lon: -1.5, zoom: 14, utc: 12.1 },
  amazon14: { year: 1500, lat: -3.4, lon: -60, zoom: 14, utc: 16 },
  germany14: { year: 1000, lat: 50.5, lon: 10, zoom: 14, utc: 11.3 },
  iceEurope4: { year: -20000, lat: 60, lon: 15, zoom: 4 },
  iceClose11: { year: -20000, lat: 61, lon: 10, zoom: 11, utc: 11.3 },
  chad5: { year: -6000, lat: 14, lon: 16, zoom: 5 },
  lgmEurope5: { year: -20000, lat: 52, lon: 28, zoom: 5 },
  nile6: { year: -1000, lat: 28, lon: 31, zoom: 6 },
  eastAfrica13: { year: -50000, lat: -2.5, lon: 36.5, zoom: 13, utc: 9 },
  romeStreet16: { year: -1000, lat: 41.9, lon: 12.5, zoom: 16, utc: 9 },
  romeVillage16: { year: -1000, lat: 41.91, lon: 12.508, zoom: 16, utc: 9 }, // the village of ~700 in the north of rome14's frame
  eastAfrica15: { year: -50000, lat: -2.5, lon: 36.5, zoom: 15, utc: 9 },
  rome13: { year: -1000, lat: 41.9, lon: 12.5, zoom: 13, utc: 9 },
  globe: { year: 1900 },
};

/** One row per feature × scene. `off` is the query that turns it off; `on` adds to the default (usually nothing). */
const CASES = [
  ...['rome14', 'amazon14', 'germany14'].map((s) => ({ id: `trees-${s}`, flag: 'trees', scene: s, off: { trees: '0' } })),
  ...['nile14', 'naples13'].map((s) => ({ id: `sky-${s}`, flag: 'sky', scene: s, off: { sky: '0' } })),
  ...['nile14', 'britain14'].map((s) => ({ id: `ground-${s}`, flag: 'ground', scene: s, off: { ground: '0' } })),
  ...['britain14', 'nile14'].map((s) => ({ id: `weather-${s}`, flag: 'weather', scene: s, off: { weather: '0' } })),
  ...['romeVillage16', 'eastAfrica15'].map((s) => ({ id: `shelters-${s}`, flag: 'shelters', scene: s, off: { shelters: '0' } })),
  ...['nileFields13', 'meseta13', 'mongolia13'].map((s) => ({ id: `fields-${s}`, flag: 'fields', scene: s, off: { fields: '0' } })),
  ...['mesetaNight15', 'romeNight14', 'romeVillage16'].map((s) => ({ id: `smoke-${s}`, flag: 'smoke', scene: s, off: { smoke: '0' } })),
  ...['iceEurope4', 'iceClose11'].map((s) => ({ id: `ice-${s}`, flag: 'ice', scene: s, off: { ice: '0' } })),
  ...['chad5', 'lgmEurope5'].map((s) => ({ id: `pastwater-${s}`, flag: 'pastwater', scene: s, off: { pastwater: '0' } })),
  { id: 'terrain_tiles-nile6', flag: 'terrain_tiles', scene: 'nile6', off: { terrain_tiles: '0' } },
  { id: 'routine-romeVillage16', flag: 'routine', scene: 'romeVillage16', off: { routine: '0' } },
  { id: 'rivers-nile14', flag: 'rivers', scene: 'nile14', off: { rivers: '0' } },
  { id: 'avatar-rome13', flag: 'avatar', scene: 'rome13', off: { avatar: '0' }, probe: 'avatar' },
  { id: 'tour-globe', flag: 'tour', scene: 'globe', off: {}, on: { tour: '1' } }, // removed 2026-11-28: on and off should match
];

/** Every close-up look off at once, for the fps comparison. */
const CLOSE_UP_OFF = { trees: '0', sky: '0', ground: '0', weather: '0', shelters: '0', fields: '0', smoke: '0', rivers: '0' };
const FPS_CASES = [
  { id: 'fps-rome14', scene: 'rome14' },
  { id: 'fps-meseta13', scene: 'meseta13' },
  { id: 'fps-nileFields13', scene: 'nileFields13' },
];

const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const base = (arg('base') ?? 'https://footsteps.willhs.me').replace(/\/$/, '');
const outDir = path.resolve(arg('out') ?? 'closeup-review');
const wanted = arg('cases')?.split(',');
const headed = argv.includes('--headed');
const doFps = argv.includes('--fps');
fs.mkdirSync(outDir, { recursive: true });

function url(scene, extra, still = true) {
  const q = new URLSearchParams({ year: String(scene.year) });
  for (const k of ['lat', 'lon', 'zoom', 'utc']) if (scene[k] !== undefined) q.set(k, String(scene[k]));
  if (still) q.set('still', '1');
  for (const [k, v] of Object.entries(extra ?? {})) q.set(k, v);
  return `${base}/?${q}`;
}

async function load(browser, address, file, probe) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  const log = { url: address, errors: [], warnings: [], pageErrors: [], failed: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') log.errors.push(m.text().slice(0, 300));
    else if (m.type() === 'warning') log.warnings.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => log.pageErrors.push(e.message.slice(0, 300)));
  let inflight = 0;
  let lastEnd = Date.now();
  page.on('request', () => inflight++);
  const done = () => { inflight = Math.max(0, inflight - 1); lastEnd = Date.now(); };
  page.on('requestfinished', done);
  page.on('requestfailed', (r) => { done(); const f = r.failure()?.errorText ?? ''; if (!/ERR_ABORTED/.test(f)) log.failed.push(`${r.url().slice(0, 160)} ${f}`); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(`${r.status()} ${r.url().slice(0, 160)}`); });
  const t0 = Date.now();
  await page.goto(address, { waitUntil: 'commit' });
  await page.waitForSelector('main[data-loading="false"]', { timeout: MAX_WAIT_MS }).catch(() => log.errors.push('never data-loading=false'));
  // Network quiet is not enough: the grid worker builds the settlement units after the images arrive. Wait for groups drawn.
  await page.waitForFunction((re) => new RegExp(re).test(document.body.innerText), DRAWN, { timeout: GROUPS_WAIT_MS })
    .then(() => { log.groupsMs = Date.now() - t0; })
    .catch(() => { log.groupsMs = null; log.errors.push(`no groups drawn within ${GROUPS_WAIT_MS} ms`); });
  while (Date.now() - t0 < MAX_WAIT_MS && (inflight > 0 || Date.now() - lastEnd < SETTLE_MS)) await page.waitForTimeout(250);
  await page.waitForTimeout(1500);
  log.settleMs = Date.now() - t0;
  log.text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 1500);
  if (probe === 'avatar') {
    log.avatar = await page.evaluate(() => {
      const canvases = [...document.querySelectorAll('canvas')].map((c) => ({ w: c.width, h: c.height, cls: c.className, parent: c.parentElement?.className?.slice(0, 80) }));
      return { canvases, portraitSvgs: document.querySelectorAll('svg[aria-label*="ortrait"], svg[role="img"]').length };
    });
  }
  await page.screenshot({ path: file });
  return { context, page, log };
}

async function diffRatio(a, b) {
  const [x, y] = await Promise.all([a, b].map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  const { width, height } = x.info;
  const out = Buffer.alloc(width * height * 4);
  const n = pixelmatch(x.data, y.data, out, width, height, { threshold: PIXEL_THRESHOLD, includeAA: false });
  return n / (width * height);
}

async function fps(page) {
  return page.evaluate(async () => {
    const frames = [];
    let run = true;
    const tick = (t) => { frames.push(t); if (run) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, 4000));
    run = false;
    const span = (frames.at(-1) - frames[0]) / 1000;
    return +((frames.length - 1) / span).toFixed(1);
  });
}

async function dragFps(page) {
  const measuring = fps(page);
  const { width, height } = VIEWPORT;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  for (let i = 0; i < 80; i++) { await page.mouse.move(width / 2 + 200 * Math.sin(i / 8), height / 2 + 120 * Math.cos(i / 8)); await page.waitForTimeout(45); }
  await page.mouse.up();
  return measuring;
}

const browser = await chromium.launch({ headless: !headed, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const results = [];
try {
  for (const c of CASES.filter((c) => !wanted || wanted.includes(c.id))) {
    const scene = S[c.scene];
    const row = { id: c.id, flag: c.flag, scene: c.scene };
    for (const side of ['on', 'off']) {
      const file = path.join(outDir, `${c.id}_${side}.png`);
      const { context, log } = await load(browser, url(scene, side === 'on' ? c.on : c.off), file, c.probe);
      row[side] = log;
      await context.close();
    }
    row.diff = +(await diffRatio(path.join(outDir, `${c.id}_on.png`), path.join(outDir, `${c.id}_off.png`))).toFixed(4);
    const errs = (s) => row[s].errors.length + row[s].pageErrors.length;
    console.log(`${c.id}: diff ${row.diff}  errors on ${errs('on')} off ${errs('off')}  failed on ${row.on.failed.length}  groups at ${row.on.groupsMs} / ${row.off.groupsMs} ms`);
    results.push(row);
    fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));
  }
  if (doFps) {
    for (const c of FPS_CASES.filter((c) => !wanted || wanted.includes(c.id))) {
      const row = { id: c.id, scene: c.scene, headed };
      for (const side of ['on', 'off']) {
        const file = path.join(outDir, `${c.id}_${side}.png`);
        const { context, page, log } = await load(browser, url(S[c.scene], side === 'on' ? {} : CLOSE_UP_OFF, false), file);
        row[side] = { groupsMs: log.groupsMs, still: await fps(page), drag: await dragFps(page), errors: log.errors, pageErrors: log.pageErrors };
        await context.close();
      }
      console.log(`${c.id}: on still ${row.on.still} drag ${row.on.drag} | off still ${row.off.still} drag ${row.off.drag}`);
      results.push(row);
      fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));
    }
  }
} finally {
  await browser.close();
}
