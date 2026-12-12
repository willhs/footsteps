// Place + year -> which script (or none), and a name's sounds -> that script.
// ScriptRow = { id, iso, name, boxes: [south, west, north, east][], from, to (CE years, negative BCE),
//               wrote?: { language, groups: Glottolog ids, nearest living relatives first }  (the language the script wrote here),
//               spell: key into SPELL_BUILDERS | null, why (when spell is null), source }
// Invariants: from < to; a row says only "this script was in use somewhere in this rough area in these years"
// (the dates are sourced, the boxes are drawn by hand); a row with spell null still names the script (romanised only).
import { ch, byPattern } from './raw.mjs';

// Sources: Wikipedia infobox "time" fields and article text, read 2026-12-12, cited by revision id.
const W = (article, rev, time) => `Wikipedia "${article}" rev ${rev}: ${time}`;

// prettier-ignore
export const TABLE = [
  { id: 'cuneiform-mesopotamia', iso: 'Xsux', name: 'Cuneiform', boxes: [[29, 40, 37.5, 49]], from: -2900, to: 100, wrote: { language: 'Akkadian (and Sumerian, which has no living relatives)', groups: ['semi1276'] }, spell: 'cuneiform', source: W('Cuneiform', 1388905274, 'c. 2900 BC - 100 AD') },
  { id: 'cuneiform-hittite', iso: 'Xsux', name: 'Cuneiform (Hittite)', boxes: [[36, 28, 42, 40]], from: -1650, to: -1180, spell: 'cuneiform', source: W('Hittites', 1390053551, 'states from before 1750 BC; splintered at the end of the 12th century BC') + '; ' + W('Hittite cuneiform', 1341776131, 'clay tablets of the 2nd millennium BC') },
  { id: 'cuneiform-elam', iso: 'Xsux', name: 'Cuneiform (Elamite)', boxes: [[29, 47, 34, 55]], from: -2500, to: -330, spell: 'cuneiform', source: W('Elamite language', 1386977096, 'recorded 2600 BC to AD 330') + '; ' + W('Elam', 1389895810, 'written in a cuneiform adapted from Akkadian') },
  { id: 'old-persian', iso: 'Xpeo', name: 'Old Persian cuneiform', boxes: [[27, 44, 38, 62]], from: -525, to: -330, wrote: { language: 'Old Persian', groups: ['iran1269'] }, spell: 'oldPersian', source: W('Old Persian cuneiform', 1389951702, '525 BC - 330 BC') },
  { id: 'egyptian', iso: 'Egyp', name: 'Egyptian hieroglyphs', boxes: [[22, 29, 31.6, 34]], from: -3250, to: 400, wrote: { language: 'Egyptian', groups: ['egyp1245', 'afro1255'] }, spell: 'egyptian', source: W('Egyptian hieroglyphs', 1390405924, 'c. 3250 BC - 400 AD') },
  { id: 'coptic', iso: 'Copt', name: 'Coptic', boxes: [[22, 29, 31.6, 34]], from: 200, to: 1100, wrote: { language: 'Coptic (Egyptian)', groups: ['egyp1245', 'afro1255'] }, spell: 'coptic', source: W('Coptic alphabet', 1375768182, '2nd century AD to present (liturgy)') + '; 1100 as an end of everyday use is background' },
  { id: 'linear-b', iso: 'Linb', name: 'Linear B', boxes: [[34.8, 20.5, 39, 26.5]], from: -1450, to: -1200, wrote: { language: 'Mycenaean Greek', groups: ['gree1276'] }, spell: 'linearB', source: W('Linear B', 1381263317, 'c. 1450 - 1200 BC') },
  { id: 'phoenician', iso: 'Phnx', name: 'Phoenician', boxes: [[31, 33, 37, 37]], from: -1050, to: -146, wrote: { language: 'Phoenician', groups: ['semi1276'] }, spell: 'phoenician', source: W('Phoenician alphabet', 1390272982, 'c. 1050 - 146 BC') },
  { id: 'punic', iso: 'Phnx', name: 'Phoenician (Punic)', boxes: [[33, 8, 38, 12], [36, 8, 41, 16], [36, -7, 38, -1]], from: -800, to: -146, wrote: { language: 'Punic', groups: ['semi1276'] }, spell: 'phoenician', source: W('Punic language', 1386498870, '"from the 8th century BC"; ends with Carthage, 146 BC (Phoenician alphabet infobox)') },
  { id: 'aramaic', iso: 'Armi', name: 'Aramaic', boxes: [[29, 35, 38, 60]], from: -800, to: 600, wrote: { language: 'Aramaic', groups: ['semi1276'] }, spell: 'aramaic', source: W('Aramaic alphabet', 1385847781, '800 BC to AD 600') },
  { id: 'old-south-arabian', iso: 'Sarb', name: 'Old South Arabian', boxes: [[12, 42, 19, 53]], from: -1200, to: 600, wrote: { language: 'Old South Arabian', groups: ['semi1276'] }, spell: 'oldSouthArabian', source: W('Ancient South Arabian script', 1390274702, 'late 2nd millennium BCE to 6th century CE') },
  { id: 'hebrew', iso: 'Hebr', name: 'Hebrew', boxes: [[29.5, 34, 33.5, 36]], from: -150, to: 1900, wrote: { language: 'Hebrew and Aramaic', groups: ['semi1276'] }, spell: 'hebrew', source: W('Hebrew alphabet', 1386026809, '2nd-1st century BCE to present') },
  { id: 'syriac', iso: 'Syrc', name: 'Syriac', boxes: [[33, 36, 38, 45]], from: 1, to: 1900, wrote: { language: 'Syriac', groups: ['semi1276'] }, spell: 'syriac', source: W('Syriac alphabet', 1382951820, 'c. 1st century CE - present') },
  { id: 'greek-aegean', iso: 'Grek', name: 'Greek', boxes: [[35, 19, 42, 30]], from: -800, to: 1900, wrote: { language: 'Greek', groups: ['gree1276'] }, spell: 'greek', source: W('Greek alphabet', 1390320276, 'c. 800 BC - present') },
  { id: 'greek-hellenistic', iso: 'Grek', name: 'Greek', boxes: [[29, 25, 42, 45]], from: -330, to: 640, spell: 'greek', source: W('Hellenistic period', 1388633137, '323 - 30 BC') + '; ' + W('Muslim conquest of Egypt', 1386924749, '639 - 642') },
  { id: 'latin-italy', iso: 'Latn', name: 'Latin', boxes: [[37, 7, 46.5, 19]], from: -700, to: 1900, wrote: { language: 'Latin', groups: ['roma1334'] }, spell: 'latin', source: W('Latin alphabet', 1390298088, 'c. 700 BC - present') },
  { id: 'latin-west', iso: 'Latn', name: 'Latin', boxes: [[36, -10, 44, 4], [42, -5, 51, 8], [50, -6, 56, 2]], from: 1, to: 1900, spell: 'latin', source: W('Roman Britain', 1390504275, '43 - c. 410 AD') + '; ' + W('Roman Gaul', 1387006929, '1st century BC to 5th century AD') + '; ' + W('Spread of the Latin script', 1383018831, 'spread with the Roman Empire to Iberia and western Europe') },
  { id: 'latin-central-north', iso: 'Latn', name: 'Latin', boxes: [[45, 6, 55, 25], [55, 5, 71, 31]], from: 1000, to: 1900, spell: 'latin', source: W('Christianization of Poland', 1377515705, '966') + '; ' + W('History of Christianity in Hungary', 1374568990, 'King Stephen, 997-1038') + '; ' + W('Christianization of Scandinavia', 1388062189, '11th-12th century') },
  { id: 'latin-mexico', iso: 'Latn', name: 'Latin', boxes: [[14, -106, 24, -86]], from: 1520, to: 1900, spell: 'latin', source: 'arrival year from the cited expansions table (public/languages/expansions.json)' },
  { id: 'latin-andes-brazil', iso: 'Latn', name: 'Latin', boxes: [[-20, -80, 0, -65], [-25, -50, -3, -34]], from: 1532, to: 1900, spell: 'latin', source: 'arrival year from the cited expansions table (public/languages/expansions.json)' },
  { id: 'latin-philippines', iso: 'Latn', name: 'Latin', boxes: [[5, 117, 19, 127]], from: 1593, to: 1900, spell: 'latin', source: W('Doctrina Christiana', 1384359043, 'printed in Manila, 1593') },
  { id: 'latin-north-america', iso: 'Latn', name: 'Latin', boxes: [[30, -85, 47, -65]], from: 1607, to: 1900, spell: 'latin', source: 'arrival year from the cited expansions table (public/languages/expansions.json)' },
  { id: 'latin-australia', iso: 'Latn', name: 'Latin', boxes: [[-40, 140, -25, 154]], from: 1788, to: 1900, spell: 'latin', source: 'arrival year from the cited expansions table (public/languages/expansions.json)' },
  { id: 'latin-new-zealand', iso: 'Latn', name: 'Latin', boxes: [[-47, 166, -34, 179]], from: 1840, to: 1900, spell: 'latin', source: 'arrival year from the cited expansions table (public/languages/expansions.json)' },
  { id: 'runes', iso: 'Runr', name: 'Runes (Elder Futhark)', boxes: [[53.5, 5, 64, 20]], from: 150, to: 800, wrote: { language: 'early Germanic', groups: ['germ1287'] }, spell: 'runes', source: W('Elder Futhark', 1388892399, '2nd to 8th centuries') },
  { id: 'ogham', iso: 'Ogam', name: 'Ogham', boxes: [[51.3, -10.7, 55.5, -5.4]], from: 300, to: 1000, wrote: { language: 'Primitive Irish', groups: ['goid1240'] }, spell: 'ogham', source: W('Ogham', 1385130347, 'c. 4th-10th centuries') },
  { id: 'cyrillic', iso: 'Cyrl', name: 'Cyrillic', boxes: [[41, 22, 45, 29], [45, 25, 62, 60]], from: 893, to: 1900, spell: 'cyrillic', source: W('Early Cyrillic alphabet', 1388263059, 'from c. 893 in Bulgaria') },
  { id: 'georgian', iso: 'Geor', name: 'Georgian', boxes: [[41, 40, 43.6, 46.7]], from: 430, to: 1900, spell: 'georgian', source: W('Georgian scripts', 1389435325, 'AD 430 - present') },
  { id: 'armenian', iso: 'Armn', name: 'Armenian', boxes: [[38.5, 43, 41.3, 46.6]], from: 405, to: 1900, spell: 'armenian', source: W('Armenian alphabet', 1389744474, 'AD 405 to present') },
  { id: 'brahmi', iso: 'Brah', name: 'Brahmi', boxes: [[8, 68, 32, 92]], from: -300, to: 500, wrote: { language: 'Prakrits (Indo-Aryan)', groups: ['indo1321'] }, spell: 'brahmi', source: W('Brahmi script', 1385416860, 'at least by the 3rd century BCE to 5th century CE') },
  { id: 'kharosthi', iso: 'Khar', name: 'Kharosthi', boxes: [[30, 65, 37, 75]], from: -400, to: 400, spell: null, why: 'no spelling rule written yet', source: W('Kharosthi', 1390952265, '4th century BCE - 4th century CE') },
  { id: 'devanagari', iso: 'Deva', name: 'Devanagari', boxes: [[20, 68, 31, 86]], from: 1000, to: 1900, wrote: { language: 'Indo-Aryan languages', groups: ['indo1321'] }, spell: 'devanagari', source: W('Devanagari', 1390271973, '11th century to present') },
  { id: 'bengali', iso: 'Beng', name: 'Bengali', boxes: [[21, 86, 27, 93]], from: 1100, to: 1900, wrote: { language: 'Bengali and Assamese', groups: ['indo1321'] }, spell: 'bengali', source: W('Bengali-Assamese script', 1389887932, 'c. 1100 - present') },
  { id: 'tamil', iso: 'Taml', name: 'Tamil', boxes: [[8, 76, 14, 81]], from: 650, to: 1900, wrote: { language: 'Tamil', groups: ['drav1251'] }, spell: 'tamil', source: W('Tamil script', 1391072201, 'c. 7th century CE - present') },
  { id: 'sinhala', iso: 'Sinh', name: 'Sinhala', boxes: [[5.5, 79.5, 10, 82]], from: 750, to: 1900, spell: null, why: 'no spelling rule written yet', source: W('Sinhala script', 1390972970, '8th century CE - present') },
  { id: 'tibetan', iso: 'Tibt', name: 'Tibetan', boxes: [[27, 78, 36, 100]], from: 640, to: 1900, wrote: { language: 'Tibetan', groups: ['sino1245'] }, spell: 'tibetan', source: W('Tibetan script', 1374011349, 'c. 640 - present') },
  { id: 'han-core', iso: 'Hani', name: 'Chinese characters', boxes: [[32, 105, 40, 120]], from: -1250, to: -222, wrote: { language: 'Chinese', groups: ['sini1245'] }, spell: 'han', source: W('Chinese characters', 1386170335, 'c. 13th century BCE - present') + '; ' + W('Oracle bone script', 1387651602, 'c. 1250 - 1050 BC') },
  { id: 'han-china', iso: 'Hani', name: 'Chinese characters', boxes: [[20, 98, 42, 125]], from: -221, to: 1900, wrote: { language: 'Chinese', groups: ['sini1245'] }, spell: 'han', source: W('Chinese characters', 1386170335, 'c. 13th century BCE - present') + '; ' + W('Oracle bone script', 1387651602, 'c. 1250 - 1050 BC') + '; ' + W('Qin dynasty', 1385759621, 'unification 221 BC') },
  { id: 'han-korea', iso: 'Hani', name: 'Chinese characters (Hanja)', boxes: [[33, 124, 43, 131]], from: -400, to: 1900, wrote: { language: 'Korean and Literary Chinese', groups: ['kore1284'] }, spell: 'han', source: W('Hanja', 1378452511, '400 BC - present') },
  { id: 'hangul', iso: 'Hang', name: 'Hangul', boxes: [[33, 124, 43, 131]], from: 1443, to: 1900, wrote: { language: 'Korean', groups: ['kore1284'] }, spell: 'hangul', source: W('Hangul', 1386945327, '1443 or 1444 to present') },
  { id: 'han-japan', iso: 'Hani', name: "Chinese characters (man'yogana)", boxes: [[30, 129, 46, 146]], from: 650, to: 1900, wrote: { language: 'Old Japanese', groups: ['japo1237'] }, spell: 'han', source: W("Man'yōgana", 1382797243, 'c. 650 CE to Meiji era') },
  { id: 'kana', iso: 'Hira', name: 'Hiragana', boxes: [[30, 129, 46, 146]], from: 800, to: 1900, wrote: { language: 'Japanese', groups: ['japo1237'] }, spell: 'hiragana', source: W('Hiragana', 1390228741, 'c. 800 - present') },
  { id: 'chu-nom', iso: 'Hani', name: 'Chu Nom', boxes: [[8, 102, 23, 110]], from: 1200, to: 1900, spell: 'han', source: W('Chữ Nôm', 1388871373, '13th century - 20th century') },
  { id: 'mongolian', iso: 'Mong', name: 'Mongolian', boxes: [[41, 87, 53, 120]], from: 1204, to: 1900, spell: null, why: 'written top to bottom; a sideways tag is a design question first', source: W('Mongolian script', 1389854485, 'c. 1204 - 1941 (common use)') },
  { id: 'old-turkic', iso: 'Orkh', name: 'Old Turkic', boxes: [[42, 85, 55, 120]], from: 700, to: 1000, spell: null, why: 'letters change with vowel harmony; no rule written yet', source: W('Old Turkic script', 1387624495, '8th to 10th centuries') },
  { id: 'khmer', iso: 'Khmr', name: 'Khmer', boxes: [[10, 102, 15, 108]], from: 611, to: 1900, spell: null, why: 'no spelling rule written yet', source: W('Khmer script', 1389671709, 'c. 611 - present') },
  { id: 'burmese', iso: 'Mymr', name: 'Burmese', boxes: [[10, 92, 28, 101]], from: 1035, to: 1900, spell: null, why: 'no spelling rule written yet', source: W('Burmese alphabet', 1387328803, 'c. 984 or 1035 - present') },
  { id: 'thai', iso: 'Thai', name: 'Thai', boxes: [[6, 97, 20, 106]], from: 1283, to: 1900, spell: null, why: 'no spelling rule written yet (tone classes)', source: W('Thai script', 1389583464, '1283 - present') },
  { id: 'kawi', iso: 'Kawi', name: 'Kawi (Old Javanese)', boxes: [[-9, 105, -5, 115]], from: 750, to: 1550, spell: null, why: 'no spelling rule written yet', source: W('Kawi script', 1376058337, 'c. 8th-16th century') },
  { id: 'baybayin', iso: 'Tglg', name: 'Baybayin', boxes: [[12, 119, 19, 125]], from: 1300, to: 1700, spell: 'baybayin', source: W('Baybayin', 1387932685, 'c. 1300 - present') + '; "widely used in Luzon during and prior to the 16th and 17th centuries" (summary)' },
  { id: 'geez', iso: 'Ethi', name: "Ge'ez", boxes: [[3, 33, 18, 44]], from: 100, to: 1900, wrote: { language: "Ge'ez", groups: ['ethi1244', 'semi1276'] }, spell: 'ethiopic', source: W('Geʽez script', 1390304250, 'c. 1st century CE to present') + ' (an abjad first; spelled here as the later abugida)' },
  { id: 'meroitic', iso: 'Merc', name: 'Meroitic', boxes: [[15, 30, 22, 35]], from: -300, to: 600, spell: null, why: 'no spelling rule written yet', source: W('Meroitic script', 1389851439, '300 BC - 600 AD') },
  { id: 'libyco-berber', iso: 'Tfng', name: 'Libyco-Berber', boxes: [[27, -10, 37, 12], [27, -18.5, 29.5, -13]], from: -500, to: 600, wrote: { language: 'ancient Berber', groups: ['berb1260'] }, spell: 'tifinagh', source: W('Libyco-Berber alphabet', 1382352877, 'sometime during the first millennium BC to the 4th-7th century AD') + '; drawn with Tifinagh letters (Unicode has no separate Libyco-Berber)' },
  { id: 'tifinagh-sahara', iso: 'Tfng', name: 'Tifinagh', boxes: [[15, -5, 27, 12]], from: 600, to: 1900, wrote: { language: 'Tuareg (Berber)', groups: ['berb1260'] }, spell: 'tifinagh', source: W('Tifinagh', 1390203414, '6th century BCE (start)') + '; Tuareg use to the present (summary)' },
  { id: 'arabic-arabia', iso: 'Arab', name: 'Arabic', boxes: [[16, 39, 32, 60], [12, 42.5, 16, 60]], from: 300, to: 1900, wrote: { language: 'Arabic', groups: ['semi1276'] }, spell: 'arabic', source: W('Arabic alphabet', 1389903055, '3rd century CE - present') },
  { id: 'arabic-conquests', iso: 'Arab', name: 'Arabic', boxes: [[22, 25, 38, 50], [25, 44, 40, 63]], from: 640, to: 1900, spell: 'arabic', source: W('Early Muslim conquests', 1389392416, 'Syria 634-641, Mesopotamia and Persia 633-651') + '; ' + W('Muslim conquest of Egypt', 1386924749, '639 - 642') },
  { id: 'arabic-maghreb', iso: 'Arab', name: 'Arabic', boxes: [[27, -10, 37, 12]], from: 670, to: 1900, spell: 'arabic', source: 'Maghreb 670 from the cited expansions table (public/languages/expansions.json)' },
  { id: 'arabic-al-andalus', iso: 'Arab', name: 'Arabic', boxes: [[36, -10, 42, 0]], from: 711, to: 1492, spell: 'arabic', source: W('Al-Andalus', 1387918190, '711 to 1492') },
  { id: 'arabic-central-asia-anatolia', iso: 'Arab', name: 'Arabic script', boxes: [[35, 55, 45, 75], [36, 26, 42, 45]], from: 1071, to: 1900, spell: 'arabic', source: W('Ottoman Turkish alphabet', 1381657753, '1299-1928') + '; Anatolia 1071 and Central Asia from the cited expansions table (Turkic rows)' },
  { id: 'ajami-sahel', iso: 'Arab', name: 'Arabic script (Ajami)', boxes: [[10, -17, 18, 15]], from: 1000, to: 1900, spell: 'arabic', source: W('Ajami script', 1388999463, 'c. 10th c. to the present') },
  { id: 'jawi', iso: 'Arab', name: 'Arabic script (Jawi)', boxes: [[-8, 95, 7, 120]], from: 1300, to: 1900, spell: 'arabic', source: W('Jawi script', 1390449942, 'c. 9th century to the present') + '; 1300 from the Terengganu stone (1303), background' },
  { id: 'maya', iso: 'Maya', name: 'Maya script', boxes: [[14, -92, 22, -87]], from: -300, to: 1600, wrote: { language: "Classic Maya (Ch'olan)", groups: ['chol1287', 'maya1287'] }, spell: null, why: 'not in Unicode 18.0 (proposed, tentative range U+15500)', source: W('Maya script', 1390868889, '3rd century BCE to 16th century CE') },
  { id: 'zapotec', iso: null, name: 'Zapotec script', boxes: [[15, -98, 19, -95]], from: -500, to: 800, wrote: { language: 'Zapotec', groups: ['zapo1436'] }, spell: null, why: 'not in Unicode; largely undeciphered', source: W('Zapotec script', 1390467007, '5th century BCE to 8th century CE') },
  { id: 'isthmian', iso: null, name: 'Isthmian (Epi-Olmec) script', boxes: [[16, -96, 19, -93]], from: -500, to: 500, spell: null, why: 'not in Unicode; undeciphered', source: W('Isthmian script', 1388541371, 'c. 500 BCE - 500 CE') },
  { id: 'indus', iso: 'Inds', name: 'Indus script', boxes: [[22, 66, 32, 76]], from: -2800, to: -1900, spell: null, why: 'not in Unicode and undeciphered; it may not be writing', source: W('Indus script', 1391032679, 'c. 2800 - 1900 BCE') },
  { id: 'cherokee', iso: 'Cher', name: 'Cherokee syllabary', boxes: [[33, -87, 37, -82], [34, -97, 37, -94]], from: 1821, to: 1900, spell: 'cherokee', source: W('Cherokee syllabary', 1384987629, '1820s - present') },
  { id: 'cree-syllabics', iso: 'Cans', name: 'Canadian syllabics', boxes: [[49, -110, 60, -75]], from: 1840, to: 1900, spell: 'cree', source: W('Canadian syllabics', 1376858781, '1840s - present') },
  { id: 'vai', iso: 'Vaii', name: 'Vai syllabary', boxes: [[6, -12, 8, -10]], from: 1833, to: 1900, spell: null, why: 'no spelling rule written yet', source: W('Vai syllabary', 1381840024, '1830s - present') },
];

