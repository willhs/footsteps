// Real GPU terrain screenshots and scrub proof.
//   pnpm check:browser --only terrain      (--data-from URL for data this machine lacks; BASELINE_ORIGIN=URL also compares a scrub with that site)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { mapReady } from '../browser.mjs';
import { context } from './context.mjs';

const { newPage, base, out } = context();
const { page, errors, net, close } = await newPage({ viewport: { width: 1440, height: 900 } });
const navigationErrors = [];
let navigating = false;
const demRequests = [];
const failedRequests = [];
page.on('requestfailed', (r) => failedRequests.push({ url: r.url(), failure: r.failure() }));
const logs = [];
// A hydration mismatch (prod: React error #418, dev: "Hydration failed") is a real error: page errors are already kept.
page.on('console', (m) => {
  logs.push(m.text());
  if (m.type() === 'error') {
    if (navigating && /^TypeError: Failed to fetch/.test(m.text())) navigationErrors.push(m.text());
    else { errors.push(m.text()); console.error(m.text()); }
  }
});
const goto = page.goto.bind(page);
page.goto = async (...args) => {
  navigating = true;
  try { return await goto(...args); } finally { navigating = false; }
};
page.on('request', (r) => { if (r.url().includes('/terrarium/')) demRequests.push(r.url()); });
async function year(value) {
  const input = page.getByTestId('year-input');
  if (!(await input.isVisible())) await page.getByTestId('year-label').click();
  await input.fill(value < 0 ? `${-value} BCE` : `${value} CE`);
  await input.press('Enter');
  const want = `${Math.abs(value)}${value < 0 ? 'BCE' : 'CE'}`;
  // A typed year slides into place (components/ui/TimeBar.tsx GLIDE_MS): wait for the label to arrive before judging it.
  await page.waitForFunction((text) => document.querySelector('[data-testid="year-label"]')?.textContent.replace(/[,\s]/g, '') === text,
    want, { timeout: 10000 }).catch(() => {});
  assert.equal((await page.getByTestId('year-label').textContent()).replace(/[,\s]/g, ''), want, 'Year edit did not reach the map');
  await page.waitForTimeout(2500);
}
async function settle() {
  await mapReady(page, net, { timeout: 20000 });
  await page.waitForTimeout(2000);
}
async function scrub(action = async () => {
  for (const t of [1400, 1500, 1600, 1500, 1400, 1500]) await year(t);
}) {
  await page.evaluate(() => {
    window.terrainFrames = [];
    window.terrainRunning = true;
    const tick = (t) => { window.terrainFrames.push(t); if (window.terrainRunning) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await action();
  return page.evaluate(() => {
    window.terrainRunning = false;
    const f = window.terrainFrames;
    const gaps = f.slice(1).map((t, i) => t - f[i]).sort((a, b) => a - b);
    return { fps: 1000 * (f.length - 1) / (f.at(-1) - f[0]), p95Ms: gaps[Math.floor(gaps.length * 0.95)] };
  });
}
async function oldBarScrub(origin) {
  await page.goto(`${origin}/?lat=50.3&lon=-1.5&zoom=8&bar=old`);
  await settle();
  const slider = page.getByRole('slider', { name: 'Time', exact: true });
  await slider.focus();
  await slider.press('End');
  await settle();
  const years = [];
  const timing = await scrub(async () => {
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) {
      await slider.press(key);
      years.push(await slider.getAttribute('aria-valuenow'));
      await page.waitForTimeout(2500);
    }
  });
  return { ...timing, years };
}
const results = { scenes: [], errors, navigationErrors, logs, demRequests, failedRequests, site: base };
try {
  for (const time of [-20000, 1500]) {
    for (const zoom of [6, 8, 10]) {
      await page.goto(`${base}/?lat=43.5&lon=6.8&zoom=${zoom}`);
      await settle();
      await year(time);
      await settle();
      const shot = `${time}-zoom-${zoom}.png`;
      await page.screenshot({ path: path.join(out, shot) });
      results.scenes.push({ time, zoom, shot });
      console.log('captured', time, zoom);
    }
  }
  await page.goto(`${base}/?lat=50.3&lon=-1.5&zoom=8`);
  await settle();
  await year(-10000);
  await settle();
  await page.screenshot({ path: path.join(out, 'shelf--10000.png') });
  await year(1500);
  await settle();
  // Shelf at the LGM, same coordinates at a recent era: sea must remain flat.
  for (const time of [-20000, 1500]) {
    await page.goto(`${base}/?lat=50.3&lon=-1.5&zoom=8`);
    await settle();
    await year(time);
    await settle();
    await page.screenshot({ path: path.join(out, `shelf-${time}.png`) });
  }
  const before = demRequests.length;
  results.scrub = await scrub();
  results.scrub.additionalDemRequests = demRequests.length - before;
  assert.equal(results.scrub.additionalDemRequests, 0, 'Scrubbing reloaded elevation');
  for (const mode of ['units', 'grid']) {
    await page.goto(`${base}/?lat=43.5&lon=6.8&zoom=8&mode=${mode}`);
    await settle();
    await year(1500);
    await settle();
    await page.screenshot({ path: path.join(out, `mode-${mode}.png`) });
  }
  await page.goto(`${base}/?lat=43.5&lon=6.8&zoom=6`);
  await settle();
  await year(1500);
  await page.getByRole('button', { name: 'Globe view', exact: true }).click();
  await settle();
  await page.screenshot({ path: path.join(out, 'globe.png') });
  const worldBefore = demRequests.length;
  await page.goto(`${base}/?zoom=2`);
  await settle();
  assert.equal(demRequests.length - worldBefore, 0, 'World view requested DEM tiles');
  results.worldDemRequests = 0;
  if (process.env.BASELINE_ORIGIN) {
    results.comparableScrub = await oldBarScrub(base);
    results.baselineScrub = await oldBarScrub(process.env.BASELINE_ORIGIN);
    assert.deepEqual(results.comparableScrub.years, results.baselineScrub.years, 'Baseline scrub years differ');
  }
  assert.ok(demRequests.length > 0, 'No elevation tiles requested');
  assert.ok(navigationErrors.length <= failedRequests.filter(r => r.failure?.errorText === 'net::ERR_ABORTED').length,
    'Navigation fetch error without an aborted request');
  assert.deepEqual(errors, [], 'Browser errors');
} finally {
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  await close();
}
