---
id: research-0031-imagined-names-and-scripts
type: research
purpose: "A method that works for any place and year to give a person or village an imagined name from a plausible sound system, written in a script in use there then (or none): data it needs, what browsers draw, font weight per script, the honesty line, and a prototype with 20 samples"
date: 2026-12-12
tags: [research, languages, names, scripts, fonts, unicode, phoible, wals]
related: ["research/0007-languages-over-time/research.md", "ops/languages.md"]
---

# Imagined names and scripts for any place and year

Vision alignment: Footsteps: imagined names for people and villages, written in a plausible script of their time and place.

## Verdict

> Script writing and fonts (build steps 2 and 4 below) are built: [name scripts](../../ops/name-scripts.md), which lists what differs.

**Yes, it can be done by method, not by list, and the prototype here does it end to end.** Given (lon, lat, year) and a
person's or village's id it picks a script in use there then (from a 68-row sourced table) or none, takes sounds from the
best language evidence for that place and year (four tiers, weakest last), builds a 1-5 syllable name, and spells it in
the script with one of 31 rules. Same id, same name. Each script needs only **1-45 KB** of font for every glyph its rule
can produce (271 KB for all 30 scripts together, fetched per script only when shown).

| Question | Answer |
|---|---|
| (a) Sound system | The language the script wrote here, through its nearest living relative in PHOIBLE (Ur 2100 BCE: Arabic for Akkadian). Without one: a cited family expansion, then the language documented nearby (1500+, or "standing in" before). Before 3050 BCE: the macroarea's common sounds, no language named |
| (b) Script | A hand-drawn area x sourced date range per script. Several can overlap; each person draws one, so Persepolis 500 BCE mixes Old Persian, Elamite cuneiform and Aramaic |
| No writing | Romanised only, with "no writing known here then". Never an invented script shown as real (options for Will below) |
| What browsers draw | All 31 rules drew with no boxes in headless Chromium on macOS, and every glyph a rule can produce came from the Noto subset, not a system font. **Maya, Zapotec, Isthmian and Indus are not in Unicode 18.0** and cannot be drawn: romanised, saying so |
| Font weight | Most scripts 10-75 KB per script subset, Cuneiform 300 KB, Egyptian 270 KB, Tibetan 159 KB, Chinese/Japanese/Korean 2-3 MB in ~110 slices; a subset of just the rule's glyphs is 1-45 KB |

Confidence tags: `[Direct]` measured or read this session; `[Supported]` from a Wikipedia infobox or article read this session (revision id
given; secondary, good for "roughly when"); `[Background]` my knowledge, not checked this session.

## Premise check

| Task note | Found |
|---|---|
| Glottolog baseline is honest only from about 1500 | **True.** `LANGUAGES_FROM = 1500` (`footsteps-web/lib/languages.ts:5`); research 0007 `[Direct]` |
| A deep expansions table exists | **True.** 30 rows with areas in `public/languages/expansions.json`, nothing before 3050 BCE (`EXPANSIONS_FLOOR_YEAR`) `[Direct]` |
| PHOIBLE / WALS give inventories and syllable shapes *by family* | **Partly.** Both are per language, not per family. PHOIBLE: 3,020 inventories of 2,177 languages, 2,149 usable after the same filters as the baseline (no sign, pidgin, creole or post-1500 transplant). WALS 12A (syllable structure) covers only **486** languages, so a family or macroarea fallback is needed `[Direct]` |
| Every listed script is in Unicode with a Noto font | **All but Maya.** Cuneiform, Egyptian, Linear B, Phoenician, Greek, Latin, Brahmi, Han, runes, Ogham, Ge'ez, Arabic and Tifinagh are encoded and on Google Fonts as Noto. Maya is not in Unicode 18.0 (only Mayan numerals, U+1D2E0) `[Direct: Scripts-18.0.0.txt]` |
| `personTags.ts` | Lives at `footsteps-web/components/footsteps/layers/personTags.ts`, not `lib/`; tags say "role, age" today. No name generator exists anywhere in the app (grep for name generation found none) `[Direct]` |

## The method

### Data shape

