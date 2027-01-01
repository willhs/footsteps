// Real browser proof with shipped population/habitat data. No synthetic map data.
//   pnpm check:browser --only settlements
import fs from 'node:fs';
import path from 'node:path';
import { mapReady, typeYear } from '../browser.mjs';
import { context } from './context.mjs';

const { newPage, base, out } = context();
const { page, errors, net, close } = await newPage({ viewport: { width: 1440, height: 900 } });
const warnings = [];
page.on('console', message => {
  if (message.type() === 'error') errors.push(message.text());
  if (message.type() === 'warning' && /grid|settlement|shader/i.test(message.text())) warnings.push(message.text());
});
const results = [];
try {
  for (const scene of [
    { name: 'rome-modelled', flag: '', mode: 'units', year: '100 CE', lat: 41.9, lon: 12.5 },
    { name: 'foragers-modelled', flag: '', mode: 'units', year: '21000 BCE', lat: 32.86, lon: 35.55 },
    // Ranked spots: the Nile near Luxor, the Bay of Naples, and Ohalo II again close in.
    { name: 'nile-ranked', flag: '&close3d=0', mode: 'units', year: '0 CE', lat: 25.7, lon: 32.65, zoom: 9 },
    { name: 'naples-ranked', flag: '&close3d=0', mode: 'units', year: '1000 CE', lat: 40.8, lon: 14.3, zoom: 9 },
    { name: 'ohalo-ranked', flag: '&close3d=0', mode: 'units', year: '21000 BCE', lat: 32.86, lon: 35.55, zoom: 9 },
    { name: 'grid-unchanged', flag: '', mode: 'grid', year: '100 CE', lat: 41.9, lon: 12.5 },
  ]) {
    const startErrors = errors.length;
    await page.goto(`${base}/?mode=${scene.mode}&lat=${scene.lat}&lon=${scene.lon}&zoom=${scene.zoom ?? 7}${scene.flag}`);
    await typeYear(page, scene.year);
    if (!(await mapReady(page, net))) throw new Error(`${scene.name}: the map never came in`);
    await page.waitForTimeout(6000);
    const expectedLabel = scene.mode === 'units';
    // "How we know this" explains the settlement model only while it is drawn.
    await page.getByTestId('controls-how').click();
    const text = await page.getByTestId('how-we-know').textContent();
    await page.getByTestId('controls-how').click();
    const canvas = await page.locator('canvas').count();
    if (!canvas) throw new Error(`${scene.name}: no canvas`);
    if (text.includes('Sizes of bands, camps and villages') !== expectedLabel) throw new Error(`${scene.name}: incorrect settlement-model line`);
    if (!text.includes('The rule is modelled, the spot imagined')) throw new Error(`${scene.name}: missing the placement line (modelled rule, imagined spot)`);
    const screenshot = path.join(out, `${scene.name}.png`);
    await page.screenshot({ path: screenshot });
    results.push({ scene: scene.name, text, canvas, screenshot, errors: errors.slice(startErrors) });
  }
} finally {
  fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify({ results, errors, warnings }, null, 2));
  await close();
}
if (errors.length || warnings.length) throw new Error(`Browser reported ${errors.length} errors and ${warnings.length} relevant warnings; see browser.json`);
console.log(`Captured ${results.length} real-data scenes with no browser errors`);
