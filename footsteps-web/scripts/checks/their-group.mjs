// Real-data browser proof of the person card's "their group" block (?theirgroup=1): for each of three example places, open
// the person the left column features, then record the block's words and a screenshot. Fails if a scene shows no block, or
// if the block shows with the flag left off.
//   pnpm check:browser --only their-group
import fs from 'node:fs';
import path from 'node:path';
import { flagQuery } from '../flag-query.mjs';
import { context } from './context.mjs';

const { newPage, base, out } = context();
const SCENES = [
  { name: 'foragers-southern-africa', query: 'year=1000&lat=-18.458&lon=16.875&zoom=13' },
  { name: 'farmers-yellow-river', query: 'year=-3000&lat=34.8&lon=113&zoom=13' },
  { name: 'herders-east-africa', query: 'year=1000&lat=1.542&lon=34.542&zoom=13' },
];
const results = [];

async function open(scene, on, viewport) {
  const { page, errors } = await newPage({ viewport });
  await page.goto(`${base}/?${scene.query}&hover=0&still=1&${new URLSearchParams(flagQuery('theirgroup', on))}`, { timeout: 180000, waitUntil: 'domcontentloaded' });
  const featured = page.getByTestId('featured-person');
  await featured.waitFor({ timeout: 240000 });
  await page.waitForTimeout(6000);
  // The whole card is a button stretched under its content: click its top corner, clear of the figure.
  await featured.click({ position: { x: 8, y: 8 } });
  await page.getByRole('region', { name: 'What we know here' }).waitFor();
  return { page, errors };
}

try {
  for (const scene of SCENES) {
    for (const [size, viewport] of [['desktop', { width: 1440, height: 1100 }], ['phone', { width: 390, height: 844 }]]) {
      if (size === 'phone' && scene !== SCENES[0]) continue;
      const { page, errors } = await open(scene, true, viewport);
      const block = page.getByTestId('their-group');
      const shown = await block.waitFor({ timeout: 30000 }).then(() => true, () => false);
      await page.waitForTimeout(3000);
      const card = await page.getByRole('region', { name: 'What we know here' }).innerText();
      if (shown) await block.scrollIntoViewIfNeeded();
      const file = path.join(out, `${scene.name}-${size}.png`);
      await page.screenshot({ path: file });
      results.push({ scene: scene.name, size, query: `${scene.query}&theirgroup=1`, block: shown ? await block.innerText() : null, card, errors, file });
      await page.context().close();
    }
  }
  const { page, errors } = await open(SCENES[0], false, { width: 1440, height: 900 });
  await page.waitForTimeout(5000);
  results.push({ scene: SCENES[0].name, flag: 'off', blocks: await page.getByTestId('their-group').count(), errors });
  await page.context().close();
} finally {
  fs.writeFileSync(path.join(out, 'their-group.json'), `${JSON.stringify(results, null, 2)}\n`);
}
for (const r of results) console.log(r.scene, r.size ?? `flag ${r.flag}`, '\n', r.flag ? `blocks: ${r.blocks}` : r.block, r.errors.length ? r.errors : '');
if (results.some((r) => (r.flag ? r.blocks !== 0 : !r.block))) throw new Error('a "their group" block is missing, or shows with the flag off');
