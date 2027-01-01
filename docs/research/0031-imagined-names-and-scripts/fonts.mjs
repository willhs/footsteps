// Font weight per script: asks Google Fonts' css2 API for each Noto family (one weight, 400) the way Chrome
// would, follows every woff2 it lists and sums the bytes; then asks again with `text=` (only the glyphs a
// handful of names need) to see what a subset costs. Writes fonts.tsv beside itself.
// Run after names.mjs: NAMES_RAW=<dir> node docs/research/0031-imagined-names-and-scripts/fonts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_FOR_SCRIPT, ruleGlyphs } from './scripts.mjs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const here = dirname(fileURLToPath(import.meta.url));

async function cssFor(family, text) {
  const q = `family=${encodeURIComponent(family).replace(/%20/g, '+')}${text ? `&text=${encodeURIComponent(text)}` : ''}`;
  const r = await fetch(`https://fonts.googleapis.com/css2?${q}`, { headers: { 'User-Agent': UA } });
  return r.ok ? r.text() : null;
}

async function bytesOf(css) {
  const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
  let total = 0;
  let biggest = 0;
  for (const u of urls) {
    const b = (await (await fetch(u, { headers: { 'User-Agent': UA } })).arrayBuffer()).byteLength;
    total += b;
    biggest = Math.max(biggest, b);
  }
  return { files: urls.length, total, biggest };
}

// The `text=` sample per script: the names this prototype wrote in it (samples.json and rules.tsv, from names.mjs).
const samples = {};
const add = (iso, text) => iso && text && iso !== 'Latn' && (samples[iso] = (samples[iso] ?? '') + text);
for (const s of JSON.parse(readFileSync(join(here, 'samples.json'), 'utf8'))) add(s.script_iso, s.person_script), add(s.village_script_iso, s.village_script);
for (const line of readFileSync(join(here, 'rules.tsv'), 'utf8').trim().split('\n').slice(1)) {
  const [, iso, , a, b] = line.split('\t');
  add(iso, a + b);
}

const reachable = ruleGlyphs();

const rows = [['script', 'family', 'files', 'all_subsets_bytes', 'largest_file_bytes', 'text_subset_bytes', 'rule_glyphs', 'rule_subset_bytes', 'sample']];
for (const [script, family] of Object.entries(FONT_FOR_SCRIPT)) {
  const sample = samples[script] ? [...new Set(samples[script])].join('') : null;
  if (!family) {
    rows.push([script, '(none)', 0, '', '', '', '', '', '']);
    continue;
  }
  const css = await cssFor(family);
  if (!css) {
    rows.push([script, `${family} (not on Google Fonts)`, 0, '', '', '', '', '', '']);
    continue;
  }
  const all = await bytesOf(css);
  const sub = sample ? await bytesOf((await cssFor(family, sample)) ?? '') : { total: '' };
  const glyphs = reachable[script];
  const whole = glyphs ? await bytesOf((await cssFor(family, glyphs)) ?? '') : { total: '' };
  rows.push([script, family, all.files, all.total, all.biggest, sub.total, glyphs ? [...glyphs].length : '', whole.total, sample ?? '']);
  console.log(script, family, all.files, all.total, sub.total);
}
writeFileSync(join(here, 'fonts.tsv'), rows.map((r) => r.map((c) => (c === '' ? '-' : c)).join('\t')).join('\n') + '\n'); // '-' = not measured
