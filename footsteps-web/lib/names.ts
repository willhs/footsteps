// Imagined names for people and villages (docs/ops/names.md, method: research 0031). Pure: the caller fetches
// /names/sounds.json and /languages/expansions.json; this picks the sounds for a place and year and builds a name.
//
//   (place, year, id) -> the script row this name is written in (or none) -> one sound source -> syllables -> Latin letters
//
// Invariants: a name is a pure function of the data, (lat, lon, year), kind, id and row; its sounds come from ONE
// language or ONE macroarea pool, never a mix; before 3050 BCE no language is named. The name is IMAGINED and the sounds
// are MODELLED (a relative's or neighbour's): `soundBasis` says which, for the hover card.
import { kilometres } from './estimate';
import { rng } from './rng';
import { type Box, type ExpansionData, expansionsHere, EXPANSIONS_FLOOR_YEAR } from './languageExpansions';
import { LANGUAGES_FROM } from './languages';

// ---------- the asset (footstep-generator/anthropology/name_sounds.py) ----------

/** 1: syllables (C)V; 2: moderately complex, CVC or a consonant + liquid/glide; 3: longer clusters (WALS 12A). */
export type SyllableShape = 1 | 2 | 3;

/** Which language was written where and when (written_languages.yaml). Years are CE, both ends inclusive. */
export type ScriptRow = {
  id: string;
  name: string;
  boxes: Box[];
  from: number;
  to: number;
  /** Where the years come from. */
  source: string;
  /** The language the script wrote here and the Glottolog groups holding its living relatives, nearest first. */
  wrote?: { language: string; groups: string[] };
};

/** [name, family, lat, lon, macroarea index, syllable shape, segment indexes, group indexes] */
export type LanguageEntry = [string, string, number, number, number, SyllableShape, number[], number[]];

export type NameSounds = {
  version: 1;
  licence: string;
  sources: string[];
  /** [IPA as PHOIBLE writes it, base sound, share of all languages that have it] */
  segments: [string, string, number][];
  macroareas: string[];
  groups: string[];
  languages: LanguageEntry[];
  /** One per macroarea: [segment index, share of its languages that have it]. */
  pools: { languages: number; shape: SyllableShape; segments: [number, number][] }[];
  rows: ScriptRow[];
};

export type NameData = { sounds: NameSounds; expansions: ExpansionData };

// ---------- what comes out ----------

/** One sound: `ipa` as PHOIBLE writes it, `base` one of ~45 coarse sounds a spelling table can cover. */
export type Sound = { ipa: string; base: string };
export type Syllable = { onset: Sound[]; vowel: Sound; coda: Sound[] };

/** Where a name's sounds came from, weakest last. */
export type SoundSource =
  | { tier: 'written-language'; language: string; written: string; script: string; km: number }
  | { tier: 'family-spreading'; language: string; family: string; cite: string; km: number }
  | { tier: 'documented-nearby' | 'later-language'; language: string; family: string; km: number }
  | { tier: 'macroarea-pool'; macroarea: string; languages: number };

export type NameKind = 'person' | 'village';

export type NameRequest = {
  lat: number;
  lon: number;
  year: number;
  /** A stable id for the person or village (NOT `Person.id`, which counts people in view). */
  id: string;
  kind: NameKind;
  /** The script row the caller writes this name in (null: no script). Left out: drawn here from the rows in use. */
  rowId?: string | null;
};

export type ImaginedName = {
  roman: string;
  syllables: Syllable[];
  /** The script row in use here that this person or village writes with; null where the table knows no writing. */
  rowId: string | null;
  shape: SyllableShape;
  source: SoundSource;
};

// ---------- tuning (research 0031, "The method") ----------

const NEARBY = 4; // candidates a language is picked from, nearest first
const NEARBY_KM = 900; // how far a documented language may stand in from
const RELATIVE_KM = 3500; // how far a relative of a written or spreading language may be
const SOFTENING_KM = 30; // weight 1 / (this + km)^2: the nearest usually wins, a mixed area gives mixed names

