import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import path from 'path';

import type { ExpansionData } from './languageExpansions';
import { imaginedName, type NameData, type NameKind, type NameSounds } from './names';
import { parseName, ROW_SCRIPTS, SCRIPT_TABLES, ScriptCode, spell, UNWRITTEN, VOWELS, writeName } from './scripts';
import expansions from '@/public/languages/expansions.json';
import sounds from '@/public/names/sounds.json';
import manifest from '@/public/fonts/scripts/manifest.json';

const SPELLED = Object.keys(SCRIPT_TABLES) as Exclude<ScriptCode, 'Latn'>[];

// A man called Karishum and a village called Talone in every script. The signs are research 0031's rules.tsv, whose
// tables were built from Unicode names independently of ours.
const EXPECTED: Record<Exclude<ScriptCode, 'Latn'>, [person: string, village: string]> = {
  Xsux: ['𒁹𒅗𒊑𒋗𒌝', '𒌷𒋫𒇻𒉈'], // cuneiform, read silently: DISH before a man, URU before a town
  Xpeo: ['𐎣𐎼𐏁𐎶', '𐎫𐎾𐎴'],
  Egyp: ['𓎡𓄿𓂋𓇋𓈙𓅱𓅓𓀀', '𓏏𓄿𓃭𓅱𓈖𓇋𓊖'],
  Copt: ['Ⲕⲁⲣⲓϣⲟⲩⲙ', 'Ⲧⲁⲗⲟⲛⲉ'],
  Linb: ['𐀏𐀪𐀱', '𐀲𐀫𐀚'],
  Phnx: ['𐤊𐤓𐤔𐤌', '𐤕𐤋𐤍'],
  Armi: ['𐡊𐡓𐡔𐡌', '𐡕𐡋𐡍'],
  Sarb: ['𐩫𐩧𐩦𐩣', '𐩩𐩡𐩬'],
  Hebr: ['כארישום', 'תאלוני'],
  Syrc: ['ܟܐܪܝܫܘܡ', 'ܬܐܠܘܢܝ'],
  Grek: ['Καρισουμ', 'Ταλονε'],
  Runr: ['ᚲᚨᚱᛁᛊᚢᛗ', 'ᛏᚨᛚᛟᚾᛖ'],
  Ogam: ['᚛ᚉᚐᚏᚔᚄᚒᚋ᚜', '᚛ᚈᚐᚂᚑᚅᚓ᚜'],
  Cyrl: ['Каришум', 'Талоне'],
  Geor: ['ქარიშუმ', 'თალონე'],
  Armn: ['Կարիշում', 'Տալոնե'],
  Brah: ['𑀓𑀭𑀺𑀰𑀼𑀫𑁆', '𑀢𑀮𑁄𑀦𑁂'],
  Deva: ['करिशुम्', 'तलोने'],
  Beng: ['করিশুম্', 'তলোনে'],
  Taml: ['கரிஷும்', 'தலொநெ'],
  Tibt: ['ཀ་རི་ཤུམ', 'ཏ་ལོ་ནེ'],
  Hani: ['卡利舒姆', '塔洛內'],
  Hang: ['카리숨', '타로네'],
  Hira: ['かりすん', 'たろね'],
  Tglg: ['ᜃᜎᜒᜐᜓ', 'ᜆᜎᜓᜈᜒ'],
  Ethi: ['ካሪሹም', 'ታሎኔ'],
  Tfng: ['ⴽⵔⵛⵎ', 'ⵜⵍⵏ'],
  Arab: ['كاريشوم', 'تالوني'],
  Cher: ['ᎧᎵᏑ', 'ᏔᎶᏁ'],
  Cans: ['ᑲᕆᔓ', 'ᑕᓗᓀ'],
};

describe('spelling, per script', () => {
  it.each(SPELLED)('%s writes a person and a village', (script) => {
    const [person, village] = EXPECTED[script];
    expect(spell(script, 'Karishum', 'person')).toBe(person);
    expect(spell(script, 'Talone', 'village')).toBe(village);
  });

  it('keeps the romanised name as the Latin spelling', () => {
    expect(spell('Latn', 'Karishum', 'person')).toBe('Karishum');
  });

  it.each([
    ['Hebr', 'Malak', 'מאלאך', 'Hebrew closes a word with the final form'],
    ['Grek', 'Manos', 'Μανος', 'Greek closes a word with final sigma'],
    ['Phnx', 'Ada', '𐤀𐤃', 'an abjad marks a first vowel with the glottal letter'],
    ['Arab', 'Ila', 'ايلا', 'Arabic writes vowels as long-vowel letters'],
    ['Linb', 'Konsos', '𐀒𐀰', 'Linear B leaves closing consonants out'],
    ['Deva', 'Bhatha', 'भथ', 'bh and th are the aspirate letters'],
    ['Deva', 'Priya', 'प्रिय', 'a cluster is joined by the virama'],
    ['Tglg', 'Kan', 'ᜃ', 'Baybayin leaves closing consonants out'],
    ['Hira', 'Kanta', 'かんた', 'kana closes with n'],
    ['Hira', 'Yiye', 'いえ', 'Japanese has no yi or ye apart from i and e'],
    ['Linb', 'Yiwu', '𐀂𐀄', 'Linear B has no yi or wu sign either'],
    ['Taml', 'Kaʼ', 'க', 'a sound with no letter leaves no stray virama'],
    ['Hani', 'Shi', '希', 'characters used for their sound'],
  ] as const)('%s %s → %s: %s', (script, name, written, _why) => {
    expect(spell(script, name, 'person')).toBe(written);
  });

  it('writes a two-word name as two words', () => {
    expect(spell('Grek', 'Ana Talo', 'village')).toBe('Ανα Ταλο');
  });

  it('gives nothing for a name with no vowel', () => {
    expect(spell('Grek', 'Mm', 'person')).toBeNull();
  });
});

