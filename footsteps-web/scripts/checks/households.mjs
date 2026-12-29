// Real browser proof for households + the hover-only regional tint (the settlement model). Real data.
//   pnpm check:browser --only households      (ONLY=name filters scenes; --data-from URL for data this machine lacks)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { typeYear } from '../browser.mjs';
import { context } from './context.mjs';

const { newPage, base, out } = context();
// On a busy machine the page can take well over Playwright's 30 s default to answer a click, fill or screenshot.
const { page, errors, close } = await newPage({ viewport: { width: 1440, height: 900 }, timeout: 150000 });
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function fps(ms = 3000) {
  return page.evaluate((span) => new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    const tick = (t) => { frames++; if (t - t0 < span) requestAnimationFrame(tick); else resolve(Math.round((frames * 1000) / (t - t0))); };
    requestAnimationFrame(tick);
  }), ms);
}

const results = [];
// Forager band before 10,000 BCE (Natufian Levant at 11,000 BCE, the densest modelled block) and a 1500 CE village
// (the Nile near Luxor), flat and in close-up 3D, at street zoom (12.6: people just full) and close (15.5: households apart).
const FORAGER = { year: '11000 BCE', lat: 33.7603, lon: 35.7348 }; // centred on one band seen at zoom 12.6 from (33.75, 35.75)
const VILLAGE = { year: '1500 CE', lat: 25.656, lon: 32.677 };
const scenes = [
  ...[['street', 12.6], ['close', 15.5]].flatMap(([zoomName, zoom]) => [
    { name: `forager-${zoomName}-flat`, ...FORAGER, zoom, q: '&close3d=0' },
    { name: `forager-${zoomName}-3d`, ...FORAGER, zoom, q: '' },
    { name: `village-${zoomName}-flat`, ...VILLAGE, zoom, q: '&close3d=0' },
    { name: `village-${zoomName}-3d`, ...VILLAGE, zoom, q: '' },
  ]),
  // Wider, where the regional tint is readable.
  { name: 'forager-region', ...FORAGER, zoom: 9, q: '&close3d=0', hover: true },
  { name: 'village-region', year: '1500 CE', lat: 39.0, lon: 33.0, zoom: 9, q: '&close3d=0', hover: true },
].filter((scene) => !process.env.ONLY || scene.name.includes(process.env.ONLY));
try {
  for (const scene of scenes) {
    const label = scene.name;
    const start = errors.length;
    await page.goto(`${base}/?mode=units&lat=${scene.lat}&lon=${scene.lon}&zoom=${scene.zoom}${scene.q}`);
    await typeYear(page, scene.year);
    // The year's groups are in once the map's count is above zero; "no loading status" was true before they were.
    await page.waitForFunction(() => Number(document.querySelector('[data-marks]')?.dataset.marks) > 0, undefined, { timeout: 300000 });
    await page.waitForTimeout(8000);
    // "How we know this" says how households are set, only while they are drawn.
    await page.getByTestId('controls-how').click();
    const saysHouseholds = (await page.getByTestId('claim-imagined').textContent()).includes('Households: about 4');
    await page.getByTestId('controls-how').click();
    if (scene.hover) {
      await page.mouse.move(720, 450);
      await page.mouse.move(724, 452);
      await page.getByRole('tooltip').getByText(/Regional group/).waitFor();
    }
    const card = await page.locator('[role="tooltip"]').allInnerTexts();
    const regionLine = card.find((t) => /Regional group/.test(t))?.match(/.*Regional group.*/)[0] ?? null;
    const shot = path.join(out, `${label}.png`);
    await page.screenshot({ path: shot });
    const rate = scene.hover ? null : await fps();
    assert.equal(saysHouseholds, true, `${label}: households are explained only when drawn`);
    results.push({ scene: label, regionLine, saysHouseholds, fps: rate, errors: errors.slice(start), shot });
  }
} finally {
  fs.writeFileSync(path.join(out, 'households.json'), JSON.stringify({ results, errors }, null, 2));
  await close();
}
console.log(JSON.stringify(results.map(({ scene, regionLine, saysHouseholds, fps }) => ({ scene, regionLine, saysHouseholds, fps })), null, 1));
if (errors.length) throw new Error(`Browser reported ${errors.length} errors; see households.json`);
