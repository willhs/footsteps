// Writes an imagined name (lib/names.ts) in the script of its place and year (docs/ops/name-scripts.md, research 0031).
//
// The honesty line: the NAME is imagined; "this script was in use here then" is a sourced claim (the row in
// written_languages.yaml, over a rough hand-drawn area); the SPELLING is our rule for how the name might have been written.
// A row says somebody there could write it, not that this person could. No row means no writing known here then: show the
// romanised name, invent nothing.
//
// lib/names.ts picks the row for a place, year and id (`ImaginedName.rowId`) and takes the name's sounds from the language
// that row wrote; this says which script the row writes. Which sign stands for which sound is data (`scriptGlyphs.json`,
// from `footstep-generator/script_glyphs.py`, every table already filled for every sound). Here the romanised name is
// parsed into syllables once, and each kind of script lays them out. The fonts and the "can this browser draw it" check
// are `scriptFonts.ts`.
import type { ImaginedName, NameKind } from './names';
import GLYPHS from './scriptGlyphs.json';

/** ISO 15924 codes of the scripts a name can be written in. Latin is the romanised name itself. */
export type ScriptCode = keyof typeof GLYPHS | 'Latn';

/** The script each row of written_languages.yaml writes, by row id. A row is here or in `UNWRITTEN`. */
export const ROW_SCRIPTS: Partial<Record<string, ScriptCode>> = {
  'cuneiform-mesopotamia': 'Xsux', 'cuneiform-hittite': 'Xsux', 'cuneiform-elam': 'Xsux',
  'old-persian': 'Xpeo',
  egyptian: 'Egyp',
  coptic: 'Copt',
  'linear-b': 'Linb',
  phoenician: 'Phnx', punic: 'Phnx',
  aramaic: 'Armi',
  'old-south-arabian': 'Sarb',
  hebrew: 'Hebr',
  syriac: 'Syrc',
  'greek-aegean': 'Grek', 'greek-hellenistic': 'Grek',
  'latin-italy': 'Latn', 'latin-west': 'Latn', 'latin-central-north': 'Latn', 'latin-mexico': 'Latn', 'latin-andes-brazil': 'Latn', 'latin-philippines': 'Latn', 'latin-north-america': 'Latn', 'latin-australia': 'Latn', 'latin-new-zealand': 'Latn',
  runes: 'Runr',
  ogham: 'Ogam',
  cyrillic: 'Cyrl',
  georgian: 'Geor',
  armenian: 'Armn',
  brahmi: 'Brah',
  devanagari: 'Deva',
  bengali: 'Beng',
  tamil: 'Taml',
  tibetan: 'Tibt',
  'han-core': 'Hani', 'han-china': 'Hani', 'han-korea': 'Hani', 'han-japan': 'Hani', 'chu-nom': 'Hani',
  hangul: 'Hang',
  kana: 'Hira',
  baybayin: 'Tglg',
  geez: 'Ethi',
  'libyco-berber': 'Tfng', 'tifinagh-sahara': 'Tfng',
  'arabic-arabia': 'Arab', 'arabic-conquests': 'Arab', 'arabic-maghreb': 'Arab', 'arabic-al-andalus': 'Arab', 'arabic-central-asia-anatolia': 'Arab', 'ajami-sahel': 'Arab', jawi: 'Arab',
  cherokee: 'Cher',
  'cree-syllabics': 'Cans',
};

/** Rows where a script was in use that we cannot write, and why. */
export const UNWRITTEN: Partial<Record<string, string>> = {
  'proto-cuneiform': 'it did not spell sounds, so a made-up name cannot be written in it',
  kharosthi: 'no spelling rule written yet',
  sinhala: 'no spelling rule written yet',
  mongolian: 'written top to bottom; a sideways tag is a design question first',
  'old-turkic': 'letters change with vowel harmony; no rule written yet',
  khmer: 'no spelling rule written yet',
  burmese: 'no spelling rule written yet',
  thai: 'no spelling rule written yet (tone classes)',
  kawi: 'no spelling rule written yet',
  meroitic: 'no spelling rule written yet',
  maya: 'not in Unicode 18.0 (proposed, tentative range U+15500)',
  zapotec: 'not in Unicode; largely undeciphered',
  isthmian: 'not in Unicode; undeciphered',
  indus: 'not in Unicode and undeciphered; it may not be writing',
  vai: 'no spelling rule written yet',
};

// ---------- the romanised name, as sounds ----------
export const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ə'] as const;
export type Vowel = (typeof VOWELS)[number];
export interface Consonant {
  sound: string;
  aspirated?: boolean;
}
export interface Syllable {
  onset: Consonant[];
  v: Vowel;
  coda: Consonant[];
}

const c = (sound: string, aspirated?: boolean): Consonant => (aspirated ? { sound, aspirated } : { sound });