// ---------- choosing ----------
const inBox = ([s, w, n, e], lon, lat) => lat >= s && lat < n && lon >= w && lon < e;
/** Rows in use here then. Several can be: each person or village draws one (seeded), so a mixed place shows mixed scripts. */
export const rowsHere = (lon, lat, year) => TABLE.filter((r) => year >= r.from && year <= r.to && r.boxes.some((b) => inBox(b, lon, lat)));

// ---------- spelling: shared helpers ----------
/** When a script has no letter for a sound, the next sounds to try. */
const NEAR = {
  b: ['p', 'v'], p: ['b', 'f'], d: ['t'], t: ['d'], g: ['k'], k: ['g', 'q', 'x'], q: ['k'], f: ['p', 'v'], v: ['w', 'b', 'f'],
  θ: ['t', 's'], ð: ['d', 'z'], s: ['ʃ', 'ts'], z: ['s', 'dz'], ʃ: ['s', 'tʃ'], ʒ: ['ʃ', 'z', 'dʒ'], tʃ: ['ʃ', 'ts', 'k'],
  dʒ: ['dz', 'ʒ', 'j', 'g'], ts: ['s', 'tʃ', 't'], dz: ['z', 'dʒ', 'd'], x: ['h', 'k', 'ħ'], ɣ: ['g', 'x', 'h'], ħ: ['h', 'x'],
  ʕ: ['ʔ'], h: ['x', 'ħ'], m: ['n'], n: ['m'], ɲ: ['n'], ŋ: ['n', 'g'], l: ['r'], r: ['l'], ɬ: ['l', 's'], tɬ: ['t', 'l'],
  j: ['i'], w: ['u', 'v'], kp: ['k', 'p'], gb: ['g', 'b'], ǀ: ['k'], ǃ: ['k'], ǁ: ['k'], ǂ: ['k'], ʘ: ['p'],
  ə: ['e', 'a'], e: ['i', 'a'], o: ['u', 'a'], i: ['e'], u: ['o'], a: ['ə'],
};
function find(table, base, depth = 2) {
  if (table[base] !== undefined) return table[base];
  if (!depth) return undefined;
  for (const n of NEAR[base] ?? []) {
    const got = find(table, n, depth - 1);
    if (got !== undefined) return got;
  }
  return undefined;
}
const need = (name) => {
  const c = ch(name);
  if (!c) throw new Error(`no Unicode character named ${name}`);
  return c;
};
/** { base: 'NAME SUFFIX' } -> { base: character }, every name checked against UnicodeData. */
const letters = (prefix, map) => Object.fromEntries(Object.entries(map).map(([b, n]) => [b, n.split('+').map((p) => need(prefix + p)).join('')]));
const segsOf = (name) => name.flatMap((y) => [...y.onset, y.v, ...y.coda]);
const isV = (b) => 'aeiouə'.includes(b);

