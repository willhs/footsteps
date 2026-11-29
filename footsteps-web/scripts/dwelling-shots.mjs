// Proof shots for the `?dwellings=` options (lib/dwellingLook.ts): the same village with shelters off, as today, and with each option,
// plus the share of pixels each changes against "off". Real data, the exported site in out/ (run `pnpm build` first) or `--base URL`.
//   node scripts/dwelling-shots.mjs --out DIR [--base URL] [--scenes a,b] [--variants a,b]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import sharp from 'sharp';
import { serveStatic } from './static-server.mjs';
import { flagQuery } from './flag-query.mjs';
import { DATA_NOT_BUILT, DRAWN, PIXEL_THRESHOLD, VIEWPORT, cacheElevationTiles, dataRoots, findDataRoot } from './visual-lib.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETTLE_TIMEOUT_MS = 120_000;
const STABLE_MS = 1000;
const STABLE_SHOTS = 3;
/** The middle of the frame, cut out and enlarged so single dwellings can be compared. */
const CROP = { width: 320, height: 200 };
const CROP_SCALE = 4;

/** `utc` fixes the sun (with still=1); local sun time = utc + lon / 15. */
const SCENES = {
  village16: { year: -1000, lat: 41.91, lon: 12.508, zoom: 16, utc: 9 },
  village15: { year: -1000, lat: 41.91, lon: 12.508, zoom: 15, utc: 9 },
  village18: { year: -1000, lat: 41.91, lon: 12.508, zoom: 18, utc: 9 },
  camp16: { year: -50000, lat: -2.32566, lon: 36.56797, zoom: 16, utc: 9 },
  night16: { year: -1000, lat: 41.91, lon: 12.508, zoom: 16, utc: 21 },
};
const VARIANTS = {
  off: flagQuery('shelters', false),
  today: {},
  big: { dwellings: 'big' },
  roofs: { dwellings: 'roofs' },
  yard: { dwellings: 'yard' },
  'big-roofs': { dwellings: 'big,roofs' },
  all: { dwellings: 'big,roofs,yard' },
};

const values = {};
for (let i = 2; i < process.argv.length; i += 2) values[process.argv[i].slice(2)] = process.argv[i + 1];
if (!values.out) throw new Error('--out DIR is required');
const outDir = path.resolve(values.out);
fs.mkdirSync(outDir, { recursive: true });
const pick = (table, wanted) => Object.keys(table).filter((k) => !wanted || wanted.split(',').includes(k));

let server = null;
let base = values.base;
if (!base) {
  const dataRoot = findDataRoot(WEB, process.env.FOOTSTEPS_DATA);
  if (!dataRoot) throw new Error('No real data (data/tiles/grid)');
  ({ server, base } = await serveStatic([path.join(WEB, 'out'), ...dataRoots(dataRoot)]));
}

async function shoot(browser, query) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  await cacheElevationTiles(context, path.join(WEB, 'visual-cache'));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()));
  await page.goto(`${base}/?${new URLSearchParams(query)}`);
  await page.waitForSelector('main[data-loading="false"]', { timeout: SETTLE_TIMEOUT_MS });
  await page.waitForFunction((re) => new RegExp(re).test(document.body.innerText), DRAWN, { timeout: SETTLE_TIMEOUT_MS });
  // Settled when the picture stops changing: the ground, trees and dwellings arrive after the count.
  const t0 = Date.now();
  let last = await page.screenshot();
  let same = 1;
  while (same < STABLE_SHOTS && Date.now() - t0 < SETTLE_TIMEOUT_MS) {
    await page.waitForTimeout(STABLE_MS);
    const next = await page.screenshot();
    same = next.equals(last) ? same + 1 : 1;
    last = next;
  }
  await context.close();
  return { png: last, errors, stable: same >= STABLE_SHOTS };
}

async function share(a, b) {
  const [x, y] = await Promise.all([a, b].map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  return pixelmatch(x.data, y.data, null, x.info.width, x.info.height, { threshold: PIXEL_THRESHOLD }) / (x.info.width * x.info.height);
}

/** One labelled picture per scene of the enlarged middles, two across, for judging side by side. */
async function sheet(scene, variants) {
  const w = CROP.width * 2;
  const h = CROP.height * 2;
  const label = 28;
  const gap = 6;
  const parts = [];
  for (const [i, v] of variants.entries()) {
    const text = `${scene}: ${v === 'off' ? 'shelters off' : v}`;
    const svg = `<svg width="${w}" height="${label}"><rect width="100%" height="100%" fill="#111"/><text x="8" y="20" font-family="sans-serif" font-size="17" fill="#fff">${text}</text></svg>`;
    const left = (i % 2) * (w + gap);
    const top = Math.floor(i / 2) * (h + label + gap);
    parts.push({ input: Buffer.from(svg), left, top });
    parts.push({ input: await sharp(path.join(outDir, `${scene}_${v}_crop.png`)).resize(w, h).toBuffer(), left, top: top + label });
  }
  await sharp({ create: { width: 2 * w + gap, height: Math.ceil(variants.length / 2) * (h + label + gap), channels: 3, background: '#fff' } })
    .composite(parts).png().toFile(path.join(outDir, `sheet-${scene}.png`));
}

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const results = [];
try {
  for (const s of pick(SCENES, values.scenes)) {
    let off = null;
    for (const v of pick(VARIANTS, values.variants)) {
      const query = { ...Object.fromEntries(Object.entries(SCENES[s]).map(([k, val]) => [k, String(val)])), still: '1', ...DATA_NOT_BUILT, ...VARIANTS[v] };
      const { png, errors, stable } = await shoot(browser, query);
      fs.writeFileSync(path.join(outDir, `${s}_${v}.png`), png);
      const left = Math.round((VIEWPORT.width - CROP.width) / 2);
      const top = Math.round((VIEWPORT.height - CROP.height) / 2);
      await sharp(png).extract({ left, top, ...CROP }).resize(CROP.width * CROP_SCALE, null, { kernel: 'nearest' })
        .toFile(path.join(outDir, `${s}_${v}_crop.png`));
      if (v === 'off') off = png;
      const row = { scene: s, variant: v, changedFromOff: off ? +(await share(off, png)).toFixed(5) : null, stable, errors };
      results.push(row);
      console.log(JSON.stringify(row));
    }
  }
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2));
  for (const s of pick(SCENES, values.scenes)) await sheet(s, pick(VARIANTS, values.variants));
} finally {
  await browser.close();
  server?.close();
}