/** How a romanised name spells each consonant (research 0031's romanisation, plus the usual Latin letters). */
const SPELLINGS: Record<string, Consonant> = {
  chh: c('tʃ', true),
  ph: c('p', true),
  bh: c('b', true),
  jh: c('dʒ', true),
  sh: c('ʃ'),
  zh: c('ʒ'),
  ch: c('tʃ'),
  ts: c('ts'),
  dz: c('dz'),
  tl: c('tɬ'),
  kh: c('x'),
  gh: c('ɣ'),
  th: c('θ'),
  dh: c('ð'),
  lh: c('ɬ'),
  ng: c('ŋ'),
  ny: c('ɲ'),
  kp: c('kp'),
  gb: c('gb'),
  b: c('b'),
  c: c('k'),
  d: c('d'),
  f: c('f'),
  g: c('g'),
  h: c('h'),
  j: c('dʒ'),
  k: c('k'),
  l: c('l'),
  m: c('m'),
  n: c('n'),
  p: c('p'),
  q: c('q'),
  r: c('r'),
  s: c('s'),
  t: c('t'),
  v: c('v'),
  w: c('w'),
  x: c('x'),
  y: c('j'),
  z: c('z'),
  ḥ: c('ħ'),
  ʿ: c('ʕ'),
  ʼ: c('ʔ'),
  "'": c('ʔ'),
  '’': c('ʔ'),
  ǀ: c('ǀ'),
  ǃ: c('ǃ'),
  ǁ: c('ǁ'),
  ǂ: c('ǂ'),
  ʘ: c('ʘ'),
};
const LONGEST_SPELLING = 3;

const last = <T>(items: T[]): T | undefined => items[items.length - 1];

type Sound = { v: Vowel } | Consonant;
const isVowel = (s: Sound): s is { v: Vowel } => 'v' in s;
const vowelFor = (letter: string): Vowel | undefined => VOWELS.find((v) => v === (letter === 'ë' ? 'ə' : letter));

function soundsOf(word: string): Sound[] {
  const out: Sound[] = [];
  let i = 0;
  while (i < word.length) {
    let length = LONGEST_SPELLING;
    while (length && !SPELLINGS[word.slice(i, i + length)]) length--;
    const consonant = length ? SPELLINGS[word.slice(i, i + length)] : undefined;
    const before = last(out);
    if (consonant) {
      // After a consonant, ʼ marks it as ejective (kʼ): no script here writes that apart.
      if (!(consonant.sound === 'ʔ' && before && !isVowel(before))) out.push(consonant);
    } else {
      // A vowel, or a letter with an accent we do not know: try it without.
      const v = vowelFor(word[i]) ?? vowelFor(word[i].normalize('NFD')[0]);
      // A doubled vowel is one long vowel.
      if (v && !(before && isVowel(before) && before.v === v)) out.push({ v });
    }
    i += length || 1;
  }
  return out;
}

const PLOSIVES = new Set(['p', 'b', 't', 'd', 'k', 'g', 'q']);
const GLIDES = new Set(['r', 'l', 'w', 'j']);

/** Sounds to syllables: a consonant goes with the vowel after it; "tra" keeps its cluster together. */
function syllablesOf(sounds: Sound[]): Syllable[] {
  const out: Syllable[] = [];
  let pending: Consonant[] = [];
  for (const s of sounds) {
    if (!isVowel(s)) {
      pending.push(s);
      continue;
    }
    const cluster =
      pending.length > 1 && PLOSIVES.has(pending[pending.length - 2].sound) && GLIDES.has(pending[pending.length - 1].sound);
    const split = out.length ? pending.length - Math.min(pending.length, cluster ? 2 : 1) : 0;
    last(out)?.coda.push(...pending.slice(0, split));
    out.push({ onset: pending.slice(split), v: s.v, coda: [] });
    pending = [];
  }
  last(out)?.coda.push(...pending);
  return out;
}

/** A romanised name as words of syllables. A word with no vowel has none. */
export const parseName = (romanised: string): Syllable[][] =>
  romanised
    .normalize('NFC')
    .toLowerCase()
    .split(/[\s-]+/)
    .map((word) => syllablesOf(soundsOf(word)))
    .filter((syllables) => syllables.length);

// ---------- laying the syllables out, one way per kind of script ----------
type Signs = Partial<Record<string, string>>;
/** One entry per vowel, in VOWELS order. */
type PerVowel = string[];

type Table = { around?: Record<NameKind, [string, string]> } & (
  | { kind: 'alphabet'; letters: Signs; capital?: boolean; finals?: Signs }
  | { kind: 'abjad'; letters: Signs; initial: PerVowel; medial: PerVowel; finals?: Signs }
  | {
      kind: 'abugida';
      letters: Signs;
      aspirates: Signs;
      medials?: Signs;
      signs: PerVowel;
      independent: PerVowel;
      link: string;
      coda: Signs;
      join?: string;
    }
  | {
      kind: 'syllabary';
      alone: PerVowel;
      onset: Record<string, PerVowel>;
      cluster: Record<string, PerVowel>;
      coda: Record<string, PerVowel>;
    }
  | {
      kind: 'hangul';
      leads: Record<string, number>;
      vowels: number[];
      tails: Record<string, number>;
      silentLead: number;
      clusterVowel: number;
    }
);

