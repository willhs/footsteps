// Place + year -> a sound profile (consonants, vowels, syllable shape) to build names from.
// The data shape (research.md, "Data shape"):
//   Profile = { tier, basis, consonants: Weighted[], vowels: Weighted[], shape: 1|2|3, shapeBasis }
//   Weighted = { ipa, base, w }   ipa as PHOIBLE writes it; base a coarse sound shared by every script table.
// Tiers, weakest last: 'documented-nearby' (a language documented near here, 1500+), 'family-spreading'
// (a cited expansion row says this family was spreading here), 'later-language' (before 1500, no row: today's
// language standing in), 'macroarea-pool' (before 5 ka: no language can be named; a pooled sound set).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsv } from './raw.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const EXPANSIONS = JSON.parse(readFileSync(join(here, '../../../footsteps-web/public/languages/expansions.json'), 'utf8'));
export const LANGUAGES_FROM = 1500; // lib/languages.ts
export const EXPANSIONS_FLOOR_YEAR = -3050; // lib/languageExpansions.ts

// ---------- base sounds: every PHOIBLE segment folded to one of ~45 coarse sounds ----------
const MODIFIERS = /[̀-ͯʰ-˿ᴬ-ᶿⁿⁱ]/g; // combining marks, modifier letters (ʰ ʷ ʲ ː ˤ ʼ ⁿ ...)
const FOLD = {
  ɛ: 'e', e: 'e', ɘ: 'e', ø: 'e', œ: 'e', ɜ: 'e', ə: 'ə', ɵ: 'o', ɤ: 'o', ɔ: 'o', o: 'o', ɞ: 'o',
  a: 'a', ɐ: 'a', ɑ: 'a', æ: 'a', ɒ: 'a', ʌ: 'a', ɶ: 'a', i: 'i', ɪ: 'i', y: 'i', ʏ: 'i', ɨ: 'i', u: 'u', ʊ: 'u', ʉ: 'u', ɯ: 'u',
  p: 'p', b: 'b', ɓ: 'b', t: 't', ʈ: 't', d: 'd', ɖ: 'd', ɗ: 'd', ᶑ: 'd', k: 'k', c: 'k', g: 'g', ɡ: 'g', ɟ: 'dʒ', ɠ: 'g', ʄ: 'dʒ',
  q: 'q', ɢ: 'g', ʔ: 'ʔ', ʡ: 'ʔ', f: 'f', ɸ: 'f', v: 'v', β: 'v', ʋ: 'v', θ: 'θ', ð: 'ð', s: 's', z: 'z',
  ʃ: 'ʃ', ʂ: 'ʃ', ɕ: 'ʃ', ʒ: 'ʒ', ʐ: 'ʒ', ʑ: 'ʒ', ç: 'x', ʝ: 'j', x: 'x', χ: 'x', ɣ: 'ɣ', ʁ: 'r', ħ: 'ħ', ʕ: 'ʕ', ʜ: 'ħ', ʢ: 'ʕ',
  h: 'h', ɦ: 'h', m: 'm', ɱ: 'm', n: 'n', ɳ: 'n', ɴ: 'n', ɲ: 'ɲ', ŋ: 'ŋ', l: 'l', ɭ: 'l', ʎ: 'l', ɫ: 'l', ʟ: 'l', ɬ: 'ɬ', ɮ: 'l',
  r: 'r', ɾ: 'r', ɽ: 'r', ʀ: 'r', ɹ: 'r', ɻ: 'r', j: 'j', w: 'w', ɥ: 'w', ɰ: 'w',
  ǀ: 'ǀ', ǃ: 'ǃ', ǁ: 'ǁ', ǂ: 'ǂ', ʘ: 'ʘ',
};
const AFFRICATES = { ts: 'ts', dz: 'dz', tʃ: 'tʃ', dʒ: 'dʒ', tɕ: 'tʃ', dʑ: 'dʒ', tʂ: 'tʃ', dʐ: 'dʒ', tɬ: 'tɬ', kp: 'kp', gb: 'gb', ɡb: 'gb', pf: 'f', kx: 'x' };

/** One PHOIBLE segment to a base sound, or null for segments names are not built from (diphthongs, odd sequences). */
export function baseOf(ipa) {
  const bare = ipa.normalize('NFD').replace(/[͜͡]/g, '').replace(MODIFIERS, '');
  if (AFFRICATES[bare]) return AFFRICATES[bare];
  if (bare.length === 1 && FOLD[bare]) return FOLD[bare];
  return null;
}
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'ə']);
export const isVowel = (base) => VOWELS.has(base);

