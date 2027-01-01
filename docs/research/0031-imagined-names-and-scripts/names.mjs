// The prototype: for 20 very different places and years, one person's and one village's imagined name, romanised and in a
// script in use there then (or none). Writes samples.tsv and samples.json beside itself; prints a table.
// Run: NAMES_RAW=<dir> node docs/research/0031-imagined-names-and-scripts/names.mjs
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ipaOf, makeName, romanise, seeded } from './generate.mjs';
import { load, profileFor } from './phonology.mjs';
import { checkAllRules, rowsHere, spellIn, TABLE } from './scripts.mjs';

const here = dirname(fileURLToPath(import.meta.url));

// prettier-ignore
const PLACES = [
  ['Lascaux, France', 45.05, 1.17, -15000],
  ['Ur, Mesopotamia', 30.96, 46.1, -2100],
  ['Thebes, Egypt', 25.7, 32.6, -1350],
  ['Knossos, Crete', 35.3, 25.16, -1400],
  ['Tyre, Levant', 33.27, 35.2, -800],
  ['Persepolis, Persia', 29.93, 52.89, -500],
  ['Athens', 37.98, 23.73, -400],
  ['Pataliputra, India', 25.6, 85.1, -250],
  ['Rome', 41.9, 12.5, 100],
  ['Luoyang, China', 34.6, 112.4, 100],
  ['Uppsala, Sweden', 59.86, 17.64, 400],
  ['Kerry, Ireland', 52.1, -9.5, 500],
  ['Aksum, Ethiopia', 14.13, 38.72, 500],
  ['Tikal, Maya lowlands', 17.22, -89.62, 700],
  ['Kyoto, Japan', 35.0, 135.77, 1100],
  ['Tahiti', -17.65, -149.4, 1200],
  ['Timbuktu, Mali', 16.77, -3.0, 1500],
  ['Cahokia, Mississippi valley', 38.66, -90.06, 1100],
  ['Oaxaca, Mexico', 17.06, -96.72, 1600],
  ['Hoggar, Sahara', 23.0, 5.5, 1700],
];

const yearWords = (y) => (y < 0 ? `${-y} BCE` : `${y} CE`);
const db = load();
const rules = checkAllRules();
console.log(`PHOIBLE languages used: ${db.languages.length}; WALS 12A values: ${db.shapes.length}; script rows: ${TABLE.length}; spelling rules built: ${rules}\n`);

function nameAt(lon, lat, year, id, kind) {
  const rand = seeded(id);
  const rows = rowsHere(lon, lat, year);
  const row = rows.length ? rows[Math.floor(rand() * rows.length)] : null;
  const profile = profileFor(db, lon, lat, year, rand, row);
  const name = makeName(rand, profile, kind);
  const roman = romanise(name);
  const script = row ? (spellIn(row, name, kind) ?? (row.spell === 'latin' ? roman : null)) : null;
  return { roman, ipa: ipaOf(name), profile, row, rows, script };
}

const out = [];
for (const [place, lat, lon, year] of PLACES) {
  const person = nameAt(lon, lat, year, `${place}:${year}:person:1`, 'person');
  const village = nameAt(lon, lat, year, `${place}:${year}:village:1`, 'village');
  const p = person.profile;
  const scriptWords = (x) =>
    x.row ? `${x.row.name}${x.script ? '' : ` (${x.row.why ?? 'no rule'}: romanised only)`}` : 'no writing known here then';
  out.push({
    place, year, lat, lon,
    person: person.roman, person_script: person.script ?? '', person_ipa: person.ipa,
    village: village.roman, village_script: village.script ?? '', village_script_iso: village.row?.iso ?? '',
    script: scriptWords(person), script_iso: person.row?.iso ?? '', scripts_here: person.rows.map((r) => r.name).join('; '),
    tier: p.tier, basis: p.basis, shape: `${p.shape} (${p.shapeBasis})`,
    consonants: p.consonants.length, vowels: p.vowels.length,
  });
  console.log(`${place}, ${yearWords(year)}`);
  console.log(`  person  ${person.roman.padEnd(16)} ${person.script ?? ''}   /${person.ipa}/`);
  console.log(`  village ${village.roman.padEnd(16)} ${village.script ?? ''}`);
  console.log(`  script  ${scriptWords(person)}${person.rows.length > 1 ? `  [in use here: ${person.rows.map((r) => r.name).join(', ')}]` : ''}`);
  console.log(`  sounds  ${p.tier}: ${p.basis}; ${p.consonants.length} C, ${p.vowels.length} V; syllables ${p.shape} (${p.shapeBasis})\n`);
}

// Every spelling rule on one fixed name, /ka.ri.ʃum/ (person) and /ta.lo.ne/ (village): the rule table in research.md.
const seg = (ipa, base) => ({ ipa, base: base ?? ipa });
const KARISHUM = [{ onset: [seg('k')], v: seg('a'), coda: [] }, { onset: [seg('r')], v: seg('i'), coda: [] }, { onset: [seg('ʃ')], v: seg('u'), coda: [seg('m')] }];
const TALONE = [{ onset: [seg('t')], v: seg('a'), coda: [] }, { onset: [seg('l')], v: seg('o'), coda: [] }, { onset: [seg('n')], v: seg('e'), coda: [] }];
const ruleRows = [];
const seen = new Set();
for (const row of TABLE) {
  if (!row.spell || seen.has(row.spell)) continue;
  seen.add(row.spell);
  ruleRows.push([row.spell, row.iso, row.name, spellIn(row, KARISHUM, 'person') ?? romanise(KARISHUM), spellIn(row, TALONE, 'village') ?? romanise(TALONE)]);
}
writeFileSync(join(here, 'rules.tsv'), ['rule\tiso\tscript\tKarishum (person)\tTalone (village)', ...ruleRows.map((r) => r.join('\t'))].join('\n') + '\n');
console.log(`rules.tsv: ${ruleRows.length} spelling rules on one fixed name`);
for (const r of ruleRows) console.log(`  ${r[0].padEnd(16)} ${r[3]}   ${r[4]}`);

// What the sound data would weigh as a browser asset: every usable PHOIBLE inventory with its point and Glottolog family, and
// the WALS syllable values (the parent tree for 'written-language' rows would be cut to the ~30 groups the script table names).
const asset = JSON.stringify({
  langs: db.languages.map((l) => [l.gc, +l.lat.toFixed(2), +l.lon.toFixed(2), l.fam, l.segs.join(' ')]),
  shapes: db.shapes.map((x) => [x.gc, x.shape]),
});
console.log(`\nsound-data asset: ${asset.length.toLocaleString('en-US')} bytes JSON, ${gzipSync(asset).length.toLocaleString('en-US')} gzipped`);

const cols = Object.keys(out[0]);
writeFileSync(join(here, 'samples.tsv'), [cols.join('\t'), ...out.map((r) => cols.map((c) => String(r[c]).replace(/\t/g, ' ')).join('\t'))].join('\n') + '\n');
writeFileSync(join(here, 'samples.json'), JSON.stringify(out, null, 1) + '\n');