const MARKED = /[ːʼʰʷʲˤ̃]/; // long, ejective, aspirated, rounded, palatalised, pharyngealised, nasal
const MARKED_WEIGHT = 0.3;
const ONSET_FIRST = 0.8; // chance the first syllable starts with a consonant
const ONSET_LATER = 0.92;
const CLUSTER_CHANCE: Record<SyllableShape, number> = { 1: 0, 2: 0.08, 3: 0.2 }; // stop + liquid or glide
const CODA_CHANCE: Record<SyllableShape, number> = { 1: 0, 2: 0.25, 3: 0.35 };
const DOUBLE_CODA_CHANCE: Record<SyllableShape, number> = { 1: 0, 2: 0, 3: 0.08 };

/** Syllables per person's name, drawn evenly: open-syllable languages run longer, cluster-heavy ones shorter. */
const LENGTHS: Record<SyllableShape, readonly number[]> = {
  1: [2, 2, 3, 3, 4],
  2: [2, 2, 2, 3, 3],
  3: [1, 2, 2, 2, 3],
};
const VILLAGE_LONGER = 0.6; // chance a village name has one syllable more (no invented word for "town")

const LIQUID_GLIDE = new Set(['r', 'l', 'w', 'j']);
const STOP = new Set(['p', 'b', 't', 'd', 'k', 'g', 'q']);
const RARE_ONSET = new Set(['ŋ', 'ʔ']); // seldom start a word anywhere
const GLIDE_OF: Record<string, string> = { i: 'j', u: 'w' }; // the glide that only stutters beside its own vowel
const VOWEL_BASES = new Set(['a', 'e', 'i', 'o', 'u', 'ə']);

/** Base sounds whose Latin spelling differs; any other is written as itself. Ad hoc, not a transliteration standard. */
const ROMAN: Record<string, string> = {
  ʃ: 'sh', ʒ: 'zh', tʃ: 'ch', dʒ: 'j', x: 'kh', ɣ: 'gh', ħ: 'ḥ', ʕ: 'ʿ', ʔ: 'ʼ', ŋ: 'ng', ɲ: 'ny',
  θ: 'th', ð: 'dh', ɬ: 'lh', tɬ: 'tl', j: 'y', ə: 'ë',
};

/** Names a random draw could hit that would read as a real, famous (or crude) one. Compared through `plain`. */
const TAKEN = [
  // religious figures
  'Allah', 'Adam', 'Abraham', 'Moses', 'Musa', 'Isa', 'Iesu', 'Yesu', 'Yeshua', 'Jesus', 'Christ', 'Mary', 'Maryam', 'Maria',
  'Muhammad', 'Mohamed', 'Mahomet', 'Buddha', 'Budha', 'Krishna', 'Rama', 'Sita', 'Shiva', 'Nanak', 'Vishnu', 'Kali', 'Yahweh', 'Yahwe',
  'Jehova', 'Satan', 'Zeus', 'Odin', 'Thor', 'Isis', 'Osiris', 'Amun', 'Baal', 'Ishtar', 'Inanna', 'Enki', 'Anu',
  // rulers, thinkers and other famous people
  'Sargon', 'Gilgamesh', 'Hammurabi', 'Narmer', 'Khufu', 'Ramses', 'Tut', 'Nefertiti', 'Cleopatra', 'David', 'Solomon',
  'Cyrus', 'Darius', 'Xerxes', 'Homer', 'Plato', 'Socrates', 'Aristotle', 'Alexander', 'Ashoka', 'Kongzi', 'Laozi', 'Caesar',
  'Kaisar', 'Nero', 'Cicero', 'Augustus', 'Attila', 'Ali', 'Omar', 'Umar', 'Genghis', 'Temujin', 'Kublai', 'Saladin',
  'Mao', 'Lenin', 'Stalin', 'Hitler', 'Gandhi', 'Obama', 'Putin', 'Osama', 'Saddam', 'Shaka', 'Pele', 'Elvis',
  // famous places
  'Rome', 'Roma', 'Troy', 'Troia', 'Ur', 'Uruk', 'Babel', 'Babylon', 'Memphis', 'Thebes', 'Athens', 'Sparta', 'Mecca',
  'Medina', 'Jerusalem', 'Lima', 'Cairo', 'Paris', 'London', 'Delhi', 'Tokyo', 'Kyoto', 'Osaka', 'Peking', 'Cuzco',
  // crude or cruel in English
  'Anal', 'Anus', 'Arse', 'Ass', 'Cock', 'Coon', 'Cum', 'Cunt', 'Dick', 'Fag', 'Fuck', 'Jap', 'Kike', 'Nazi', 'Nigga', 'Nigger',
  'Penis', 'Poo', 'Poop', 'Porn', 'Rape', 'Sex', 'Shit', 'Slut', 'Tit', 'Titi', 'Twat', 'Wank', 'Whore',
];

