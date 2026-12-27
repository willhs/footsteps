#!/usr/bin/env node
// Use case "zoom from a fire to its camp" (docs/ops/zoom-to-a-camp.md): point near a fire far out, turn the wheel and never move the
// mouse; the same people must be under it all the way down, clear against the ground, and a camp with people at the end.
//
//   node scripts/verify-zoom-to-camp.mjs <out-dir>                  against out/ (run `pnpm build` first)
//   node scripts/verify-zoom-to-camp.mjs <out-dir> --base URL       a running site
//   node scripts/verify-zoom-to-camp.mjs <out-dir> --places sahara,gaul
//   CHROMIUM=/path/to/chromium ... --software                       no GPU (a cloud container): about a minute a place
//
// Saves a strip of pictures for each place, the pointer's spot in the middle of each. Exits 1 when a place fails.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BROWSER_CHANNEL, GPU_ARGS } from './measure-lib.mjs';
import { drawnNow, installFrameRecorder } from './smoothness-page.mjs';
import { serveStatic } from './static-server.mjs';
import { cacheElevationTiles } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = 'https://footsteps.willhs.me';
/** Thin and thick country, and pale, speckled and dark ground. */
const PLACES = [
  { id: 'sahara', year: -7000, lat: 23, lon: 5 },
  { id: 'france', year: -20000, lat: 44, lon: 2 },
  { id: 'queensland', year: -30000, lat: -20, lon: 145 },
  { id: 'gaul', year: -1000, lat: 46, lon: 5 },
  { id: 'nile', year: -3000, lat: 26, lon: 32.3 },
];
const VIEWPORT = { width: 900, height: 700 };
const START_ZOOM = 4;
/** Up to here a settlement is one mark; then a village is its homes, with ground between them. */
const MARKS_UNTIL_ZOOM = 10.5;
const END_ZOOM = 14;
/** The pointer is put this far beside the fire it means, as a hand does. */
const OFF_PX = [7, -5];
/** A mark, and at the end a person, must be this near the pointer all the way. */
const NEAR_PX = 40;
/** A mark's middle must be this much lighter than the ground round it (0-255). At 10 it is a smudge you lose; a clear fire is 50 or more. */
const CLEAR_BY = 25;
const MIDDLE_PX = 2;
const GROUND_PX = [16, 26];
const WHEEL = { delta: -40, everyMs: 60 };
/** Gives up on a place whose zoom stops moving. */
const WHEEL_CAP_MS = 60_000;
const PICTURE_EVERY_ZOOM = 0.75;
const CROP_PX = 220;
const SETTLE = { lookMs: 200, quietMs: 400, capMs: 15_000 };

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const outDir = path.resolve(argv[0] ?? 'zoom-out');
fs.mkdirSync(outDir, { recursive: true });
const wanted = option('--places')?.split(',');

let server = null;
let base = option('--base');
if (!base) ({ server, base } = await serveStatic([path.resolve(option('--root') ?? path.join(WEB, 'out'))], { upstream: { base: PROD, cache: path.join(WEB, 'smooth-cache') } }));
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: BROWSER_CHANNEL }),
  args: argv.includes('--software') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : GPU_ARGS,
});

/** In the page: the drawn fire, group or person nearest a screen point, and how far it is (px). */
function nearestDrawn([px, py]) {
  const deck = window.__deck;
  const view = deck.getViewports()[0];
  const best = { px: Infinity, what: null };
  const height = view.position?.[2] ?? 0;
  const look = (lon, lat, what) => {
    const [x, y] = view.project([lon, lat, height]);
    const d = Math.hypot(x - px, y - py);
    if (d < best.px) Object.assign(best, { px: d, what, x, y });
  };
  for (const layer of deck.props.layers.flat(Infinity)) {
    const { data, visible, opacity } = layer?.props ?? {};
    if (!data || visible === false || opacity < 0.3) continue;
    const a = data.attributes;
    if (layer.id.startsWith('fire-')) {
      const at = a.getPosition.value;
      const step = a.getStep?.value;
      const share = layer.props.gathered ?? 0;
      for (let i = 0; i < data.length; i++)
        if (a.getRank.value[i] <= layer.props.visibleFraction) look(at[i * 2] + (step?.[i * 2] ?? 0) * share, at[i * 2 + 1] + (step?.[i * 2 + 1] ?? 0) * share, 'fire');
    } else if (layer.id.startsWith('units-continuous')) {
      const at = a.getPosition.value;
      const to = a.getSited?.value ?? at;
      const share = layer.props.sited ?? 0;
      const people = layer.props.progress < 0.5 ? data.info.fromPeople : data.info.people;
      for (let i = 0; i < data.length; i++) {
        // Below zoom 8 only a share is drawn; a build from before 2026-12-27 does not say which.
        if (people[i] > 0 && (layer.props.shown >= 1 || a.getCrowd.size < 3 || a.getCrowd.value[i * 3 + 2]))
          look(at[i * 2] + (to[i * 2] - at[i * 2]) * share, at[i * 2 + 1] + (to[i * 2 + 1] - at[i * 2 + 1]) * share, 'group');
      }
    } else if (layer.id.startsWith('people')) for (const p of data) look(p.position[0], p.position[1], 'person');
    else if (layer.id === 'modelled-historical-cities') for (const c of data) look(c.position[0], c.position[1], 'city');
  }
  return { ...best, zoom: view.zoom };
}

