// The same imagined name in every script, drawn by a real browser with the shipped fonts, and checked for missing-glyph
// boxes (docs/ops/name-scripts.md). It runs lib/scripts.ts and lib/scriptFonts.ts themselves in the page; no server or
// build is needed.
//
//   node scripts/script-sheet.mjs <out-dir> [person village]      # BROWSERS=chromium,firefox,webkit
//
// BLOCK_FONTS=1 fails every font download instead and shows what a visitor would then see in each script: the signs
// from a system font, or the romanised name. Look at that sheet: there must be no boxes on it.
//
// Writes <out-dir>/script-sheet-<browser>.png and fails (exit 1) if a script falls back to the romanised name, any
// character of any font subset draws as a box, a font is fetched before it is needed, or (Chromium, which can say) a sign
// came from a system font instead of the shipped one.
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const [out, person = 'Karishum', village = 'Talone'] = process.argv.slice(2);
if (!out) throw new Error('usage: node scripts/script-sheet.mjs <out-dir> [person village]');
mkdirSync(out, { recursive: true });

const ORIGIN = 'http://script-sheet.test';
const blocked = Boolean(process.env.BLOCK_FONTS);
const read = (file) => readFileSync(join(web, file));
const json = (file) => ({ __esModule: true, default: JSON.parse(read(file)) });
const compile = (file) =>
  ts.transpileModule(read(file).toString(), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;

// The page's own little module loader: each file is a function of (require, module, exports).
const MODULES = { './scripts': 'lib/scripts.ts', './scriptFonts': 'lib/scriptFonts.ts' };
const DATA = { './scriptGlyphs.json': json('lib/scriptGlyphs.json') };
// The scripts' names, from the name generator's table of which script was used where.
const { rows } = JSON.parse(read('public/names/sounds.json'));
const library = `
  const DATA = ${JSON.stringify(DATA)};
  const FACTORIES = { ${Object.entries(MODULES)
    .map(([name, file]) => `'${name}': (require, module, exports) => {\n${compile(file)}\n}`)
    .join(',\n')} };
  const loaded = {};
  window.require = (name) => {
    if (DATA[name]) return DATA[name];
    if (!loaded[name]) { const module = { exports: {} }; loaded[name] = module.exports; FACTORIES[name](window.require, module, module.exports); }
    return loaded[name];
  };`;

const HTML = `<!doctype html><meta charset="utf-8"><title>Names in every script</title>
<style>
  body { font: 13px system-ui; margin: 16px; background: #fff; color: #111 }
  h1 { font-size: 16px; margin: 0 0 8px } td, th { padding: 3px 12px; border-bottom: 1px solid #e5e5e5; white-space: nowrap; text-align: left }
  .sign { font-size: 24px; min-width: 130px } .bad { color: #c00; font-weight: 700 }
</style>
<h1></h1>
<table><thead><tr><th>code</th><th>script</th><th>person</th><th>village</th><th>drawn</th></tr></thead><tbody></tbody></table>`;

async function run(name, type) {
  const browser = await type.launch();
  const page = await browser.newPage({ viewport: { width: 760, height: 900 } });
  const fetched = [];
  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
    fetched.push(pathname);
    if (blocked && pathname.endsWith('.woff2')) return route.abort();
    return route.fulfill({ contentType: 'font/woff2', body: read(`public${pathname}`) });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: library });
  const problems = [];

  // Fonts are fetched only when asked for, one script at a time.
  await page.evaluate(async () => {
    const { spell } = window.require('./scripts');
    const { loadScriptForm } = window.require('./scriptFonts');
    await loadScriptForm({ romanised: 'Ek', script: 'Runr', inScript: spell('Runr', 'Ek', 'person') });
  });
  if (fetched.join() !== '/fonts/scripts/Runr.woff2') problems.push(`asking for runes fetched: ${fetched.join() || 'nothing'}`);

  const results = await page.evaluate(
    async ({ person, village, engine, blocked, rows }) => {
      const { spell, ROW_SCRIPTS, SCRIPT_TABLES } = window.require('./scripts');
      const { loadScriptForm, canRender, scriptFontStack } = window.require('./scriptFonts');
      const manifest = await (await fetch('/fonts/scripts/manifest.json')).json();
      const title = blocked ? ' · font downloads blocked' : '';
      document.querySelector('h1').textContent =
        `${person} (person) and ${village} (village) in every script · ${engine}${title}`;
      const context = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }).getContext('2d', {
        willReadFrequently: true,
      });
      const results = [];
      for (const code of ['Latn', ...Object.keys(SCRIPT_TABLES)]) {
        const scriptName = rows.find((r) => ROW_SCRIPTS[r.id] === code)?.name ?? code;
        let lines = [spell(code, person, 'person'), spell(code, village, 'village')];
        let fellBack = false;
        let boxes = [];
        if (code !== 'Latn') {
          const shown = [];
          for (const inScript of lines) shown.push(await loadScriptForm({ romanised: person, script: code, inScript }));
          fellBack = shown.some((line, i) => line !== lines[i]);
          if (blocked) lines = shown.map((line, i) => line ?? [person, village][i]);
          // Not only these two names: every character any name could put in this script.
          else boxes = [...manifest[code].chars].filter((char) => !canRender(char, code, context));
        }
        const row = document.querySelector('tbody').insertRow();
        const failed = blocked ? false : fellBack || boxes.length > 0;
        const good = blocked && code !== 'Latn' ? (fellBack ? 'romanised' : 'system font') : 'ok';
        const cells = [code, scriptName, lines[0], lines[1], failed ? `FAIL (${boxes.length} boxes)` : good];
        cells.forEach((text, i) => {
          const cell = row.insertCell();
          cell.textContent = text;
          if (i === 2 || i === 3) {
            cell.className = 'sign';
            cell.id = `${code}-${i}`;
            if (code !== 'Latn') cell.style.fontFamily = scriptFontStack(code);
          }
        });
        if (failed) row.cells[4].className = 'bad';
        results.push({ code, fellBack, boxes: boxes.length, chars: blocked ? 0 : (manifest[code]?.chars.length ?? 0) });
      }
      await document.fonts.ready;
      // The test itself must be able to fail: code points no font has, below and above U+FFFF.
      const unassigned = [0x380, 0x2fe0, 0x18f00, 0x3fff0].map((code) => String.fromCodePoint(code));
      const missing = unassigned.filter((char) => canRender(char, 'Runr', context));
      // And the whole fallback: a line this browser cannot draw must give null, "show the romanised name".
      const undrawable = { romanised: person, script: 'Runr', inScript: unassigned[0] };
      if ((await loadScriptForm(undrawable)) !== null) missing.push('loadScriptForm');
      return { results, missing };
    },
    { person, village, engine: name, blocked, rows },
  );

  for (const r of results.results)
    if (!blocked && (r.fellBack || r.boxes))
      problems.push(`${r.code}: ${r.fellBack ? 'fell back to romanised; ' : ''}${r.boxes} boxes`);
  if (results.missing.length) problems.push(`the box test passed what no font has: ${results.missing.length}`);

  let systemGlyphs = 'not asked';
  if (name === 'chromium' && !blocked) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument');
    systemGlyphs = 0;
    for (const { code } of results.results.filter((r) => r.code !== 'Latn')) {
      for (const column of [2, 3]) {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${code}-${column}` });
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
        const system = fonts.filter((f) => !f.isCustomFont);
        const count = system.reduce((a, f) => a + f.glyphCount, 0);
        systemGlyphs += count;
        if (count) problems.push(`${code}: ${count} glyphs from ${system.map((f) => f.familyName).join(', ')}`);
      }
    }
  }

  const shot = join(out, `script-sheet-${name}${blocked ? '-blocked' : ''}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  await browser.close();
  const chars = results.results.reduce((a, r) => a + r.chars, 0);
  const fallbacks = results.results.filter((r) => r.fellBack).map((r) => r.code);
  const summary = blocked
    ? `${fallbacks.length} fell back to the romanised name (${fallbacks.join(' ') || 'none'})`
    : `${chars} subset characters checked, system-font glyphs ${systemGlyphs}`;
  console.log(`${name}: ${results.results.length} scripts, ${summary}, ${problems.length} problems -> ${shot}`);
  for (const problem of problems) console.log(`  ${problem}`);
  return problems.length;
}

const engines = { chromium, firefox, webkit };
let failures = 0;
for (const name of (process.env.BROWSERS ?? 'chromium').split(',')) failures += await run(name, engines[name]);
process.exit(failures ? 1 : 0);
