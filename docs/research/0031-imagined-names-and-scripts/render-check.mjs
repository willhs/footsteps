// What a browser draws: every spelling rule's fixed name (rules.tsv) twice, once in the system's fonts only and once with
// the Noto family loaded from Google Fonts with `text=` (only those glyphs). Counts .notdef boxes ("tofu") per cell by
// comparing each character's drawn width and pixels against a known-unassigned code point, and screenshots the table.
// Then, so a system font cannot stand in for the web font: every glyph each rule can produce, drawn with its subset, and Chromium
// asked (CDP CSS.getPlatformFontsForNode) how many glyphs came from the web font and how many from the system (coverage.tsv).
// Run after names.mjs: NAMES_RAW=<dir> node docs/research/0031-imagined-names-and-scripts/render-check.mjs <out-dir>
// Needs Playwright's Chromium (footsteps-web dev dependency).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_FOR_SCRIPT, ruleGlyphs, spellIn, TABLE } from './scripts.mjs';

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

// Coverage: one node per script holding every reachable glyph (spaces left out), loaded through its own text= subset.
const reachable = Object.entries(ruleGlyphs()).map(([iso, g]) => [iso, [...g].filter((c) => c.trim()).join('')]);
// A vowel sign or virama with no letter before it is drawn with a dotted circle no rule ever writes: put each on the script's "ka".
const ka = [{ onset: [{ ipa: 'k', base: 'k' }], v: { ipa: 'a', base: 'a' }, coda: [] }];
const text = (iso, g) => [...g].map((c) => (/\p{M}/u.test(c) ? [...spellIn(TABLE.find((r) => r.iso === iso && r.spell), ka, 'person')][0] + c : c)).join('');
await page.setContent(
  `<!doctype html><meta charset="utf-8">${reachable.map(([iso, g]) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${FONT_FOR_SCRIPT[iso].replace(/ /g, '+')}&text=${encodeURIComponent(g)}">`).join('')}
${reachable.map(([iso, g]) => `<div id="${iso}" style="font:20px '${FONT_FOR_SCRIPT[iso]}'">${text(iso, g)}</div>`).join('')}`,
  { waitUntil: 'networkidle' },
);
await page.evaluate(() => document.fonts.ready);
const cdp = await page.context().newCDPSession(page);
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');
const { root } = await cdp.send('DOM.getDocument');
const coverage = ['script\tfamily\treachable\tweb_font_glyphs\tsystem_glyphs'];
for (const [iso] of reachable) {
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${iso}` });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  const sum = (custom) => fonts.filter((f) => f.isCustomFont === custom).reduce((a, f) => a + f.glyphCount, 0);
  const n = [...reachable.find((r) => r[0] === iso)[1]].length;
  coverage.push(`${iso}\t${FONT_FOR_SCRIPT[iso]}\t${n}\t${sum(true)}\t${sum(false)}`);
}
writeFileSync(join(out, 'coverage.tsv'), coverage.join('\n') + '\n');
console.log(coverage.join('\n'));
await browser.close();
const lines = ['rule\tscript\tchars\tsystem_boxes\tweb_boxes', ...result.map((r) => `${r.rule}\t${r.script}\t${r.system.chars}\t${r.system.boxes}\t${r.web.boxes}`)];
writeFileSync(join(out, 'render-check.tsv'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
console.log(`families: ${families.length}; screenshot: ${join(out, 'render-check.png')}`);
