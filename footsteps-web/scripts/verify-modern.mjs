// Real browser proof for the modern people images (research 0021, task 0020): Lagos, the Pearl River Delta and Phoenix at
// 2025, and the readout's label at 1960 (rough) and 2000 (none). Production data is proxied; with GRID=<dir>, people images,
// land use and habitat use are served from that local folder (e.g. ../data/tiles), so new images can be seen before publishing.
// node scripts/verify-modern.mjs http://localhost:4444 /absolute/evidence/path [prefix]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [base, out, prefix = 'after'] = process.argv.slice(2);
if (!base || !out) throw new Error('Expected base URL and evidence directory');
fs.mkdirSync(out, { recursive: true });
const local = process.env.GRID ? path.resolve(process.env.GRID) : null;
const browser = await chromium.launch({ channel: 'chrome', headless: !process.env.HEADED,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
const served = [];
await page.route(/\/(grid|habitat|fauna|food|pmtiles|terrain|evidence|prehistory)\//, async (route) => {
  const url = new URL(route.request().url());
  const file = local && url.pathname.match(/^\/(grid\/(?:humans|landuse)_(?:19[5-9]0|20[0-2][05])\.(?:webp|png)|habitat\/use_(?:19[5-9]0|20[0-2][05])\.webp)$/);
  if (file && fs.existsSync(path.join(local, file[1]))) {
    served.push(file[1]);
    return route.fulfill({ body: fs.readFileSync(path.join(local, file[1])), contentType: file[1].endsWith('png') ? 'image/png' : 'image/webp' });
  }
  await route.fulfill({ response: await route.fetch({ url: `https://footsteps.willhs.me${url.pathname}${url.search}` }) });
});

const scenes = [
  { name: 'lagos-2025', year: '2025', lat: 6.52, lon: 3.38, zoom: 8 },
  { name: 'pearl-river-delta-2025', year: '2025', lat: 22.7, lon: 113.8, zoom: 7.5 },
  { name: 'phoenix-2025', year: '2025', lat: 33.45, lon: -112.07, zoom: 8 },
  { name: 'world-2025', year: '2025', lat: 20, lon: 20, zoom: 2 },
  { name: 'readout-1960', year: '1960', lat: 20, lon: 20, zoom: 2 },
  { name: 'readout-2000', year: '2000', lat: 20, lon: 20, zoom: 2 },
].filter((scene) => !process.env.ONLY || scene.name.includes(process.env.ONLY));
const report = [];
try {
  for (const scene of scenes) {
    const start = errors.length;
    await page.goto(`${base}/?mode=${process.env.MODE ?? 'grid'}&lat=${scene.lat}&lon=${scene.lon}&zoom=${scene.zoom}`);
    await page.getByTestId('year-label').click();
    await page.getByTestId('year-input').fill(scene.year);
    await page.getByTestId('year-input').press('Enter');
    await page.waitForFunction(() => !document.querySelector('[role="status"]'), undefined, { timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(6000);
    const file = path.join(out, `${prefix}-${scene.name}.png`);
    await page.screenshot({ path: file });
    const readout = await page.evaluate(() => document.body.innerText.match(/years ago[^\n]*\n?[^\n]*/)?.[0] ?? '');
    report.push({ scene: scene.name, file, readout, errors: errors.slice(start) });
  }
} finally {
  fs.writeFileSync(path.join(out, `${prefix}-report.json`), JSON.stringify({ served: [...new Set(served)], report }, null, 2));
  await browser.close();
}
console.log(JSON.stringify({ served: [...new Set(served)].length, scenes: report.length, errors: report.flatMap((r) => r.errors).length }));
