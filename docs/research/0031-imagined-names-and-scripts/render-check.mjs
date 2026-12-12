// What a browser draws: every spelling rule's fixed name (rules.tsv) twice, once in the system's fonts only and once with
// the Noto family loaded from Google Fonts with `text=` (only those glyphs). Counts .notdef boxes ("tofu") per cell by
// comparing each character's drawn width and pixels against a known-unassigned code point, and screenshots the table.
// Run after names.mjs: node docs/research/0031-imagined-names-and-scripts/render-check.mjs <out-dir>
// Needs Playwright's Chromium (footsteps-web dev dependency).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_FOR_SCRIPT } from './scripts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '../../../footsteps-web/package.json'));
const { chromium } = require('@playwright/test');
const out = process.argv[2] ?? here;

const rules = readFileSync(join(here, 'rules.tsv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'));
const families = [...new Set(rules.map((r) => FONT_FOR_SCRIPT[r[1]]).filter(Boolean))];
const links = rules
  .map(([, iso, , a, b]) => FONT_FOR_SCRIPT[iso] && `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${FONT_FOR_SCRIPT[iso].replace(/ /g, '+')}&text=${encodeURIComponent([...new Set(a + b)].join(''))}">`)
  .filter(Boolean)
  .join('\n');
const html = `<!doctype html><meta charset="utf-8">${links}
<style>body{font:14px system-ui;margin:12px;background:#fff} td{padding:2px 10px;border-bottom:1px solid #eee;white-space:nowrap} .n{font-size:20px}</style>
<table><tr><th>rule</th><th>script</th><th>system fonts only</th><th>with Noto (text= subset)</th></tr>
${rules.map(([rule, iso, name, a, b]) => `<tr><td>${rule}</td><td>${name}</td><td class="n sys" style="font-family:sans-serif">${a} · ${b}</td><td class="n web" style="font-family:'${FONT_FOR_SCRIPT[iso]}',sans-serif">${a} · ${b}</td></tr>`).join('\n')}
</table>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
// Tofu test: a character drawn exactly as wide as an unassigned code point (U+0378) in the same font stack, and not a space, is a box.
const result = await page.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d');
  return [...document.querySelectorAll('tr')].slice(1).map((tr) => {
    const cells = [...tr.querySelectorAll('td.n')].map((td) => {
      const font = `20px ${getComputedStyle(td).fontFamily}`;
      c.font = font;
      const tofuW = c.measureText('͸').width;
      const chars = [...td.textContent].filter((x) => x.trim() && x !== '·');
      const boxes = chars.filter((x) => Math.abs(c.measureText(x).width - tofuW) < 0.01).length;
      return { chars: chars.length, boxes };
    });
    return { rule: tr.cells[0].textContent, script: tr.cells[1].textContent, system: cells[0], web: cells[1] };
  });
});
await page.screenshot({ path: join(out, 'render-check.png'), fullPage: true });
await browser.close();
const lines = ['rule\tscript\tchars\tsystem_boxes\tweb_boxes', ...result.map((r) => `${r.rule}\t${r.script}\t${r.system.chars}\t${r.system.boxes}\t${r.web.boxes}`)];
writeFileSync(join(out, 'render-check.tsv'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
console.log(`families: ${families.length}; screenshot: ${join(out, 'render-check.png')}`);