```
Profile   = { tier, basis, consonants: Weighted[], vowels: Weighted[], shape: 1|2|3, shapeBasis }
Weighted  = { ipa, base, w }        ipa as PHOIBLE writes it; base one of ~45 coarse sounds every script table shares; w how common it is
Name      = Syllable[];  Syllable = { onset: Seg[], v: Seg, coda: Seg[] }
ScriptRow = { id, iso, name, boxes, from, to, wrote?: { language, groups }, spell | null, why?, source }
```

Invariants: a name is a pure function of (id, place, year); sounds come only from one inventory or one pooled set (never mixed
across languages within a name); a script row claims only "in use somewhere in this rough area in these years".

### (a) Sound system: four tiers

| Tier | When | Source of sounds | Label it carries |
|---|---|---|---|
| `written-language` | The chosen script row says which language it wrote here | Nearest living relative in that Glottolog subgroup (Semitic `semi1276`, Indo-Aryan `indo1321`, Greek `gree1276`, Goidelic `goid1240`, Cholan `chol1287` ...) | "Cuneiform wrote Akkadian here; sounds of Standard Arabic, a living relative" |
| `family-spreading` | 3050 BCE-1500, a cited expansion row covers the place | Nearest PHOIBLE language of that family | "Austronesian spreading here (Wilmshurst et al. 2011); sounds of North Marquesan" |
| `documented-nearby` / `later-language` | Otherwise, from 3050 BCE | Nearest documented language (the same Glottolog points as the baseline). Before 1500 it is a stand-in | "Shawnee, documented 625 km away, standing in for an unknown earlier language" |
| `macroarea-pool` | Before 3050 BCE | Sounds found in at least 20% of the macroarea's languages, weighted by that share | "sounds found in at least 20% of 446 Eurasia languages" |

The first tier is what makes ancient written places work. Without it the nearest documented language stood in, and the samples
were wrong in a way anyone would notice: Ur got Bakhtiari (Iranian), Thebes Nobiin, Tyre Domari, Kyoto Korean
`[Direct: first prototype run, decisions.tsv row 6]`.

**Picking a language:** the 4 nearest candidates within 900 km (3,500 km for a family or subgroup), weighted 1/(30 + km)^2, so
the nearest usually wins but a mixed area gives mixed names. **Syllable shape:** WALS 12A for that language, else the
nearest language of its family with a value, else the macroarea's most common value. **Building a name:** segments are weighted
by how many of the world's inventories have them, squared, and long, ejective, aspirated or pharyngealised segments a further
0.3x, so names sound ordinary for their language, not a tour of its rarest sounds. Shape 1 languages (CV) get 2-4 syllables,
shape 2 two or three, shape 3 one to three with clusters; villages one more 60% of the time.

### (b) Script: area x years, then a spelling rule

`scripts.mjs` `TABLE`: 68 rows, 45 scripts (43 with an ISO 15924 code, plus Zapotec and Isthmian), each a hand-drawn box set and a date range read from a Wikipedia infobox or article text
(`[Supported]`, revision ids in the table; the colonial Latin rows take their year from the cited expansions table). Where a script
arrived at different times, each area has its own row (Latin: Mexico 1520 to New Zealand 1840; Chinese characters: the Yellow
River core from 1250 BCE, the rest of China from 221 BCE). Overlaps are real (Persepolis, Kyoto, Timbuktu, Tyre)
and each person or village draws one row with its seed. Rows outside any box, or outside every date range, fall through to
**no writing**.

Spelling rules, one per script, grouped by how the script works. Every glyph is looked up by its Unicode name in
`UnicodeData.txt`, never pasted, and the build throws on any missing name:

| Kind | Scripts | Rule |
|---|---|---|
| Alphabet | Greek, Latin, Cyrillic, Coptic, Georgian, Armenian, runes, Ogham | A letter per sound; a missing sound falls to the nearest (b to p, ʃ to s ...). Ogham is wrapped in its feather marks |
| Abjad | Phoenician, Aramaic, Old South Arabian, Tifinagh | Consonants only, an initial vowel as the glottal letter |
| Abjad with vowel letters | Hebrew, Syriac, Arabic | Vowels as long-vowel letters, as foreign names are spelled; Hebrew final forms |
| Abugida | Brahmi, Devanagari, Bengali, Tamil, Tibetan, Baybayin, Ge'ez | Consonant carries *a*; vowel signs; virama for clusters (Baybayin drops closing consonants, as it did; Ge'ez uses its sixth order) |
| Syllabary | Linear B, Old Persian, Cherokee, Cree syllabics, hiragana | CV signs; Linear B and Cree drop closing consonants (*ko-no-so*); Old Persian writes them with the Ca sign; kana closes with ん or an echo *u* |
| Logo-syllabic, used for sound | Cuneiform, Egyptian, Chinese characters, Hangul (composed) | Cuneiform CV and VC signs; Egyptian uniliterals; Chinese characters used for sound in foreign names (traditional forms); Hangul built from jamo |