/** Alphabets: a letter per sound. */
function alphabet(map, { cap = true, final } = {}) {
  return (name) => {
    let s = segsOf(name).map((x) => find(map, x.base) ?? '').join('');
    if (final) s = final(s);
    return cap ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  };
}

/** Abjads: consonants only. `matres`: 'all' writes every vowel with its long-vowel letter (as foreign names are spelled), 'none' none.
 * A word-initial vowel takes the glottal-stop letter. */
function abjad(map, { matres = 'none', finals = {} } = {}) {
  return (name) => {
    const segs = segsOf(name);
    let out = '';
    segs.forEach((x, i) => {
      if (isV(x.base)) {
        if (i === 0) out += map['ʔ'] ?? '';
        if (matres === 'all') out += (x.base === 'a' || x.base === 'ə' ? (i === 0 ? '' : map.A) : x.base === 'i' || x.base === 'e' ? map.I : map.U) ?? '';
      } else out += find(map, x.base) ?? '';
    });
    const last = out.at(-1);
    return finals[last] ? out.slice(0, -1) + finals[last] : out;
  };
}

/** Brahmic abugidas: a consonant carries "a"; other vowels are signs; a bare consonant takes the virama (or, with no virama, is dropped). */
function indic({ cons, signs, indep, virama, aspirated = {}, retroflex = {} }) {
  return (name) => {
    let out = '';
    for (const y of name) {
      const cs = y.onset.map((c) => (/ʰ/.test(c.ipa) && aspirated[c.base]) || (/[ʈɖɳʂ]/.test(c.ipa) && retroflex[c.base]) || find(cons, c.base)).filter(Boolean);
      if (!cs.length) out += find(indep, y.v.base) ?? indep.a;
      else out += cs.join(virama ?? '') + (y.v.base === 'a' || y.v.base === 'ə' ? '' : find(signs, y.v.base) ?? ''); // a and ə are the inherent vowel
      if (virama) for (const c of y.coda) out += (find(cons, c.base) ?? '') + virama;
    }
    return out;
  };
}