/** Letters only, lower case, no marks, doubled letters single: "Muḥammad" and "Muhamad" are the same name. */
const plain = (name: string) =>
  name
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1+/g, '$1');
const TAKEN_PLAIN = new Set(TAKEN.map(plain));

export const isTakenName = (roman: string) => TAKEN_PLAIN.has(plain(roman));

// ---------- place and year -> script row ----------

const inBox = ([s, w, n, e]: Box, lon: number, lat: number) => lat >= s && lat < n && lon >= w && lon < e;
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** The script rows in use in this place and year. Several can be: each person or village draws one. */
export function rowsHere(sounds: NameSounds, lat: number, lon: number, year: number): ScriptRow[] {
  const x = wrapLon(lon);
  return sounds.rows.filter((r) => year >= r.from && year <= r.to && r.boxes.some((b) => inBox(b, x, lat)));
}

// ---------- place and year -> sounds ----------

type Weighted = Sound & { weight: number };
type NonEmpty<T> = [T, ...T[]];
type Profile = { consonants: NonEmpty<Weighted>; vowels: NonEmpty<Weighted>; shape: SyllableShape; source: SoundSource };

type Point = { lat: number; lon: number };
type Near = { language: LanguageEntry; km: number };

const RAD = Math.PI / 180;
function kmTo(a: Point, [, , lat, lon]: LanguageEntry): number {
  const x = Math.sin(((lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(lat * RAD) * Math.sin(((lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x)); // Earth's diameter in km
}

/** The `k` languages nearest a place among those `accept` lets through, nearest first. */
function nearest(languages: LanguageEntry[], here: Point, k: number, accept: (l: LanguageEntry) => boolean = () => true): Near[] {
  const best: Near[] = [];
  for (const language of languages) {
    if (!accept(language)) continue;
    const km = kmTo(here, language);
    if (best.length === k && km >= best[k - 1].km) continue;
    const at = best.findIndex((b) => km < b.km);
    best.splice(at < 0 ? best.length : at, 0, { language, km });
    if (best.length > k) best.pop();
  }
  return best;
}

function weightedIndex(rand: () => number, weights: number[]): number {
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  const i = weights.findIndex((w) => (r -= w) <= 0);
  return i < 0 ? weights.length - 1 : i;
}

/** One of the few nearest within `maxKm`, weighted to the nearest; undefined when none is that close. */
function pickNear(rand: () => number, near: Near[], maxKm: number): Near | undefined {
  const close = near.filter((n) => n.km <= maxKm);
  if (!close.length) return undefined;
  return close[weightedIndex(rand, close.map((n) => 1 / (SOFTENING_KM + n.km) ** 2))];
}

/** A segment list as weighted consonants and vowels. The build keeps only languages and pools that have both. */
function inventory(sounds: NameSounds, segments: [number, number][]): Pick<Profile, 'consonants' | 'vowels'> {
  const all = segments.map(([i, share]): Weighted => {
    const [ipa, base] = sounds.segments[i];
    // Common sounds dominate (share squared) and marked ones are rarer still, so a name reads as ordinary.
    return { ipa, base, weight: share * share * (MARKED.test(ipa) ? MARKED_WEIGHT : 1) };
  });
  const consonants = all.filter((s) => !VOWEL_BASES.has(s.base));
  const vowels = all.filter((s) => VOWEL_BASES.has(s.base));
  if (!consonants.length || !vowels.length) throw new Error('names/sounds.json: an inventory without consonants or vowels');
  return { consonants: consonants as NonEmpty<Weighted>, vowels: vowels as NonEmpty<Weighted> };
}

const spokenBy = (sounds: NameSounds, [, , , , , shape, segments]: LanguageEntry, source: SoundSource): Profile => ({
  ...inventory(sounds, segments.map((i) => [i, sounds.segments[i][2]])),
  shape,
  source,
});

const inGroup = (sounds: NameSounds, glottocode: string) => {
  const index = sounds.groups.indexOf(glottocode);
  return ([, , , , , , , groups]: LanguageEntry) => groups.includes(index);
};

function profileFor({ sounds, expansions }: NameData, here: Point, year: number, row: ScriptRow | undefined, rand: () => number): Profile {
  const closest = nearest(sounds.languages, here, NEARBY);

  // Too long ago to name any language (research 0007): the common sounds of the macroarea.
  if (year < EXPANSIONS_FLOOR_YEAR) {
    const macro = closest[0].language[4];
    const pool = sounds.pools[macro];
    return {
      ...inventory(sounds, pool.segments),
      shape: pool.shape,
      source: { tier: 'macroarea-pool', macroarea: sounds.macroareas[macro], languages: pool.languages },
    };
  }

  // A script that says which language it wrote here: that language's living relatives beat today's neighbours.
  if (row?.wrote) {
    for (const group of row.wrote.groups) {
      const got = pickNear(rand, nearest(sounds.languages, here, NEARBY, inGroup(sounds, group)), RELATIVE_KM);
      if (got) {
        const source = { tier: 'written-language', language: got.language[0], written: row.wrote.language, script: row.name, km: got.km } as const;
        return spokenBy(sounds, got.language, source);
      }
    }
  }

  // A cited family spreading here (the newest arrival).
  if (year < LANGUAGES_FROM) {
    const rows = expansionsHere(expansions, here.lon, here.lat, year);
    const spreading = rows[rows.length - 1];
    const got = spreading && pickNear(rand, nearest(sounds.languages, here, NEARBY, inGroup(sounds, spreading.glottocode)), RELATIVE_KM);
    if (spreading && got) {
      const { family, cite } = spreading;
      return spokenBy(sounds, got.language, { tier: 'family-spreading', language: got.language[0], family, cite, km: got.km });
    }
  }

  // The language documented nearby; in a remote spot, the nearest one however far.
  const got = pickNear(rand, closest, NEARBY_KM) ?? closest[0];
  const [language, family] = got.language;
  const tier = year >= LANGUAGES_FROM ? 'documented-nearby' : 'later-language';
  return spokenBy(sounds, got.language, { tier, language, family, km: got.km });
}

/** The words for where a name's sounds came from, never claiming they are the ancient language's own. */
export function soundBasis(source: SoundSource): string {
  if (source.tier === 'macroarea-pool') {
    return `no language can be named this long ago; common sounds of ${source.languages} ${source.macroarea} languages`;
  }
  const km = `${kilometres(source.km)} away`;
  switch (source.tier) {
    case 'written-language':
      return `${source.script} wrote ${source.written} here; sounds of ${source.language}, a living relative ${km}`;
    case 'family-spreading':
      return `${source.family} spreading here (${source.cite}); sounds of ${source.language}, ${km}`;
    case 'documented-nearby':
      return `sounds of ${source.language} (${source.family}), documented ${km}`;
    case 'later-language':
      return `sounds of ${source.language} (${source.family}), documented ${km}, standing in for an unknown earlier language`;
  }
}

// ---------- sounds -> a name ----------

const pickSound = (rand: () => number, from: Weighted[]): Weighted => from[weightedIndex(rand, from.map((s) => s.weight))];
const bare = ({ ipa, base }: Weighted): Sound => ({ ipa, base });

function syllable(rand: () => number, p: Profile, first: boolean): Syllable {
  const usable = first ? p.consonants.filter((s) => !RARE_ONSET.has(s.base)) : p.consonants;
  const onset: Weighted[] = [];
  if (usable.length && rand() < (first ? ONSET_FIRST : ONSET_LATER)) onset.push(pickSound(rand, usable));
  if (onset.length && STOP.has(onset[0].base) && rand() < CLUSTER_CHANCE[p.shape]) {
    const second = p.consonants.filter((s) => LIQUID_GLIDE.has(s.base));
    if (second.length) onset.push(pickSound(rand, second));
  }
  const vowel = pickSound(rand, p.vowels);
  // A glide in a cluster before its own vowel (bji, kwu) reads as a stutter: drop the glide.
  if (onset.length > 1 && onset[onset.length - 1].base === GLIDE_OF[vowel.base]) onset.pop();

  const coda: Weighted[] = [];
  if (rand() < CODA_CHANCE[p.shape]) coda.push(pickSound(rand, p.consonants));
  if (coda.length && rand() < DOUBLE_CODA_CHANCE[p.shape]) {
    coda.push(pickSound(rand, [...p.consonants.filter((s) => STOP.has(s.base)), ...coda]));
  }
  return { onset: onset.map(bare), vowel: bare(vowel), coda: coda.map(bare) };
}

function syllables(rand: () => number, p: Profile, kind: NameKind, extra: number): Syllable[] {
  const lengths = LENGTHS[p.shape];
  const count = lengths[Math.floor(rand() * lengths.length)] + (kind === 'village' && rand() < VILLAGE_LONGER ? 1 : 0) + extra;
  const out = Array.from({ length: count }, (_, i) => syllable(rand, p, i === 0));
  // No closing consonant that doubles the next sound (gg, yy) or only lengthens its vowel (iy, uw).
  out.forEach((y, i) => {
    const next = out[i + 1]?.onset[0]?.base;
    y.coda = y.coda.filter((c, j) => c.base !== (y.coda[j + 1]?.base ?? next) && !(j === 0 && c.base === GLIDE_OF[y.vowel.base]));
  });
  // A one-syllable name needs a closing consonant to read as a name, not a particle.
  if (count === 1 && !out[0].coda.length) out[0].coda.push(bare(pickSound(rand, p.consonants)));
  return out;
}

const spelled = ({ ipa, base }: Sound) => {
  const letters = ROMAN[base] ?? base;
  if (VOWEL_BASES.has(base)) return ipa.includes('ː') ? letters + letters : letters;
  if (ipa.includes('ʼ')) return `${letters}ʼ`;
  return ipa.includes('ʰ') ? `${letters}h` : letters;
};

/** A name in plain Latin letters: the line every tag can show whatever fonts load. */
export function romanise(name: Syllable[]): string {
  const text = name.flatMap((y) => [...y.onset, y.vowel, ...y.coda].map(spelled)).join('');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** FNV-1a: an id string as a 32-bit seed. */
function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

const REDRAWS_PER_LENGTH = 8;

/** The imagined name of one person or village. Same request and data, same name. */
export function imaginedName(data: NameData, { lat, lon, year, id, kind, rowId }: NameRequest): ImaginedName {
  const rand = rng(hash(`${kind}:${id}`));
  const here = { lat, lon: wrapLon(lon) };
  const rows = rowsHere(data.sounds, lat, lon, year);
  // Always drawn when there is a choice, so naming the same row by `rowId` leaves the name unchanged.
  const drawn = rows.length ? rows[Math.floor(rand() * rows.length)] : undefined;
  const row = rowId === undefined ? drawn : data.sounds.rows.find((r) => r.id === rowId);
  const profile = profileFor(data, here, year, row, rand);

  // Redraw a name that is a real famous one; grow it if that keeps happening.
  for (let attempt = 0; ; attempt++) {
    const name = syllables(rand, profile, kind, Math.floor(attempt / REDRAWS_PER_LENGTH));
    const roman = romanise(name);
    if (!isTakenName(roman)) {
      // A row id this table does not have is still the caller's row; only its language is unknown here.
      return { roman, syllables: name, rowId: rowId === undefined ? (drawn?.id ?? null) : rowId, shape: profile.shape, source: profile.source };
    }
  }
}