Two touches are real conventions, not decoration: cuneiform puts the silent determinative DIŠ before a man's name and URU
before a town's, and Egyptian puts the seated man after a person's name and the town sign (O49) after a place's
`[Background]`.

`rules.tsv` spells one fixed name, /ka.ri.ʃum/ and /ta.lo.ne/, in all 31 rules; `render-check.png` shows them drawn:

![All 31 rules drawn in headless Chromium, system fonts left, Noto subsets right](render-check.png)

## Prototype output: 20 places

`NAMES_RAW=<dir> node docs/research/0031-imagined-names-and-scripts/names.mjs` (full output with sound sources: `samples.tsv`).

| Place, year | Person | Village | Script | Sounds from |
|---|---|---|---|---|
| Lascaux, 15000 BCE | Sithe | Wagchapoo | none known | Eurasia pool |
| Ur, 2100 BCE | Buyi 𒁹𒁍𒄿 | 𒌷𒁍𒄿 | Cuneiform | Standard Arabic (for Akkadian) |
| Thebes, 1350 BCE | Chepa 𓍿𓇋𓊪𓄿𓀀 | 𓏏𓅱𓇋𓅓𓎡𓇋𓇋𓇋𓎼𓇋𓃀𓇋𓇋𓇋𓊪𓊖 | Egyptian hieroglyphs | Siwi (Afro-Asiatic; no living Egyptian) |
| Knossos, 1400 BCE | Linu 𐀪𐀝 | 𐀇𐀓 | Linear B | Modern Greek |
| Tyre, 800 BCE | Fema 𐤐𐤌 | 𐡍𐡄𐡉𐡅𐡉 (Aramaic) | Phoenician | Modern Hebrew |
| Persepolis, 500 BCE | Oomuu 𐎢𐎸 | 𐎠𐎶𐎱𐎿𐎴 | Old Persian | Kumzari (Iranian) |
| Athens, 400 BCE | Idhiko Ιδικο | Μιβι | Greek | Modern Greek |
| Pataliputra, 250 BCE | Poemëm 𑀧𑁄𑀏𑀫𑀫𑁆 | 𑀮𑀓𑁆𑀗𑀺 | Brahmi | Maithili |
| Rome, 100 CE | Ninui | Mewi | Latin | Italian |
| Luoyang, 100 CE | Kaku 卡庫 | 那伊基斯法克 | Chinese characters | Min Dong |
| Uppsala, 400 CE | Ekba ᛖᚲᛒᚨ | ᚲᛚᚨᛒᛖᛚᛖᛈ | Runes | Swedish |
| Kerry, 500 CE | Yag ᚛ᚔᚐᚌ᚜ | ᚛ᚆᚐᚇᚔᚐᚔᚅᚔᚇᚔ᚜ | Ogham | Irish |
| Aksum, 500 CE | Fëmë ፈመ | ዌኤላ | Ge'ez | Tigre |
| Tikal, 700 CE | Ibkihwe | Himusi | Maya script: **not in Unicode, romanised only** | Chol (Ch'olan, as Classic Maya) |
| Kyoto, 1100 CE | Dikgibi ぢくぎび | ぷゐみに | Hiragana | Japanese |
| Tahiti, 1200 CE | Sumupi | Meha | none known | North Marquesan (Austronesian row) |
| Timbuktu, 1500 CE | Yusuwi يوسووي | اويوا | Arabic script (Ajami) | Koyra Chiini Songhay |
| Cahokia, 1100 CE | Mome | Chawilisap | none known | Shawnee, standing in |
| Oaxaca, 1600 CE | Muchiki | Eronyapklef | Latin | Tilquiapan Zapotec |
| Hoggar, 1700 CE | Gwibiiw ⴳⵡⴱⵡ | ⵡⵎ | Tifinagh | Tahaggart Tamahaq |

Read with care: Min Dong for Luoyang is the seeded pick among the 4 nearest Sinitic inventories (Mandarin is nearer, 691
against 1,174 km, so it is the likeliest draw); the
Thebes village shows a weakness (a /j/ next to /i/ spelled as three reeds); "Wagchapoo" and "Eronyapklef" are what complex
syllable shapes give. Run twice: identical output `[Direct: diff of two runs]`.

## What browsers draw, and font weight

Measured from Google Fonts' css2 API with a Chrome user agent, one weight (`fonts.tsv`, `fonts.mjs`) `[Direct]`:

| Script group | Script's own subset (woff2) | Every glyph the rule can produce, subset |
|---|---|---|
| Runes, Ogham, Phoenician, Aramaic, Old South Arabian, Hebrew, Old Persian, Tifinagh, Tagalog | 9.7-11.5 KB | 0.9-3.5 KB |
| Greek, Cyrillic, Coptic, Armenian, Georgian, Syriac, Brahmi, Tamil, Linear B, Cherokee, Cree | 10-27 KB (Noto Sans: 56 KB) | 2.9-11 KB |
| Arabic (Naskh), Devanagari, Bengali, Ethiopic | 44-75 KB | 7.6-23.6 KB |
| Tibetan (Serif) | 159 KB | 11.9 KB |
| Egyptian hieroglyphs | 270 KB | 6.7 KB |
| Cuneiform | 300 KB | 16.2 KB |
| Chinese (TC), Japanese (JP), Korean (KR) | 2.3 / 2.9 / 1.9 MB in 108-124 slices of ~35-50 KB | 15.3 / 23.7 / 45.4 KB (Hangul: 756 composable syllables) |

- **Every rule drew with no .notdef boxes** in headless Chromium on this Mac, with system fonts only and with Noto subsets
  (the check compares each character's width with an unassigned code point's) `[Direct]`.
- **The shipped font is enough on its own:** for all 30 non-Latin scripts, every glyph the rule can produce was drawn from
  the Noto `text=` subset with none from the system (`coverage.tsv`, asked of Chromium over CDP; vowel signs set on a
  consonant, as rules write them) `[Direct]`. So what a device has installed does not matter once the font loads. macOS ships
  Noto fonts for historic scripts; Playwright's Firefox and WebKit also drew all 31 rules with the Noto subsets (checked by
  eye: the width test counts false boxes in WebKit). Nothing was run on Windows or Android.
  **So do not rely on the system:** ship a font for each script shown.