export const SCRIPT_TABLES = GLYPHS as unknown as Record<Exclude<ScriptCode, 'Latn'>, Table>;

/** Some letters take another shape at the end of a word. */
function withFinal(word: string, finals: Signs | undefined): string {
  const end = last([...word]) ?? '';
  const final = finals?.[end];
  return final ? word.slice(0, -end.length) + final : word;
}

const HANGUL_BASE = 0xac00;
const HANGUL_VOWELS = 21;
const HANGUL_TAILS = 28;
const hangulBlock = (lead: number, vowel: number, tail = 0) =>
  String.fromCodePoint(HANGUL_BASE + (lead * HANGUL_VOWELS + vowel) * HANGUL_TAILS + tail);

function spellWord(table: Table, word: Syllable[]): string {
  const signs = (map: Signs, consonants: Consonant[]) => consonants.map((x) => map[x.sound] ?? '').join('');
  switch (table.kind) {
    case 'alphabet': {
      const sounds = word.flatMap((y) => [...y.onset.map((x) => x.sound), y.v, ...y.coda.map((x) => x.sound)]);
      const out = withFinal(sounds.map((s) => table.letters[s] ?? '').join(''), table.finals);
      return table.capital ? out.charAt(0).toUpperCase() + out.slice(1) : out;
    }
    case 'abjad': {
      const out = word.map((y, i) => {
        const vowels = i === 0 && !y.onset.length ? table.initial : table.medial;
        return signs(table.letters, y.onset) + vowels[VOWELS.indexOf(y.v)] + signs(table.letters, y.coda);
      });
      return withFinal(out.join(''), table.finals);
    }
    case 'abugida': {
      const out = word.map((y) => {
        const v = VOWELS.indexOf(y.v);
        const onset = y.onset.map((x) => (x.aspirated && table.aspirates[x.sound]) || table.letters[x.sound]).filter(Boolean);
        const head = table.medials ? onset[0] + (table.medials[y.onset[1]?.sound] ?? '') : onset.join(table.link);
        return (onset.length ? head + table.signs[v] : table.independent[v]) + signs(table.coda, y.coda);
      });
      return out.join(table.join ?? '');
    }
    case 'syllabary':
      return word
        .map((y) => {
          const v = VOWELS.indexOf(y.v);
          const onset = y.onset.map((x, i) => (i < y.onset.length - 1 ? table.cluster : table.onset)[x.sound]?.[v] ?? '');
          const coda = y.coda.map((x) => table.coda[x.sound]?.[v] ?? '');
          return (y.onset.length ? onset.join('') : table.alone[v]) + coda.join('');
        })
        .join('');
    case 'hangul':
      return word
        .map((y) => {
          const leads = y.onset.map((x) => table.leads[x.sound] ?? table.silentLead);
          const cluster = leads.slice(0, -1).map((lead) => hangulBlock(lead, table.clusterVowel));
          const tail = table.tails[y.coda[0]?.sound] ?? 0;
          return cluster.join('') + hangulBlock(last(leads) ?? table.silentLead, table.vowels[VOWELS.indexOf(y.v)], tail);
        })
        .join('');
  }
}

/** The romanised name in this script, or null if nothing of it can be written. */
export function spell(script: ScriptCode, romanised: string, kind: NameKind): string | null {
  if (script === 'Latn') return romanised;
  const table = SCRIPT_TABLES[script];
  const words = parseName(romanised)
    .map((word) => spellWord(table, word))
    .filter(Boolean);
  if (!words.length) return null;
  const [before, after] = table.around?.[kind] ?? ['', ''];
  return before + words.join(' ') + after;
}

export interface WrittenName {
  romanised: string;
  /** The script in use that this person or village writes; null when no writing is known here then, or none we can write. */
  script: ScriptCode | null;
  /** Set when a script was in use here that we cannot write. */
  why: string | null;
  /** The name in `script`; null when the romanised name is all there is to show (no script, or Latin, where it is the
   * spelling). */
  inScript: string | null;
}

/** A name from `imaginedName` as that person or village might have written it. */
export function writeName({ roman, rowId }: Pick<ImaginedName, 'roman' | 'rowId'>, kind: NameKind): WrittenName {
  const script = (rowId && ROW_SCRIPTS[rowId]) || null;
  return {
    romanised: roman,
    script,
    why: (rowId && UNWRITTEN[rowId]) || null,
    inScript: script && script !== 'Latn' ? spell(script, roman, kind) : null,
  };
}
