// The hover card's language line, on real data: the real atlas, from the site at --base or --data-from, or served by
// deploy/budgie/api/day_api.py and passed as --api (nothing is substituted).
//   DAY_DB=/tmp/days.db poetry run python deploy/budgie/api/day_api.py        # :8000
//   pnpm check:browser --only languages --api http://127.0.0.1:8000
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { typeYear } from '../browser.mjs';
import { context } from './context.mjs';
const { newPage, base, api, out } = context();
const { page, close } = await newPage({ viewport: { width: 1440, height: 1100 } });
const calls = [];
await page.route('**/api/anthropology*', async (route) => {
  const url = new URL(route.request().url());
  calls.push(url.search);
  if (!api) return route.continue();
  const res = await fetch(`${api}${url.pathname}${url.search}`);
  await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
});
const results = [];
try {
  for (const scene of [
    // The Mixtec cell (Oaxaca), 15-20 N 100-95 W.
    { name: 'oaxaca-1500', lat: 17.5, lon: -97.5, year: '1500', expected: /^Languages: Otomanguean/m },
    { name: 'oaxaca-1900', lat: 17.5, lon: -97.5, year: '1900', expected: /^Languages: Otomanguean/m },
    { name: 'oaxaca-3000bce', lat: 17.5, lon: -97.5, year: '3000 BCE', expected: null },
    { name: 'oaxaca-1400', lat: 17.5, lon: -97.5, year: '1400', expected: null },
    { name: 'lagos-1500', lat: 7.5, lon: 3.5, year: '1500', expected: /^Languages: Atlantic-Congo/m },
  ]) {
    calls.length = 0;
    await page.goto(`${base}/?lat=${scene.lat}&lon=${scene.lon}&zoom=5&mode=units&close3d=0`);
    await typeYear(page, scene.year);
    await page.mouse.move(720, 550);
    const card = page.getByRole('tooltip');
    await card.waitFor();
    await card.locator('[data-row]').first().waitFor();
    await card.getByText(/people|person|No one/).first().waitFor({ timeout: 60000 });
    if (scene.expected) {
      const row = card.locator('[data-row="languages"]');
      await row.waitFor({ timeout: 15000 });
      assert.match(await row.innerText(), scene.expected);
      assert.match(await row.getAttribute('title'), /recorded about 1500/);
      assert.ok(calls.every((c) => c.includes('fill=0')), `every atlas call skips the model: ${calls}`);
    } else {
      await page.waitForTimeout(1500); // long enough for a request to have come back
      assert.equal(await card.locator('[data-row="languages"]').count(), 0);
      assert.equal(calls.length, 0, `no atlas request before 1500: ${calls}`);
    }
    await page.screenshot({ path: path.join(out, `${scene.name}.png`) });
    results.push({ scene: scene.name, text: await card.innerText(), atlasCalls: [...calls] });
  }
} finally {
  fs.writeFileSync(path.join(out, 'languages-browser.json'), JSON.stringify(results, null, 2));
  await close();
}
