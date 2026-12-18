// Screenshots of a deployed footsteps site in headless Chromium with software WebGL (SwiftShader), for checking a PR preview
// from a machine with no GPU. Run by .github/workflows/preview-shots.yml; scenes come from .github/shots/scenes.json.
// node shoot.mjs <scenes.json> <out dir>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const [scenesFile, out] = process.argv.slice(2);
const { scenes } = JSON.parse(fs.readFileSync(scenesFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const report = [];
for (const s of scenes) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const url = `${s.base}/?mode=units&year=${s.year}&lat=${s.lat}&lon=${s.lon}&zoom=${s.zoom}${s.q ?? ''}`;
  const t0 = Date.now();
  await page.goto(url);
  let loaded = true;
  try {
    await page.waitForFunction(() => /Groups, whole map\s+[1-9]/i.test(document.body.innerText), undefined, { timeout: 240000 });
  } catch { loaded = false; }
  await page.waitForTimeout(s.settle ?? 15000);
  const webgl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'webgl2';
  });
  const fps = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const t0 = performance.now();
    const tick = (t) => { n++; if (t - t0 < 3000) requestAnimationFrame(tick); else resolve(Math.round((n * 1000) / (t - t0))); };
    requestAnimationFrame(tick);
  }));
  await page.screenshot({ path: path.join(out, `${s.name}.png`) });
  // A second frame a few seconds later shows whether people moved.
  if (s.twice) {
    await page.waitForTimeout(6000);
    await page.screenshot({ path: path.join(out, `${s.name}-later.png`) });
  }
  let card = null;
  if (s.hover) {
    for (const [x, y] of s.hover) {
      await page.mouse.move(x, y);
      await page.waitForTimeout(1500);
      const tips = await page.locator('[role="tooltip"]').allInnerTexts();
      if (tips.length) { card = tips.join('\n'); await page.screenshot({ path: path.join(out, `${s.name}-card.png`) }); break; }
    }
  }
  report.push({ name: s.name, url, loaded, seconds: Math.round((Date.now() - t0) / 1000), webgl, fps, card, errors: errors.slice(0, 10) });
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
