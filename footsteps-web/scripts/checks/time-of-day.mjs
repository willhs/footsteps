// Browser check that the time-of-day dial darkens the map: for each look (Units, Grid, the globe, the close-up) it loads the
// same view at ?hour=10.5 (daylight) and ?hour=22 (night) and compares the mean brightness of the centre of the screenshot.
// Night must be clearly darker than day, day must keep its colours (not near-black, not grey), and no WebGL / shader error may
// show in the console. Then it turns the dial by hand (keyboard) in Units and checks the map darkens again.
//   pnpm check:browser --only time-of-day [-- --looks id,id --ratio 0.85]
// Real data. docs/ops/routine.md says when to run it.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { mapReady } from '../browser.mjs';
import { VIEWPORT } from '../visual-lib.mjs';
import { context } from './context.mjs';

const { newPage, base, out: outDir, args: argv } = context();
const DAY = 10.5;
const NIGHT = 22;
/** Night's mean brightness must be under this share of day's. */
const NIGHT_MAX_RATIO = Number(argv.includes('--ratio') ? argv[argv.indexOf('--ratio') + 1] : 0.85);
/** Day must keep its colour: mean brightness above this (0-255) and a channel spread above SPREAD_MIN. */
const DAY_MIN_LUMA = 25;
const SPREAD_MIN = 2;

// Rome-ish at lon 12, so local sun time is near the dial hour. Each look is a fixed view; `drawn` is a page-text pattern that says the marks are in.
const LOOKS = [
  { id: 'globe', year: 1900, lat: 20, lon: 0, zoom: 1.5, query: {} },
  { id: 'units', year: 100, lat: 41.9, lon: 12.5, zoom: 6, query: { mode: 'units' } },
  { id: 'grid', year: 100, lat: 41.9, lon: 12.5, zoom: 6, query: { mode: 'grid' } },
  { id: 'closeup', year: 100, lat: 40.72, lon: 14.22, zoom: 14, query: { mode: 'units' } },
];

const arg = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const wanted = arg('looks')?.split(',');
const failures = [];
const BAD_LOG = /shader|webgl|glsl|compile|program/i;

/** Mean brightness (0-255) and mean channel spread of the middle half of a PNG (or a given region). */
async function measure(png, region) {
  const { width, height } = await sharp(png).metadata();
  const crop = sharp(png).extract(region ?? { left: width >> 2, top: height >> 2, width: width >> 1, height: height >> 1 });
  const { data, info } = await crop.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let luma = 0;
  let spread = 0;
  const n = info.width * info.height;
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    luma += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    spread += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return { luma: luma / n, spread: spread / n };
}

async function shoot(look, hour, name, turn) {
  const { page, net, close } = await newPage({ viewport: VIEWPORT });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && BAD_LOG.test(m.text())) errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  const q = new URLSearchParams({ year: String(look.year), lat: String(look.lat), lon: String(look.lon), zoom: String(look.zoom), still: '1', terrain_tiles: '0', spread: '0', ...look.query });
  if (hour != null) q.set('hour', String(hour));
  await page.goto(`${base}/?${q}`, { waitUntil: 'commit' });
  await mapReady(page, net, { quietMs: 2500, timeout: 120_000 });
  await page.waitForTimeout(2000);
  if (turn) {
    // Turn the dial by hand: focus it and press Page Down/Up (an hour each) until it is `turn` hours on.
    const dial = page.getByLabel(/Time of day/).first();
    await dial.focus();
    // One press per render: presses sent faster than React re-renders read a stale hour and some are lost.
    for (let i = 0; i < Math.abs(turn); i++) {
      await page.keyboard.press(turn > 0 ? 'PageUp' : 'PageDown');
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(2500);
  }
  const file = path.join(outDir, `${name}.png`);
  const png = await page.screenshot({ path: file });
  await close();
  return { ...(await measure(png, look.crop)), errors, file };
}

function check(id, ok, msg) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${msg}`);
  if (!ok) failures.push(`${id}: ${msg}`);
}

try {
  for (const look of LOOKS.filter((l) => !wanted || wanted.includes(l.id))) {
    const day = await shoot(look, DAY, `${look.id}_day`);
    const night = await shoot(look, NIGHT, `${look.id}_night`);
    const ratio = night.luma / Math.max(day.luma, 1e-6);
    console.log(`${look.id}: day luma ${day.luma.toFixed(1)} spread ${day.spread.toFixed(1)}, night luma ${night.luma.toFixed(1)}, ratio ${ratio.toFixed(2)}`);
    check(`${look.id} night darker`, ratio < NIGHT_MAX_RATIO, `night/day brightness ${ratio.toFixed(2)} (must be under ${NIGHT_MAX_RATIO})`);
    check(`${look.id} day keeps colour`, day.luma > (look.dayMinLuma ?? DAY_MIN_LUMA) && day.spread > SPREAD_MIN, `day luma ${day.luma.toFixed(1)} (over ${look.dayMinLuma ?? DAY_MIN_LUMA}), spread ${day.spread.toFixed(1)} (over ${SPREAD_MIN})`);
    const errors = [...day.errors, ...night.errors];
    check(`${look.id} no shader errors`, errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : 'console clean');
  }
  if (!wanted || wanted.includes('units')) {
    // A hand-turned dial: open at 10:30, turn 12 hours on (the dial's Page Up is an hour), the map must be darker than at the start.
    const look = LOOKS.find((l) => l.id === 'units');
    const start = await shoot(look, DAY, 'units_turn_start');
    const turned = await shoot(look, DAY, 'units_turned', 12);
    const ratio = turned.luma / Math.max(start.luma, 1e-6);
    console.log(`units dial turned +12 h: ratio ${ratio.toFixed(2)}`);
    check('units hand-turned dial darkens', ratio < NIGHT_MAX_RATIO, `turned/start brightness ${ratio.toFixed(2)} (must be under ${NIGHT_MAX_RATIO})`);
    check('units hand-turned no shader errors', turned.errors.length === 0, turned.errors.slice(0, 3).join(' | ') || 'console clean');
  }
} finally {
  fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(failures, null, 2)}\n`);
}
if (failures.length) throw new Error(`${failures.length} time-of-day check(s) failed`);
console.log('\nall checks passed');