- **Recommendation:** at build time, subset each script's Noto font to exactly the glyphs its rule can produce (the
  "rule" column; `pyftsubset` or the same enumeration), self-host them under SIL OFL, and declare each with
  `@font-face { unicode-range }` so the browser fetches a script's file only when a tag in that script is on screen. No
  request to Google, 1-45 KB per script, all 30 together 271 KB. The tag's font stack ends in the current UI sans-serif,
  so a slow or failed load shows the romanised line at once and the script line a moment later.
- **Cannot be drawn:** Maya (proposed, tentative U+15500, not in 18.0), Zapotec, Isthmian, Indus; rongorongo and khipu are not
  encoded either (khipu is not writing in the usual sense). Linear A and Anatolian hieroglyphs are encoded but Linear A is
  undeciphered: never spell a name in it.
- **Not yet spelled** (row present, romanised with the reason): Kharosthi, Sinhala, Mongolian (written top to bottom: a
  design question first), Old Turkic (vowel-harmony letters), Khmer, Burmese, Thai, Kawi, Meroitic, Vai.

## The honesty line

| Part of a tag | Status | How it is labelled |
|---|---|---|
| The name | **Imagined**, like the person (`personTags.ts`) | "imagined name" |
| Its sounds | **Modelled**: a real inventory of a related or nearby language, standing in | Tier wording above, in the hover card, not the tag |
| "Script X was in use here then" | **Attested claim**: sourced row (date), hand-drawn area | "Cuneiform was in use here (c. 2900 BCE-100 CE)" with the source |
| The spelling | **Imagined use of a real script**: our rule, after real conventions where we know them | "written as it might have been in cuneiform" |
| No writing | **Attested absence** as far as the table knows | Romanised only, "no writing known here then" |
| Script used but undrawable (Maya) | Attested claim, cannot render | Romanised, "Maya script was used here; browsers cannot draw it yet" |