// ---------- loading PHOIBLE and WALS ----------
const DROP_FAMILY = new Set(['Sign Language', 'Pidgin', 'Artificial Language', 'Mixed Language', 'Speech Register', 'Unattested', 'Bookkeeping']);
/** Post-1500 transplants by macroarea, as languages.py's TRANSPLANTS: Indo-European outside Eurasia, Atlantic-Congo outside Africa. */
const transplant = (l) =>
  (l.Family_Glottocode === 'indo1319' && l.Macroarea !== 'Eurasia') || (l.Family_Glottocode === 'atla1278' && l.Macroarea !== 'Africa');

const KM = (a, b) => {
  const R = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * R) / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(((b.lon - a.lon) * R) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

export function load() {
  const params = new Map(readCsv('phoible/parameters.csv').map((p) => [p.ID, p.SegmentClass]));
  // One inventory per language: the lowest Inventory_ID (PHOIBLE keeps several per language from different sources).
  const firstInv = new Map();
  const values = readCsv('phoible/values.csv');
  for (const v of values) {
    const id = Number(v.Inventory_ID);
    if (!firstInv.has(v.Language_ID) || id < firstInv.get(v.Language_ID)) firstInv.set(v.Language_ID, id);
  }
  const segs = new Map();
  for (const v of values) {
    if (Number(v.Inventory_ID) !== firstInv.get(v.Language_ID) || v.Marginal === 'True') continue;
    const cls = params.get(v.Parameter_ID);
    if (cls !== 'consonant' && cls !== 'vowel') continue;
    if (!segs.has(v.Language_ID)) segs.set(v.Language_ID, []);
    segs.get(v.Language_ID).push(v.Value);
  }
  const languages = readCsv('phoible/languages.csv')
    .filter((l) => l.Latitude && segs.has(l.ID) && !DROP_FAMILY.has(l.Family_Name) && !/creole|pidgin/i.test(l.Name) && !transplant(l))
    .map((l) => ({
      gc: l.Glottocode, name: l.Name, lat: +l.Latitude, lon: +l.Longitude, macro: l.Macroarea,
      fam: l.Family_Glottocode || l.Glottocode, famName: l.Family_Name || l.Name, segs: segs.get(l.ID),
    }));
  // How common each segment is across the world's inventories (share of languages that have it).
  const freq = new Map();
  for (const l of languages) for (const s of new Set(l.segs)) freq.set(s, (freq.get(s) ?? 0) + 1 / languages.length);

  const walsLangs = new Map(readCsv('wals/languages.csv').map((w) => [w.ID, w]));
  const shapes = readCsv('wals/values.csv')
    .filter((v) => v.Parameter_ID === '12A')
    .map((v) => {
      const w = walsLangs.get(v.Language_ID);
      return { gc: w.Glottocode, fam: w.Family, macro: w.Macroarea, lat: +w.Latitude, lon: +w.Longitude, shape: Number(v.Value) };
    });
  // Glottolog's tree, child -> parent, to ask "is this language inside that subgroup?" (Semitic, Indo-Aryan ...).
  const parent = new Map(readCsv('glottolog/languoid.csv').map((g) => [g.id, g.parent_id]));
  return { languages, freq, shapes, parent };
}

function inGroup(db, gc, group) {
  for (let g = gc, n = 0; g && n < 40; g = db.parent.get(g), n++) if (g === group) return true;
  return false;
}

// ---------- choosing a language (or a pool) for a place and year ----------
/** Which PHOIBLE languages may stand in for an expansion row's family. A prototype shortcut: production would walk Glottolog's tree (languoid file, already fetched by languages.py). */
const ROW_FILTER = {
  aust1307: (l) => l.fam === 'aust1307', pama1250: (l) => l.fam === 'pama1250', sino1245: (l) => l.fam === 'sino1245',
  ural1272: (l) => l.fam === 'ural1272', turk1311: (l) => l.fam === 'turk1311', quec1387: (l) => l.fam === 'quec1387',
  ayma1253: (l) => l.fam === 'ayma1253', narr1281: (l) => l.fam === 'atla1278' && l.lat < 5, arab1395: (l) => /arabic/i.test(l.name),
  stan1288: (l) => l.gc === 'stan1288', port1283: (l) => l.gc === 'port1283', stan1293: (l) => l.gc === 'stan1293',
};
const inBox = ([s, w, n, e], lon, lat) => lat >= s && lat < n && lon >= w && lon < e;

/** Nearest few, then one picked by `rand` weighted toward the nearest: neighbours in a mixed area give mixed names. */
function pickNear(cands, here, rand, k = 4, maxKm = 900) {
  const near = cands.map((l) => ({ l, km: KM(here, l) })).sort((a, b) => a.km - b.km).slice(0, k).filter((x) => x.km <= maxKm);
  if (!near.length) return null;
  const ws = near.map((x) => 1 / (30 + x.km) ** 2); // the nearest usually wins; a close second sometimes
  let r = rand() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < near.length; i++) if ((r -= ws[i]) <= 0) return near[i];
  return near[0];
}

