// Readers for the raw files the prototype needs. They are not committed (AGENTS.md: no raw data in git);
// set NAMES_RAW to a directory holding them (README in research.md, "Reproduce"):
//   phoible/{languages,values,parameters}.csv  cldf-datasets/phoible @ 5c477f1 (PHOIBLE 2.0, CC BY-SA 3.0)
//   wals/{languages,values}.csv                cldf-datasets/wals    @ 81298aa (WALS Online, CC BY 4.0)
//   glottolog/languoid.csv                     Glottolog 5.4 glottolog_languoid.csv.zip, unzipped (CC BY 4.0; sha256 as docs/ops/languages.md)
//   UnicodeData.txt                            Unicode 18.0 UCD
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const RAW = process.env.NAMES_RAW;
if (!RAW) throw new Error('Set NAMES_RAW to the directory with phoible/, wals/ and UnicodeData.txt (see research.md, Reproduce)');

/** RFC 4180 CSV to objects keyed by the header row. */
export function readCsv(rel) {
  const text = readFileSync(join(RAW, rel), 'utf8');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(field), (field = '');
    else if (c === '\n') row.push(field), rows.push(row), (row = []), (field = '');
    else if (c !== '\r') field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

let names;
/** Every assigned character by its Unicode name ("BRAHMI LETTER KA" -> "𑀓"). Glyph tables are written as names, never as pasted characters, so a wrong code point cannot slip in. */
export function unicodeNames() {
  if (names) return names;
  names = new Map();
  for (const line of readFileSync(join(RAW, 'UnicodeData.txt'), 'utf8').split('\n')) {
    const [cp, name] = line.split(';');
    if (cp && name && !name.startsWith('<')) names.set(name, String.fromCodePoint(parseInt(cp, 16)));
  }
  return names;
}

/** The character with this exact name, or undefined. */
export const ch = (name) => unicodeNames().get(name);

/** All characters whose name matches `re`, keyed by the first capture group. */
export function byPattern(re) {
  const out = new Map();
  for (const [name, c] of unicodeNames()) {
    const m = name.match(re);
    if (m && !out.has(m[1])) out.set(m[1], c);
  }
  return out;
}