/** Syllabaries: `cv(c, v)` gives the sign or undefined. Clusters and codas are spelled CV with an echo vowel, or dropped when `dropCoda`. */
function syllabary(cv, { vowelOnly, consOf, vowelOf, dropCoda = false, codaSign = () => undefined, echo }) {
  const sign = (c, v) => {
    for (const cc of consOf(c)) for (const vv of vowelOf(v)) if (cv(cc, vv)) return cv(cc, vv);
    return undefined;
  };
  return (name) => {
    let out = '';
    for (const y of name) {
      const v = y.v.base;
      y.onset.forEach((c, i) => {
        if (i < y.onset.length - 1) out += sign(c.base, echo ?? v) ?? '';
      });
      const last = y.onset.at(-1);
      out += (last && sign(last.base, v)) || vowelOnly(v);
      if (!dropCoda) for (const c of y.coda) out += codaSign(c.base, v) ?? sign(c.base, echo ?? v) ?? '';
    }
    return out;
  };
}

// ---------- spelling: one rule per script ----------
const L = (b) => [b, ...(NEAR[b] ?? [])];

function cuneiform() {
  const sign = byPattern(/^CUNEIFORM SIGN ([A-Z]+)$/);
  const C = { b: 'B', p: 'P', d: 'D', t: 'T', g: 'G', k: 'K', q: 'Q', l: 'L', m: 'M', n: 'N', r: 'R', s: 'S', z: 'Z', ʃ: 'SH', h: 'H', x: 'H', ħ: 'H', ts: 'Z', tʃ: 'SH', dʒ: 'Z', f: 'P', v: 'B', w: 'W', j: 'I' };
  const V = { a: 'A', e: 'E', i: 'I', u: 'U', o: 'U', ə: 'A' };
  const cv = (c, v) => sign.get(c + v);
  const spell = syllabary(cv, {
    consOf: (b) => L(b).map((x) => C[x]).filter(Boolean),
    vowelOf: (v) => [V[v], 'A', 'I', 'U'],
    vowelOnly: (v) => sign.get(V[v]) ?? sign.get('A'),
    codaSign: (b, v) => L(b).map((x) => C[x] && sign.get(V[v] + C[x])).find(Boolean),
  });
  // Determinatives, read silently: a man's name after DISH, a town's after URU.
  return (name, kind) => (kind === 'village' ? need('CUNEIFORM SIGN URU') : need('CUNEIFORM SIGN DISH')) + spell(name);
}

