// Profile -> a name, as syllables of sounds; and the name in plain Latin letters (the romanised line every tag gets).
// Name = Syllable[]; Syllable = { onset: Seg[], v: Seg, coda: Seg[] }; Seg = { ipa, base }.
// Deterministic: everything random comes from `rand`, seeded by the person's or village's id.

/** FNV-1a then mulberry32: the same id always gives the same stream. */
export function seeded(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Common sounds dominate (weight squared), and long or otherwise marked segments are rarer still, so a name reads as ordinary
// in its language rather than a tour of its rarest sounds.
const weightOf = (s) => s.w * s.w * (/[ːʼʰʷʲˤ̃]/.test(s.ipa) ? 0.3 : 1);
function pick(rand, items) {
  const total = items.reduce((a, s) => a + weightOf(s), 0);
  let r = rand() * total;
  for (const s of items) if ((r -= weightOf(s)) <= 0) return s;
  return items[items.length - 1];
}

const LIQUID_GLIDE = new Set(['r', 'l', 'w', 'j']);
const STOP = new Set(['p', 'b', 't', 'd', 'k', 'g', 'q']);
// Sounds that rarely start a word anywhere; skipped as onsets so names do not open with them.
const RARE_ONSET = new Set(['ŋ', 'ʔ']);

/** WALS 12A: 1 simple = (C)V; 2 moderately complex = CVC, or CCV with a liquid or glide second; 3 complex = longer clusters. */
function syllable(rand, p, first) {
  const C = p.consonants.filter((s) => !(first && RARE_ONSET.has(s.base)));
  const onset = [];
  if (C.length && rand() < (first ? 0.8 : 0.92)) onset.push(pick(rand, C));
  if (p.shape >= 2 && onset.length && STOP.has(onset[0].base) && rand() < (p.shape === 3 ? 0.2 : 0.08)) {
    const lg = p.consonants.filter((s) => LIQUID_GLIDE.has(s.base));
    if (lg.length) onset.push(pick(rand, lg));
  }
  const v = pick(rand, p.vowels);
  // In a cluster, a glide before its own vowel (bji, kwu) reads as a stutter: drop the glide.
  if (onset.length > 1 && ((onset.at(-1).base === 'j' && v.base === 'i') || (onset.at(-1).base === 'w' && v.base === 'u'))) onset.pop();
  const coda = [];
  if (p.shape >= 2 && rand() < (p.shape === 3 ? 0.35 : 0.25)) coda.push(pick(rand, p.consonants));
  if (p.shape === 3 && coda.length && rand() < 0.08) coda.push(pick(rand, p.consonants.filter((s) => STOP.has(s.base)).concat(coda)));
  return { onset, v, coda };
}

/** Syllables per name: open-syllable (shape 1) languages get longer names, cluster-heavy ones shorter; villages one more.
 * Length is the only person/village difference (no invented words for "town" or "son of"). */
const LENGTHS = { 1: [2, 2, 3, 3, 4], 2: [2, 2, 2, 3, 3], 3: [1, 2, 2, 2, 3] };
export function makeName(rand, profile, kind) {
  const n = LENGTHS[profile.shape][Math.floor(rand() * 5)] + (kind === 'village' && rand() < 0.6 ? 1 : 0);
  const syls = [];
  for (let i = 0; i < n; i++) syls.push(syllable(rand, profile, i === 0));
  // A one-syllable name needs a coda or a cluster to read as a name, not a particle.
  if (n === 1 && !syls[0].coda.length && profile.consonants.length) syls[0].coda.push(pick(rand, profile.consonants));
  return syls;
}

// ---------- romanised form ----------
const ROMAN = {
  ʃ: 'sh', ʒ: 'zh', tʃ: 'ch', dʒ: 'j', ts: 'ts', dz: 'dz', x: 'kh', ɣ: 'gh', ħ: 'ḥ', ʕ: 'ʿ', ʔ: 'ʼ', ŋ: 'ng', ɲ: 'ny',
  θ: 'th', ð: 'dh', ɬ: 'lh', tɬ: 'tl', j: 'y', ə: 'ë', ǀ: 'ǀ', ǃ: 'ǃ', ǁ: 'ǁ', ǂ: 'ǂ', ʘ: 'ʘ', kp: 'kp', gb: 'gb',
};
function romanSeg(s) {
  let out = ROMAN[s.base] ?? s.base;
  if (/ʼ/.test(s.ipa) && !isVowelBase(s.base)) out += 'ʼ';
  else if (/ʰ/.test(s.ipa)) out += 'h';
  if (/ː/.test(s.ipa)) out = isVowelBase(s.base) ? out + out : out;
  return out;
}
const isVowelBase = (b) => 'aeiouə'.includes(b);

export function romanise(name) {
  const s = name.map((y) => [...y.onset, y.v, ...y.coda].map(romanSeg).join('')).join('');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** IPA for the trail: syllables joined with dots. */
export const ipaOf = (name) => name.map((y) => [...y.onset, y.v, ...y.coda].map((s) => s.ipa).join('')).join('.');