describe('reading a romanised name', () => {
  const sounds = (name: string) =>
    parseName(name)[0].map((y) => [...y.onset.map((x) => x.sound), y.v, ...y.coda.map((x) => x.sound)].join('.'));

  it('reads digraphs as one sound', () => {
    expect(sounds('Shazhachatsa')).toEqual(['ʃ.a', 'ʒ.a', 'tʃ.a', 'ts.a']);
    expect(sounds('Khangnyë')).toEqual(['x.a.ŋ', 'ɲ.ə']);
  });

  it('gives a consonant to the vowel after it and keeps stop + liquid together', () => {
    expect(sounds('Ankatra')).toEqual(['a.n', 'k.a', 't.r.a']);
  });

  it('reads a doubled vowel once, an ejective mark as nothing and an unknown accent as its letter', () => {
    expect(sounds('Kʼaaté')).toEqual(['k.a', 't.e']);
  });

  it('splits words on spaces and hyphens', () => {
    expect(parseName('Al-Ubaid Tell')).toHaveLength(3);
  });
});

describe('with the name generator, on the shipped data', () => {
  const data: NameData = { sounds: sounds as unknown as NameSounds, expansions: expansions as unknown as ExpansionData };
  const nameAt = (lat: number, lon: number, year: number, kind: NameKind = 'person', id = 'x') =>
    writeName(imaginedName(data, { lat, lon, year, kind, id }), kind);

  it('writes a name from Ur in cuneiform and one from Knossos in Linear B', () => {
    expect(nameAt(30.96, 46.1, -2100)).toMatchObject({ script: 'Xsux', why: null });
    expect(nameAt(30.96, 46.1, -2100).inScript).toMatch(/^𒁹./u);
    expect(nameAt(35.3, 25.16, -1400).script).toBe('Linb');
  });

  it('gives no script line where nobody is known to have written', () => {
    expect(nameAt(45.05, 1.17, -15000)).toMatchObject({ script: null, why: null, inScript: null });
  });

  it('says why when the script in use cannot be written, and adds no second line to Latin', () => {
    const tikal = nameAt(17.22, -89.62, 700, 'village');
    expect(tikal).toMatchObject({ script: null, inScript: null });
    expect(tikal.why).toContain('Unicode');
    expect(nameAt(41.9, 12.5, 100)).toMatchObject({ script: 'Latn', why: null, inScript: null });
  });

  it('says for every row of the table what it writes', () => {
    const ids = sounds.rows.map((r) => r.id).sort();
    expect([...Object.keys(ROW_SCRIPTS), ...Object.keys(UNWRITTEN)].sort()).toEqual(ids);
    expect(new Set(Object.values(ROW_SCRIPTS))).toEqual(new Set([...SPELLED, 'Latn']));
  });

  it('writes 40 generated names for every row it can, all held by the font', () => {
    for (const row of sounds.rows) {
      const script = ROW_SCRIPTS[row.id];
      if (!script || script === 'Latn') continue;
      const [south, west, north, east] = row.boxes[0];
      const held = new Set(manifest[script].chars);
      for (let i = 0; i < 40; i++) {
        const request = { lat: (south + north) / 2, lon: (west + east) / 2, year: row.to, kind: 'person' as const };
        const name = imaginedName(data, { ...request, id: `${row.id}:${i}`, rowId: row.id });
        const { inScript } = writeName(name, 'person');
        expect([row.id, name.roman, inScript]).not.toContain(null);
        expect([...inScript!].filter((char) => char !== ' ' && !held.has(char))).toEqual([]);
      }
    }
  });
});

describe('fonts', () => {
  const folder = path.join(__dirname, '../public/fonts/scripts');
  // Every sound as a lone, first, middle and closing consonant, with every vowel.
  const sounds =
    'p b t d k g q f v s z h m n l r j w c x y sh zh ch ts dz tl kh gh th dh lh ng ny kp gb ph bh jh chh ḥ ʿ ʼ ǃ'.split(' ');
  const vowels = VOWELS.map((v) => (v === 'ə' ? 'ë' : v));
  const names = sounds.flatMap((s) =>
    vowels.flatMap((v) => [`${s}${v}`, `${v}${s}`, `${s}${s}${v}${s}`, `${v}${s}${s}a`, `${s}ra${v}${s}`, v]),
  );

  it.each(SPELLED)('%s: the shipped subset holds every character it can be asked for', (script) => {
    const held = new Set(manifest[script].chars);
    const written = names.map((name) => `${spell(script, name, 'person')} ${spell(script, name, 'village')}`).join('');
    expect([...new Set(written)].filter((char) => char !== ' ' && !held.has(char))).toEqual([]);
  });

  it('has one intact font file per script', () => {
    expect(Object.keys(manifest).sort()).toEqual([...SPELLED].sort());
    for (const script of SPELLED) {
      const bytes = readFileSync(path.join(folder, `${script}.woff2`));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest[script].sha256);
    }
  });
});