function egyptian() {
  const G = (n) => need('EGYPTIAN HIEROGLYPH ' + n);
  const m = {
    a: G('G001'), e: G('M017'), i: G('M017'), ə: G('M017'), o: G('G043'), u: G('G043'), w: G('G043'), j: G('M017') + G('M017'),
    b: G('D058'), p: G('Q003'), f: G('I009'), m: G('G017'), n: G('N035'), r: G('D021'), l: G('E023'), h: G('O004'), ħ: G('V028'),
    x: G('AA001'), s: G('S029'), z: G('O034'), ʃ: G('N037'), q: G('N029'), k: G('V031'), g: G('W011'), t: G('X001'), tʃ: G('V013'),
    d: G('D046'), dʒ: G('I010'), ʕ: G('D036'), ʔ: G('G001'),
  };
  const spell = alphabet(m, { cap: false });
  // Determinatives: the seated man after a person's name, the crossroads town sign after a place's.
  return (name, kind) => spell(name) + (kind === 'village' ? G('O049') : G('A001'));
}

function linearB() {
  const sign = byPattern(/^LINEAR B SYLLABLE B\d+ ([A-Z]+)$/);
  const C = { p: 'P', b: 'P', f: 'P', t: 'T', θ: 'T', d: 'D', ð: 'D', k: 'K', g: 'K', x: 'K', ɣ: 'K', q: 'Q', m: 'M', n: 'N', ɲ: 'N', ŋ: 'N', r: 'R', l: 'R', s: 'S', z: 'Z', ʃ: 'S', ʒ: 'Z', ts: 'Z', dz: 'Z', tʃ: 'Z', dʒ: 'Z', j: 'J', w: 'W', v: 'W' };
  const V = { a: 'A', e: 'E', i: 'I', o: 'O', u: 'U', ə: 'E' };
  // Linear B's own rule: final and most syllable-closing consonants are not written (ko-no-so for Knossos).
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => [C[b]].filter(Boolean),
    vowelOf: (v) => [V[v], 'A', 'E', 'I', 'O'],
    vowelOnly: (v) => sign.get(V[v]) ?? '',
    dropCoda: true,
  });
}

function oldPersian() {
  const sign = byPattern(/^OLD PERSIAN SIGN ([A-Z]+)$/);
  const C = { k: 'K', g: 'G', x: 'X', tʃ: 'C', dʒ: 'J', t: 'T', d: 'D', θ: 'TH', p: 'P', b: 'B', f: 'F', n: 'N', m: 'M', j: 'Y', r: 'R', l: 'L', v: 'V', w: 'V', s: 'S', z: 'Z', ʃ: 'SH', h: 'H' };
  const V = { a: 'A', ə: 'A', e: 'I', i: 'I', o: 'U', u: 'U' };
  // A closing consonant is written with its Ca sign, as Old Persian did.
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => L(b).map((x) => C[x]).filter(Boolean),
    vowelOf: (v) => [V[v], 'A'],
    vowelOnly: (v) => sign.get(V[v]) ?? '',
    echo: 'a',
  });
}

function cherokee() {
  const sign = new Map();
  for (const [val, c] of byPattern(/^CHEROKEE LETTER ([A-Z]+)$/)) sign.set(val, c);
  const C = { k: ['K', 'G'], g: ['G', 'K'], h: ['H'], x: ['H'], l: ['L'], m: ['M'], n: ['N'], q: ['QU'], s: ['S'], ʃ: ['S'], z: ['S'], t: ['T', 'D'], d: ['D', 'T'], tɬ: ['TL', 'DL'], ts: ['TS'], tʃ: ['TS'], dʒ: ['TS'], w: ['W'], v: ['W'], j: ['Y'], r: ['L'], p: ['K'], b: ['W'], f: ['H'] };
  const V = { a: 'A', e: 'E', i: 'I', o: 'O', u: 'U', ə: 'V' };
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => C[b] ?? (NEAR[b] ?? []).flatMap((x) => C[x] ?? []),
    vowelOf: (v) => [V[v], 'A'],
    vowelOnly: (v) => sign.get(V[v]) ?? '',
    codaSign: (b) => (b === 's' ? sign.get('S') : ''),
  });
}

function cree() {
  const sign = byPattern(/^CANADIAN SYLLABICS ([A-Z]+)$/);
  const C = { p: 'P', b: 'P', f: 'P', t: 'T', d: 'T', k: 'K', g: 'K', q: 'K', x: 'K', tʃ: 'C', ts: 'C', dʒ: 'C', m: 'M', n: 'N', s: 'S', z: 'S', ʃ: 'SH', j: 'Y', w: 'W', v: 'W', l: 'L', r: 'R' };
  const V = { a: 'A', e: 'E', ə: 'E', i: 'I', o: 'O', u: 'O' };
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => [C[b]].filter(Boolean),
    vowelOf: (v) => [V[v], 'A'],
    vowelOnly: (v) => sign.get(V[v]) ?? '',
    dropCoda: true,
  });
}

function hiragana() {
  const sign = byPattern(/^HIRAGANA LETTER ([A-Z]+)$/);
  const C = { k: 'K', q: 'K', x: 'H', g: 'G', s: 'S', ʃ: 'S', z: 'Z', ʒ: 'Z', dʒ: 'Z', t: 'T', ts: 'T', tʃ: 'T', d: 'D', n: 'N', ɲ: 'N', ŋ: 'G', h: 'H', ħ: 'H', f: 'H', b: 'B', v: 'B', p: 'P', m: 'M', j: 'Y', r: 'R', l: 'R', w: 'W' };
  const V = { a: 'A', ə: 'A', i: 'I', u: 'U', e: 'E', o: 'O' };
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => L(b).map((x) => C[x]).filter(Boolean),
    vowelOf: (v) => [V[v], 'U', 'A', 'I', 'O'],
    vowelOnly: (v) => sign.get(V[v]) ?? '',
    codaSign: (b) => (['n', 'm', 'ŋ', 'ɲ'].includes(b) ? sign.get('N') : undefined),
    echo: 'u',
  });
}

function hangul() {
  const LI = { g: 0, k: 15, n: 2, d: 3, t: 16, r: 5, l: 5, m: 6, b: 7, p: 17, f: 17, v: 7, s: 9, ʃ: 9, z: 12, dʒ: 12, tʃ: 14, ts: 12, h: 18, x: 18, ħ: 18, ŋ: 11, ɲ: 2, j: 11, w: 11, q: 15 };
  const VI = { a: 0, e: 5, ə: 4, i: 20, o: 8, u: 13 };
  const TI = { k: 1, g: 1, n: 4, t: 7, d: 7, l: 8, r: 8, m: 16, p: 17, b: 17, s: 19, ŋ: 21 };
  const block = (l, v, t = 0) => String.fromCodePoint(0xac00 + (l * 21 + v) * 28 + t);
  return (name) => {
    let out = '';
    for (const y of name) {
      const ons = y.onset.map((c) => find(LI, c.base) ?? 11);
      ons.slice(0, -1).forEach((l) => (out += block(l, 18))); // a cluster's first consonant takes the empty vowel eu
      const coda = y.coda.length ? find(TI, y.coda[0].base) ?? 0 : 0;
      out += block(ons.at(-1) ?? 11, find(VI, y.v.base) ?? 0, coda);
    }
    return out;
  };
}

