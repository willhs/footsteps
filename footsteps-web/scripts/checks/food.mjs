// Real local habitat/population and generated food export; no substituted API responses.
//   pnpm check:browser --only food
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { typeYear } from '../browser.mjs';
import { flagQuery } from '../flag-query.mjs';
import { context } from './context.mjs';
const { newPage, base, out, NotRun } = context();
if (!(await fetch(`${base}/food/food.json`)).ok) throw new NotRun('no food table (public/food/food.json) on this site: pass --data-from or --base');
const { page, close } = await newPage({ viewport: { width: 1440, height: 1100 } });
const results = [];
const requests = [];
page.on('request', (r) => { if (r.url().includes('/food/')) requests.push(r.url()); });
try {
  for (const scene of [
    { name: 'levant', lat: 33, lon: 36, year: '8000 BCE', expected: /wheat.*barley.*goat/i, mode: 'units' },
    { name: 'mexico', lat: 18, lon: -99, year: '3000 BCE', expected: /maize/i, mode: 'grid' },
    { name: 'europe', lat: 47, lon: 8, year: '20000 BCE', expected: /reindeer|horse|bison|grass seeds|berries|roots/i, mode: 'units' },
    { name: 'default', /* food off */ lat: 33, lon: 36, year: '8000 BCE', mode: 'units' },
  ]) {
    requests.length = 0;
    await page.goto(`${base}/?lat=${scene.lat}&lon=${scene.lon}&zoom=5&mode=${scene.mode}&close3d=0&${new URLSearchParams(flagQuery('food', scene.name !== 'default'))}`);
    await typeYear(page, scene.year);
    await page.mouse.move(720, 550);
    const card = page.getByRole('tooltip');
    await card.waitFor();
    if (scene.expected) {
      const food = card.locator('[data-row="food"]');
      await food.waitFor({ timeout: 30000 });
      assert.match(await food.innerText(), scene.expected);
      const how = await food.getAttribute('title');
      assert.match(how, /not a measured diet/);
      assert.match(how, /modelled/);
    } else {
      await card.locator('[data-row]').first().waitFor();
      assert.equal(await card.locator('[data-row="food"]').count(), 0);
      assert.equal(requests.length, 0);
    }
    // The people line needs the year's whole grid snapshot, groups included: minutes on a busy machine.
    await card.getByText(/people|person|No one/).first().waitFor({ timeout: 300000 });
    const text = await card.innerText();
    await page.screenshot({ path: path.join(out, `${scene.name}.png`) });
    results.push({ scene: scene.name, text, foodRequests: [...requests] });
  }
} finally {
  fs.writeFileSync(path.join(out, 'food-browser.json'), JSON.stringify(results, null, 2));
  await close();
}