function weighted(ipas, weightOf) {
  const out = [];
  for (const ipa of ipas) {
    const base = baseOf(ipa);
    if (base) out.push({ ipa, base, w: weightOf(ipa) });
  }
  return { consonants: out.filter((s) => !isVowel(s.base)), vowels: out.filter((s) => isVowel(s.base)) };
}

function shapeFor(db, lang, here, macro) {
  const own = lang && db.shapes.find((s) => s.gc === lang.gc);
  if (own) return { shape: own.shape, shapeBasis: `WALS 12A for ${lang.name}` };
  const fam = lang && db.shapes.filter((s) => s.fam === lang.famName);
  if (fam?.length) {
    const s = fam.map((x) => ({ x, km: KM(here, x) })).sort((a, b) => a.km - b.km)[0].x;
    return { shape: s.shape, shapeBasis: `WALS 12A, nearest ${lang.famName} language` };
  }
  const pool = db.shapes.filter((s) => s.macro === macro);
  const counts = [0, 0, 0, 0];
  for (const s of pool) counts[s.shape]++;
  const mode = counts.indexOf(Math.max(...counts));
  return { shape: mode, shapeBasis: `WALS 12A, most common in ${macro}` };
}

/** The sound profile for (lon, lat, year). `rand` is the person's or village's seeded generator. `script` is the row of the
 * script this name will be written in, if any: when it says which language it wrote here (`wrote`), the sounds come from that
 * language's nearest living relatives, which beats today's neighbours (Ur is not Iranian; Thebes is not Nubian). */
export function profileFor(db, lon, lat, year, rand, script = null) {
  const here = { lon, lat };
  const nearest = db.languages.map((l) => ({ l, km: KM(here, l) })).sort((a, b) => a.km - b.km)[0].l;
  if (year < EXPANSIONS_FLOOR_YEAR) {
    // No language can be named this long ago (research 0007): pool the macroarea, weight by how many of its languages have each sound.
    const pool = db.languages.filter((l) => l.macro === nearest.macro);
    const share = new Map();
    for (const l of pool) for (const s of new Set(l.segs)) share.set(s, (share.get(s) ?? 0) + 1 / pool.length);
    const common = [...share].filter(([, v]) => v >= 0.2).map(([s]) => s);
    return { tier: 'macroarea-pool', basis: `sounds found in at least 20% of ${pool.length} ${nearest.macro} languages`, ...weighted(common, (s) => share.get(s)), ...shapeFor(db, null, here, nearest.macro) };
  }
  let cands = db.languages;
  let tier = year >= LANGUAGES_FROM ? 'documented-nearby' : 'later-language';
  let row;
  if (script?.wrote) {
    for (const group of script.wrote.groups) {
      const got = pickNear(db.languages.filter((l) => inGroup(db, l.gc, group)), here, rand, 4, 3500);
      if (got) {
        const lang = got.l;
        return {
          tier: 'written-language', language: lang.name,
          basis: `${script.name} wrote ${script.wrote.language} here; sounds of ${lang.name}, a living relative ${Math.round(got.km)} km away`,
          ...weighted(lang.segs, (s) => db.freq.get(s) ?? 0.01), ...shapeFor(db, lang, here, lang.macro),
        };
      }
    }
  }
  if (year < LANGUAGES_FROM) {
    const rows = EXPANSIONS.rows.filter((r) => year >= r.from_year && r.boxes.some((b) => inBox(b, lon, lat)) && ROW_FILTER[r.glottocode]);
    row = rows.at(-1); // the latest-starting row: the newest arrival
    if (row) (cands = db.languages.filter(ROW_FILTER[row.glottocode])), (tier = 'family-spreading');
  }
  const got = pickNear(cands, here, rand, 5, row ? 4000 : 900) ?? { l: nearest, km: KM(here, nearest) };
  const lang = got.l;
  const basis =
    tier === 'family-spreading'
      ? `${row.family} spreading here (${row.cite}); sounds of ${lang.name}, ${Math.round(got.km)} km away`
      : `${lang.name} (${lang.famName}), documented ${Math.round(got.km)} km away${tier === 'later-language' ? ', standing in for an unknown earlier language' : ''}`;
  return { tier, basis, language: lang.name, ...weighted(lang.segs, (s) => db.freq.get(s) ?? 0.01), ...shapeFor(db, lang, here, lang.macro) };
}