function han() {
  // Characters used for their sound when Chinese writes a foreign-sounding name (traditional forms: everything here is before 1900).
  // prettier-ignore
  const T = {
    a: '阿', ba: '巴', da: '達', ga: '加', ka: '卡', la: '拉', ma: '馬', na: '那', pa: '帕', sa: '薩', ta: '塔', wa: '瓦', ya: '亞', ha: '哈', za: '札', sha: '沙', fa: '法',
    i: '伊', bi: '比', di: '迪', gi: '吉', ki: '基', li: '利', mi: '米', ni: '尼', pi: '皮', si: '西', ti: '提', wi: '維', yi: '伊', hi: '希', zi: '齊', shi: '希', fi: '菲',
    u: '烏', bu: '布', du: '杜', gu: '古', ku: '庫', lu: '魯', mu: '穆', nu: '努', pu: '普', su: '蘇', tu: '圖', wu: '武', yu: '尤', hu: '胡', zu: '祖', shu: '舒', fu: '夫',
    e: '埃', be: '貝', de: '德', ge: '格', ke: '克', le: '勒', me: '梅', ne: '內', pe: '佩', se: '塞', te: '特', we: '韋', ye: '耶', he: '赫', ze: '澤', she: '舍', fe: '費',
    o: '奧', bo: '博', do: '多', go: '戈', ko: '科', lo: '洛', mo: '莫', no: '諾', po: '波', so: '索', to: '托', wo: '沃', yo: '約', ho: '霍', zo: '佐', sho: '紹', fo: '佛',
  };
  const CODA = { n: '恩', m: '姆', ŋ: '恩', s: '斯', k: '克', t: '特', l: '爾', r: '爾' };
  const C = { b: 'b', d: 'd', g: 'g', k: 'k', q: 'k', l: 'l', r: 'l', m: 'm', n: 'n', ɲ: 'n', ŋ: 'n', p: 'p', s: 's', t: 't', θ: 's', ð: 'd', w: 'w', v: 'w', j: 'y', h: 'h', x: 'h', ħ: 'h', ɣ: 'h', z: 'z', ts: 'z', dz: 'z', ʃ: 'sh', ʒ: 'sh', tʃ: 'sh', dʒ: 'z', f: 'f' };
  const V = { a: 'a', ə: 'e', e: 'e', i: 'i', o: 'o', u: 'u' };
  return syllabary((c, v) => T[c + v], {
    consOf: (b) => L(b).map((x) => C[x]).filter(Boolean),
    vowelOf: (v) => [V[v], 'a'],
    vowelOnly: (v) => T[V[v]] ?? T.a,
    codaSign: (b) => find(CODA, b) ?? '',
  });
}

function ethiopic() {
  const sign = byPattern(/^ETHIOPIC SYLLABLE ([A-Z ]+)$/);
  const C = { h: 'H', l: 'L', ħ: 'HH', m: 'M', r: 'R', s: 'S', ʃ: 'SH', q: 'Q', b: 'B', v: 'V', t: 'T', tʃ: 'C', x: 'X', n: 'N', ɲ: 'NY', ʔ: 'GLOTTAL ', k: 'K', w: 'W', ʕ: 'PHARYNGEAL ', z: 'Z', ʒ: 'ZH', j: 'Y', d: 'D', dʒ: 'J', g: 'G', ts: 'TS', f: 'F', p: 'P' };
  const V = { a: 'AA', ə: 'A', e: 'EE', i: 'I', o: 'O', u: 'U', none: 'E' };
  return syllabary((c, v) => sign.get(c + v), {
    consOf: (b) => L(b).map((x) => C[x]).filter(Boolean),
    vowelOf: (v) => [V[v]],
    vowelOnly: (v) => sign.get('GLOTTAL ' + V[v]) ?? '',
    codaSign: (b) => L(b).map((x) => C[x] && sign.get(C[x] + 'E')).find(Boolean), // a bare consonant is the sixth order
    echo: 'none',
  });
}

function tibetan() {
  const P = 'TIBETAN LETTER ';
  const cons = letters(P, { k: 'KA', g: 'GA', ŋ: 'NGA', tʃ: 'CA', dʒ: 'JA', ɲ: 'NYA', t: 'TA', d: 'DA', n: 'NA', p: 'PA', b: 'BA', m: 'MA', ts: 'TSA', dz: 'DZA', w: 'WA', ʒ: 'ZHA', z: 'ZA', j: 'YA', r: 'RA', l: 'LA', ʃ: 'SHA', s: 'SA', h: 'HA', ʔ: 'A' });
  const sub = letters('TIBETAN SUBJOINED LETTER ', { r: 'RA', l: 'LA', j: 'YA', w: 'WA' });
  const signs = letters('TIBETAN VOWEL SIGN ', { i: 'I', u: 'U', e: 'E', o: 'O' });
  const tsheg = need('TIBETAN MARK INTERSYLLABIC TSHEG');
  return (name) =>
    name
      .map((y) => {
        const [c1, c2] = y.onset;
        let s = c1 ? find(cons, c1.base) ?? cons['ʔ'] : cons['ʔ'];
        if (c2 && sub[c2.base]) s += sub[c2.base];
        if (y.v.base !== 'a' && y.v.base !== 'ə') s += find(signs, y.v.base) ?? ''; // a is inherent
        for (const c of y.coda) s += find(cons, c.base) ?? '';
        return s;
      })
      .join(tsheg);
}

const INDIC_CONS = { k: 'KA', g: 'GA', ŋ: 'NGA', tʃ: 'CA', dʒ: 'JA', ɲ: 'NYA', t: 'TA', d: 'DA', n: 'NA', p: 'PA', b: 'BA', m: 'MA', j: 'YA', r: 'RA', l: 'LA', v: 'VA', w: 'VA', ʃ: 'SHA', s: 'SA', h: 'HA' };
const ASP = { k: 'KHA', g: 'GHA', tʃ: 'CHA', dʒ: 'JHA', t: 'THA', d: 'DHA', p: 'PHA', b: 'BHA' };
const RETRO = { t: 'TTA', d: 'DDA', n: 'NNA', ʃ: 'SSA' };
function brahmic(script, { virama = 'SIGN VIRAMA', cons = INDIC_CONS, signs = { i: 'I', u: 'U', e: 'E', o: 'O' }, asp = ASP, retro = RETRO, indep = { a: 'A', i: 'I', u: 'U', e: 'E', o: 'O' } } = {}) {
  return indic({
    cons: letters(`${script} LETTER `, cons),
    aspirated: letters(`${script} LETTER `, asp),
    retroflex: letters(`${script} LETTER `, retro),
    signs: letters(`${script} VOWEL SIGN `, signs),
    indep: letters(`${script} LETTER `, indep),
    virama: virama ? need(`${script} ${virama}`) : null,
  });
}