/** How much lighter the middle of a mark is than the ground round it. */
async function standsOut(picture, [x, y]) {
  const { data, info } = await sharp(picture).greyscale().raw().toBuffer({ resolveWithObject: true });
  const sums = { middle: [0, 0], ground: [0, 0] };
  for (let row = 0; row < info.height; row++)
    for (let column = 0; column < info.width; column++) {
      const d = Math.hypot(column - x, row - y);
      const part = d <= MIDDLE_PX ? sums.middle : d >= GROUND_PX[0] && d <= GROUND_PX[1] ? sums.ground : null;
      if (!part) continue;
      part[0] += data[(row * info.width + column) * info.channels];
      part[1]++;
    }
  if (!sums.middle[1] || !sums.ground[1]) return 0; // off the picture
  return sums.middle[0] / sums.middle[1] - sums.ground[0] / sums.ground[1];
}

async function zoomIn(place) {
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });
  const page = await context.newPage();
  const net = { inflight: 0, lastEnd: Date.now() };
  page.on('request', () => net.inflight++);
  for (const event of ['requestfinished', 'requestfailed']) page.on(event, () => { net.inflight--; net.lastEnd = Date.now(); });
  if (server) await cacheElevationTiles(context, path.join(WEB, 'visual-cache'), () => {});
  const query = new URLSearchParams({ year: place.year, lat: place.lat, lon: place.lon, zoom: START_ZOOM, hints: 0, hover: 0, still: 1 });
  await page.goto(`${base.replace(/\/$/, '')}/?${query}`, { waitUntil: 'commit' });
  await installFrameRecorder(page);
  const settle = async () => {
    const started = Date.now();
    let last = null;
    while (Date.now() - started < SETTLE.capMs) {
      await page.waitForTimeout(SETTLE.lookMs);
      const now = await drawnNow(page).catch(() => null);
      if (now && !now.loading && now.sum === last && net.inflight <= 0 && Date.now() - net.lastEnd > SETTLE.quietMs) return;
      last = now?.sum;
    }
  };
  await settle();
  const fire = await page.evaluate(nearestDrawn, [VIEWPORT.width / 2, VIEWPORT.height / 2]);
  const pointer = [Math.round(fire.x + OFF_PX[0]), Math.round(fire.y + OFF_PX[1])];
  await page.mouse.move(...pointer);
  const stops = [];
  const stop = async () => {
    await settle();
    const near = await page.evaluate(nearestDrawn, pointer);
    const clip = { x: Math.max(0, pointer[0] - CROP_PX / 2), y: Math.max(0, pointer[1] - CROP_PX / 2), width: CROP_PX, height: CROP_PX };
    const picture = await page.screenshot({ clip });
    stops.push({ ...near, picture, clear: await standsOut(picture, [near.x - clip.x, near.y - clip.y]) });
  };
  await stop();
  const zoomNow = () => page.evaluate(() => window.__deck.getViewports()[0].zoom);
  for (let next = START_ZOOM + PICTURE_EVERY_ZOOM; ; next = Math.min(END_ZOOM, next + PICTURE_EVERY_ZOOM)) {
    const started = Date.now();
    while ((await zoomNow()) < next) {
      if (Date.now() - started > WHEEL_CAP_MS) throw new Error(`${place.id}: stuck at zoom ${await zoomNow()}`);
      await page.mouse.wheel(0, WHEEL.delta);
      await page.waitForTimeout(WHEEL.everyMs);
    }
    await stop();
    if (next >= END_ZOOM) break;
  }
  await context.close();
  const gap = 4;
  const label = 18;
  const tiles = stops.flatMap(({ picture, zoom, px, what }, i) => {
    const left = i * (CROP_PX + gap);
    const text = `zoom ${zoom.toFixed(1)}: ${what} ${Math.round(px)} px`;
    return [{ input: picture, left, top: label }, { input: Buffer.from(`<svg width="${CROP_PX}" height="${label}"><text x="3" y="13" font-family="sans-serif" font-size="12" fill="#fff">${text}</text></svg>`), left, top: 0 }];
  });
  await sharp({ create: { width: stops.length * (CROP_PX + gap), height: CROP_PX + label, channels: 3, background: '#222' } }).composite(tiles).png().toFile(path.join(outDir, `${place.id}.png`));
  const lost = stops.filter(({ px }) => px > NEAR_PX);
  // Close in, a person or a house is a shape with gaps, not a dot.
  const faint = stops.filter(({ what, zoom, clear }) => clear < CLEAR_BY && (what === 'fire' || what === 'group') && zoom < MARKS_UNTIL_ZOOM);
  const last = stops.at(-1);
  const pass = !lost.length && !faint.length && ['person', 'city'].includes(last.what);
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${place.id}: ${stops.map(({ zoom, what, px, clear }) => `${zoom.toFixed(1)} ${what} ${Math.round(px)} px, +${Math.round(clear)}`).join(' | ')}`);
  return pass;
}

let failed = 0;
try {
  for (const place of PLACES.filter(({ id }) => !wanted || wanted.includes(id))) if (!(await zoomIn(place))) failed++;
} finally {
  await browser.close();
  server?.close();
}
process.exitCode = failed ? 1 : 0;