Where the line sits:

- **Never invent a writing system as if it were real.** For places with no writing Will picks between (A) **romanised only**
  with "no writing known here then", which this research recommends, and (B) an imagined symbol set, clearly marked
  "invented symbols", only as an opt-in. A third option, showing the nearest real script, is rejected: it claims writing
  where there was none.
- A script row says somebody there could write it, **not that this person could**: most people anywhere before 1900 could not.
  The words "as it might have been written" carry that.
- The sounds of a living relative are not the ancient language's sounds (Italian has /tʃ/, Classical Latin did not;
  Standard Arabic is not Akkadian). The tier wording says "sounds of X, a living relative", never "Akkadian sounds".
- The romanisation is ad hoc (sh, kh, ʼ), not any standard.

## What the prototype leaves out (limits)

- **Name structure:** no patronymics, clan names, titles or meaningful morphemes. Chinese and Japanese names are made of
  meaningful characters; here characters are used only for sound (the modern convention for foreign names), which is
  anachronistic for Han China.
- **Phonotactics:** an inventory and a syllable shape, not each language's rules for which sound may close a syllable. No tone.
- **Proxy quality:** one PHOIBLE inventory per language (the lowest id); a few inventories are thin (Min Dong 7 consonants).
  A small table of reconstructed inventories for the big written languages (Akkadian, Classical Latin, Classical Greek,
  Old Chinese, Egyptian) would beat living relatives where they are well known.
- **Boxes** are hand-drawn and rough, as in the expansions table. A box can claim writing for people inside it who had none
  (Hokkaido in the Japanese rows, Sami country in the northern Latin row): check each box before building. Dates come from
  Wikipedia, a secondary source.
- **Licences:** PHOIBLE is **CC BY-SA 3.0**: a shipped asset made from it must stay CC BY-SA, separate from the CC BY-NC-SA
  atlas. WALS and Glottolog are CC BY 4.0; Noto fonts SIL OFL 1.1 `[Background for the licence reading]`.

## What building it would take

1. **Sound data asset:** 2,149 inventories with point and family plus WALS shapes: **82 KB gzipped** (269 KB JSON) `[Direct]`,
   fetched once at close-up zoom, or cut per 5° cell. Plus the ~30 Glottolog subgroup ids the script table names.
2. **Script table** as JSON (68 rows, a few KB) with its sources, built and checked like `languages_expansions.yaml`.
3. **TypeScript port** of `phonology.mjs`, `generate.mjs` and `scripts.mjs` (the spelling tables become data resolved at build
   time, so the browser needs no UnicodeData).
4. **Fonts:** build-time subsets per script, self-hosted, `unicode-range` lazy loading.
5. **Tags:** `tagText` gains the name and its script line; village labels the same; hover text with the tier wording and the
   script's source.

## Reproduce

Raw files go in a directory outside the repo (`NAMES_RAW`), not committed: PHOIBLE CLDF `languages.csv`, `values.csv`,
`parameters.csv` from `cldf-datasets/phoible` @ 5c477f1; WALS CLDF `languages.csv`, `values.csv` from `cldf-datasets/wals`
@ 81298aa; Glottolog 5.4 `glottolog_languoid.csv.zip` (Zenodo record 24104033, sha256 `74a6874c...` as in
`docs/ops/languages.md`) unzipped to `glottolog/`; Unicode 18.0 `UnicodeData.txt`.

```bash
NAMES_RAW=/path/raw node docs/research/0031-imagined-names-and-scripts/names.mjs         # samples.tsv, samples.json, rules.tsv (< 1 s)
NAMES_RAW=/path/raw node docs/research/0031-imagined-names-and-scripts/fonts.mjs         # fonts.tsv (network: Google Fonts)
NAMES_RAW=/path/raw node docs/research/0031-imagined-names-and-scripts/render-check.mjs <out>   # render-check.png/.tsv, coverage.tsv (Playwright Chromium)
```

Files: `raw.mjs` (readers), `phonology.mjs` (tiers, profiles), `generate.mjs` (names, romanisation), `scripts.mjs`
(table, spelling rules, fonts), `names.mjs` (the 20 samples), `decisions.tsv` (the trail).