const SEMITIC = (names) => (prefix) => letters(prefix, names);
const SPELL_BUILDERS = {
  latin: () => null, // the romanised form is the Latin spelling
  greek: () =>
    alphabet(
      letters('GREEK SMALL LETTER ', { a: 'ALPHA', e: 'EPSILON', ə: 'EPSILON', i: 'IOTA', j: 'IOTA', o: 'OMICRON', u: 'OMICRON+UPSILON', w: 'OMICRON+UPSILON', b: 'BETA', v: 'BETA', g: 'GAMMA', ɣ: 'GAMMA', d: 'DELTA', ð: 'DELTA', z: 'ZETA', θ: 'THETA', k: 'KAPPA', q: 'KAPPA', l: 'LAMDA', m: 'MU', n: 'NU', p: 'PI', r: 'RHO', s: 'SIGMA', ʃ: 'SIGMA', t: 'TAU', f: 'PHI', x: 'CHI', ts: 'TAU+SIGMA', tʃ: 'TAU+SIGMA' }),
      { final: (s) => s.replace(/σ$/, 'ς') },
    ),
  cyrillic: () => alphabet(letters('CYRILLIC SMALL LETTER ', { a: 'A', b: 'BE', v: 'VE', w: 'VE', g: 'GHE', d: 'DE', e: 'IE', ə: 'IE', ʒ: 'ZHE', z: 'ZE', i: 'I', j: 'SHORT I', k: 'KA', q: 'KA', l: 'EL', m: 'EM', n: 'EN', o: 'O', p: 'PE', r: 'ER', s: 'ES', t: 'TE', u: 'U', f: 'EF', x: 'HA', h: 'HA', ts: 'TSE', tʃ: 'CHE', ʃ: 'SHA', dʒ: 'DZHE' })),
  georgian: () => alphabet(letters('GEORGIAN LETTER ', { a: 'AN', b: 'BAN', g: 'GAN', d: 'DON', e: 'EN', ə: 'EN', v: 'VIN', w: 'VIN', z: 'ZEN', t: 'TAN', i: 'IN', j: 'IN', k: 'KHAR', l: 'LAS', m: 'MAN', n: 'NAR', o: 'ON', p: 'PHAR', ʒ: 'ZHAR', r: 'RAE', s: 'SAN', u: 'UN', q: 'QAR', ɣ: 'GHAN', ʃ: 'SHIN', tʃ: 'CHIN', ts: 'CAN', dz: 'JIL', dʒ: 'JHAN', x: 'XAN', h: 'HAE' }), { cap: false }),
  armenian: () => alphabet(letters('ARMENIAN SMALL LETTER ', { a: 'AYB', b: 'BEN', g: 'GIM', d: 'DA', e: 'ECH', ə: 'ET', z: 'ZA', t: 'TIWN', ʒ: 'ZHE', i: 'INI', l: 'LIWN', x: 'XEH', ts: 'CA', k: 'KEN', h: 'HO', dz: 'JA', ɣ: 'GHAD', tʃ: 'CHA', m: 'MEN', j: 'YI', n: 'NOW', ʃ: 'SHA', o: 'VO', p: 'PEH', dʒ: 'JHEH', r: 'REH', s: 'SEH', v: 'VEW', w: 'VEW', u: 'VO+YIWN', f: 'FEH', q: 'KEH' })),
  coptic: () => alphabet(letters('COPTIC SMALL LETTER ', { a: 'ALFA', b: 'VIDA', v: 'VIDA', g: 'GAMMA', d: 'DALDA', e: 'EIE', ə: 'EIE', z: 'ZATA', θ: 'THETHE', i: 'IAUDA', j: 'IAUDA', k: 'KAPA', q: 'KAPA', l: 'LAULA', m: 'MI', n: 'NI', o: 'O', p: 'PI', r: 'RO', s: 'SIMA', t: 'TAU', u: 'O+UA', w: 'O+UA', f: 'FEI', x: 'KHEI', ʃ: 'SHEI', h: 'HORI', dʒ: 'GANGIA', tʃ: 'SHIMA' })),
  runes: () => {
    const rune = byPattern(/^RUNIC LETTER ([A-Z]+)/);
    const m = { f: 'FEHU', v: 'FEHU', u: 'URUZ', o: 'OTHALAN', θ: 'THURISAZ', ð: 'THURISAZ', a: 'ANSUZ', ə: 'EHWAZ', r: 'RAIDO', k: 'KAUNA', q: 'KAUNA', g: 'GEBO', w: 'WUNJO', h: 'HAGLAZ', x: 'HAGLAZ', n: 'NAUDIZ', i: 'ISAZ', j: 'JERAN', p: 'PERTHO', z: 'ALGIZ', s: 'SOWILO', ʃ: 'SOWILO', t: 'TIWAZ', b: 'BERKANAN', e: 'EHWAZ', m: 'MANNAZ', l: 'LAUKAZ', ŋ: 'INGWAZ', d: 'DAGAZ' };
    return alphabet(Object.fromEntries(Object.entries(m).map(([b, n]) => [b, rune.get(n) ?? need('missing rune ' + n)])), { cap: false });
  },
  ogham: () => {
    const spell = alphabet(letters('OGHAM LETTER ', { b: 'BEITH', p: 'BEITH', l: 'LUIS', f: 'FEARN', v: 'FEARN', w: 'FEARN', s: 'SAIL', ʃ: 'SAIL', n: 'NION', h: 'UATH', x: 'UATH', d: 'DAIR', t: 'TINNE', k: 'COLL', q: 'CEIRT', m: 'MUIN', g: 'GORT', ŋ: 'NGEADAL', z: 'STRAIF', r: 'RUIS', a: 'AILM', ə: 'AILM', o: 'ONN', u: 'UR', e: 'EADHADH', i: 'IODHADH', j: 'IODHADH' }), { cap: false });
    return (name) => need('OGHAM FEATHER MARK') + spell(name) + need('OGHAM REVERSED FEATHER MARK');
  },
  phoenician: () => abjad(SEMITIC({ ʔ: 'ALF', b: 'BET', g: 'GAML', d: 'DELT', h: 'HE', w: 'WAU', z: 'ZAI', ħ: 'HET', j: 'YOD', k: 'KAF', l: 'LAMD', m: 'MEM', n: 'NUN', s: 'SEMK', ʕ: 'AIN', p: 'PE', ts: 'SADE', q: 'QOF', r: 'ROSH', ʃ: 'SHIN', t: 'TAU' })('PHOENICIAN LETTER ')),
  aramaic: () => abjad(SEMITIC({ ʔ: 'ALEPH', b: 'BETH', g: 'GIMEL', d: 'DALETH', h: 'HE', w: 'WAW', z: 'ZAYIN', ħ: 'HETH', j: 'YODH', k: 'KAPH', l: 'LAMEDH', m: 'MEM', n: 'NUN', s: 'SAMEKH', ʕ: 'AYIN', p: 'PE', ts: 'SADHE', q: 'QOPH', r: 'RESH', ʃ: 'SHIN', t: 'TAW' })('IMPERIAL ARAMAIC LETTER ')),
  oldSouthArabian: () => abjad(SEMITIC({ ʔ: 'ALEF', b: 'BETH', g: 'GIMEL', d: 'DALETH', h: 'HE', w: 'WAW', z: 'ZAYN', ħ: 'HETH', x: 'KHETH', j: 'YODH', k: 'KAPH', l: 'LAMEDH', m: 'MEM', n: 'NUN', s: 'SAMEKH', ʕ: 'AYN', f: 'FE', ts: 'SADHE', q: 'QOPH', r: 'RESH', ʃ: 'SHIN', t: 'TAW', θ: 'THAW', ð: 'DHALETH', ɣ: 'GHAYN' })('OLD SOUTH ARABIAN LETTER ')),
  hebrew: () => {
    const m = SEMITIC({ ʔ: 'ALEF', b: 'BET', v: 'VAV', g: 'GIMEL', d: 'DALET', h: 'HE', w: 'VAV', z: 'ZAYIN', ħ: 'HET', x: 'HET', j: 'YOD', k: 'KAF', l: 'LAMED', m: 'MEM', n: 'NUN', s: 'SAMEKH', ʕ: 'AYIN', p: 'PE', f: 'PE', ts: 'TSADI', q: 'QOF', r: 'RESH', ʃ: 'SHIN', t: 'TAV', A: 'ALEF', I: 'YOD', U: 'VAV' })('HEBREW LETTER ');
    const fin = letters('HEBREW LETTER ', { k: 'FINAL KAF', m: 'FINAL MEM', n: 'FINAL NUN', p: 'FINAL PE', ts: 'FINAL TSADI' });
    return abjad(m, { matres: 'all', finals: Object.fromEntries(Object.entries(fin).map(([b, c]) => [m[b], c])) });
  },
  syriac: () => abjad(SEMITIC({ ʔ: 'ALAPH', b: 'BETH', g: 'GAMAL', d: 'DALATH', h: 'HE', w: 'WAW', z: 'ZAIN', ħ: 'HETH', j: 'YUDH', k: 'KAPH', l: 'LAMADH', m: 'MIM', n: 'NUN', s: 'SEMKATH', ʕ: 'E', p: 'PE', ts: 'SADHE', q: 'QAPH', r: 'RISH', ʃ: 'SHIN', t: 'TAW', A: 'ALAPH', I: 'YUDH', U: 'WAW' })('SYRIAC LETTER '), { matres: 'all' }),
  arabic: () => abjad(SEMITIC({ ʔ: 'ALEF', b: 'BEH', p: 'BEH', t: 'TEH', θ: 'THEH', dʒ: 'JEEM', g: 'JEEM', ħ: 'HAH', x: 'KHAH', d: 'DAL', ð: 'THAL', r: 'REH', z: 'ZAIN', s: 'SEEN', ʃ: 'SHEEN', ʕ: 'AIN', ɣ: 'GHAIN', f: 'FEH', q: 'QAF', k: 'KAF', l: 'LAM', m: 'MEEM', n: 'NOON', h: 'HEH', w: 'WAW', j: 'YEH', A: 'ALEF', I: 'YEH', U: 'WAW' })('ARABIC LETTER '), { matres: 'all' }),
  tifinagh: () => abjad(SEMITIC({ ʔ: 'YA', b: 'YAB', g: 'YAG', d: 'YAD', h: 'YAH', ħ: 'YAHH', x: 'YAKH', w: 'YAW', z: 'YAZ', ʒ: 'YAJ', dʒ: 'YAJ', j: 'YAY', k: 'YAK', l: 'YAL', m: 'YAM', n: 'YAN', s: 'YAS', ʕ: 'YAA', f: 'YAF', q: 'YAQ', r: 'YAR', ʃ: 'YASH', t: 'YAT', ɣ: 'YAGH', tʃ: 'YACH' })('TIFINAGH LETTER ')),
  brahmi: () => brahmic('BRAHMI', { virama: 'VIRAMA' }),
  devanagari: () => brahmic('DEVANAGARI'),
  bengali: () => brahmic('BENGALI', { cons: { ...INDIC_CONS, v: 'BA', w: 'BA' } }),
  tamil: () => brahmic('TAMIL', { cons: { k: 'KA', ŋ: 'NGA', tʃ: 'CA', ɲ: 'NYA', t: 'TA', n: 'NA', p: 'PA', m: 'MA', j: 'YA', r: 'RA', l: 'LA', v: 'VA', w: 'VA', ʃ: 'SSA', s: 'SA', h: 'HA', dʒ: 'JA' }, asp: {}, retro: { t: 'TTA', n: 'NNA' } }),
  baybayin: () => brahmic('TAGALOG', { virama: null, cons: { k: 'KA', g: 'GA', ŋ: 'NGA', t: 'TA', d: 'DA', n: 'NA', p: 'PA', b: 'BA', m: 'MA', j: 'YA', l: 'LA', w: 'WA', s: 'SA', h: 'HA' }, signs: { i: 'I', e: 'I', u: 'U', o: 'U' }, asp: {}, retro: {}, indep: { a: 'A', i: 'I', e: 'I', u: 'U', o: 'U' } }),
  tibetan,
  ethiopic,
  cuneiform,
  oldPersian,
  egyptian,
  linearB,
  cherokee,
  cree,
  hiragana,
  hangul,
  han,
};

