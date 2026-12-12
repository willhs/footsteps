// Font weight per script: asks Google Fonts' css2 API for each Noto family (one weight, 400) the way Chrome
// would, follows every woff2 it lists and sums the bytes; then asks again with `text=` (only the glyphs a
// handful of names need) to see what a subset costs. Writes fonts.tsv beside itself.
// Run after names.mjs: NAMES_RAW=<dir> node docs/research/0031-imagined-names-and-scripts/fonts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_FOR_SCRIPT, spellIn, TABLE } from './scripts.mjs';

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

// Every glyph a script's spelling rule can ever produce: each onset x vowel x coda over all base sounds, both kinds.
// A build-time subset of exactly this set is what a self-hosted font would need to ship.
const BASES = ['p', 'b', 't', 'd', 'k', 'g', 'q', 'ʔ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'x', 'ɣ', 'ħ', 'ʕ', 'h', 'm', 'n', 'ɲ', 'ŋ', 'l', 'r', 'ɬ', 'j', 'w', 'ts', 'dz', 'tʃ', 'dʒ', 'tɬ', 'kp', 'gb', 'ǃ'];
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ə'];
const seg = (b) => ({ ipa: b, base: b });
const ruleGlyphs = {};
for (const row of TABLE) {
  if (!row.spell || row.spell === 'latin' || ruleGlyphs[row.iso]) continue;
  const set = new Set();
  for (const kind of ['person', 'village'])
    for (const v of VOWELS)
      for (const c of [null, ...BASES])
        for (const k of [null, ...BASES]) {
          const syl = { onset: c ? [seg(c)] : [], v: seg(v), coda: k ? [seg(k)] : [] };
          for (const ch of spellIn(row, [syl, { onset: [seg('r')], v: seg(v), coda: [] }], kind) ?? '') set.add(ch);
        }
  ruleGlyphs[row.iso] = [...set].join('');
}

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
  const glyphs = ruleGlyphs[script];
  const whole = glyphs ? await bytesOf((await cssFor(family, glyphs)) ?? '') : { total: '' };
  rows.push([script, family, all.files, all.total, all.biggest, sub.total, glyphs ? [...glyphs].length : '', whole.total, sample ?? '']);
  console.log(script, family, all.files, all.total, sub.total);
}
writeFileSync(join(here, 'fonts.tsv'), rows.map((r) => r.map((c) => (c === '' ? '-' : c)).join('\t')).join('\n') + '\n'); // '-' = not measured