const built = new Map();
/** The name in this row's script, or null when the row has no spelling rule (or is Latin, which is the romanised form). */
export function spellIn(row, name, kind) {
  if (!row.spell) return null;
  if (!built.has(row.spell)) built.set(row.spell, SPELL_BUILDERS[row.spell]());
  const f = built.get(row.spell);
  return f ? f(name, kind) : null;
}

/** Builds every rule once: throws if any Unicode name in the tables is wrong. */
export function checkAllRules() {
  for (const k of Object.keys(SPELL_BUILDERS)) if (!built.has(k)) built.set(k, SPELL_BUILDERS[k]());
  return built.size;
}

// ---------- reachable glyphs ----------
const BASES = ['p', 'b', 't', 'd', 'k', 'g', 'q', 'ʔ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'x', 'ɣ', 'ħ', 'ʕ', 'h', 'm', 'n', 'ɲ', 'ŋ', 'l', 'r', 'ɬ', 'j', 'w', 'ts', 'dz', 'tʃ', 'dʒ', 'tɬ', 'kp', 'gb', 'ǃ'];
/** Every glyph each script's rule can produce, by ISO code: each onset x vowel x coda over all base sounds, both kinds.
 * A build-time font subset of exactly this set is what a self-hosted font would need to ship. */
export function ruleGlyphs() {
  const seg = (b) => ({ ipa: b, base: b });
  const out = {};
  for (const row of TABLE) {
    if (!row.spell || row.spell === 'latin' || out[row.iso]) continue;
    const set = new Set();
    for (const kind of ['person', 'village'])
      for (const v of ['a', 'e', 'i', 'o', 'u', 'ə'])
        for (const c of [null, ...BASES])
          for (const k of [null, ...BASES]) {
            const syl = { onset: c ? [seg(c)] : [], v: seg(v), coda: k ? [seg(k)] : [] };
            for (const g of spellIn(row, [syl, { onset: [seg('r')], v: seg(v), coda: [] }], kind) ?? '') set.add(g);
          }
    out[row.iso] = [...set].join('');
  }
  return out;
}

// ---------- fonts ----------
/** The Noto family on Google Fonts that draws each script (null: the system font is enough). */
export const FONT_FOR_SCRIPT = {
  Latn: 'Noto Sans', Grek: 'Noto Sans', Cyrl: 'Noto Sans', Xsux: 'Noto Sans Cuneiform', Xpeo: 'Noto Sans Old Persian', Egyp: 'Noto Sans Egyptian Hieroglyphs',
  Copt: 'Noto Sans Coptic', Linb: 'Noto Sans Linear B', Phnx: 'Noto Sans Phoenician', Armi: 'Noto Sans Imperial Aramaic', Sarb: 'Noto Sans Old South Arabian',
  Hebr: 'Noto Sans Hebrew', Syrc: 'Noto Sans Syriac', Arab: 'Noto Naskh Arabic', Tfng: 'Noto Sans Tifinagh', Ethi: 'Noto Sans Ethiopic', Runr: 'Noto Sans Runic',
  Ogam: 'Noto Sans Ogham', Geor: 'Noto Sans Georgian', Armn: 'Noto Sans Armenian', Brah: 'Noto Sans Brahmi', Khar: 'Noto Sans Kharoshthi', Deva: 'Noto Sans Devanagari',
  Beng: 'Noto Sans Bengali', Taml: 'Noto Sans Tamil', Sinh: 'Noto Sans Sinhala', Tibt: 'Noto Serif Tibetan', Hani: 'Noto Sans TC', Hang: 'Noto Sans KR', Hira: 'Noto Sans JP',
  Mong: 'Noto Sans Mongolian', Orkh: 'Noto Sans Old Turkic', Khmr: 'Noto Sans Khmer', Mymr: 'Noto Sans Myanmar', Thai: 'Noto Sans Thai', Kawi: 'Noto Sans Kawi',
  Tglg: 'Noto Sans Tagalog', Merc: 'Noto Sans Meroitic', Cher: 'Noto Sans Cherokee', Cans: 'Noto Sans Canadian Aboriginal', Vaii: 'Noto Sans Vai',
  Hluw: 'Noto Sans Anatolian Hieroglyphs', Ital: 'Noto Sans Old Italic', Maya: null, Inds: null,
};
