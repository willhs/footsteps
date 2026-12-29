---
id: name-scripts
datasets: [noto]
type: reference
purpose: "The library that writes an imagined name in a script of its place and year: what it claims, how to call it, how to rebuild its tables and fonts, how to check it, and its limits"
---

# Names in their era's script

Writes a name from [`imaginedName`](names.md) in the script of its place and year; [on the map](names.md#on-the-map).
The method and its sources are [research 0031](../research/0031-imagined-names-and-scripts/research.md).

## Calling it

```ts
const name = imaginedName(data, { lat, lon, year, id, kind }); // picks the script row too (name.rowId)
const written = writeName(name, kind);
// { romanised: 'Imil', script: 'Xsux', why: null, inScript: '𒁹…' }
const line = await loadScriptForm(written); // fetches the font; null means show the romanised name alone
// draw `line` with font-family scriptFontStack(written.script)
```

| What you get | Means | Say |
|---|---|---|
| `name.rowId: null` | no writing known here then | romanised only; never invent a script |
| `written.why` | a script was used that we cannot write (Maya, Khmer, Mongolian ...) | romanised, with the reason |
| `written.script: 'Latn'` | Latin was used | the romanised name is the spelling |
| `written.inScript` | how it might have been written | the script line |

The honesty line: the name is **imagined**; "this script was in use here then" is a **sourced claim**
(`anthropology/written_languages.yaml`, over a rough hand-drawn box); the spelling is **our rule**. A row says somebody there
could write, not that this person could.

Which row applies is `names.ts`'s choice, so sounds and script always agree. This library only says what each row writes
(`ROW_SCRIPTS` or `UNWRITTEN` in `scripts.ts`); a test fails when the table gains a row without an entry.

## Files

| File | What |
|---|---|
| `footsteps-web/lib/scripts.ts` | row id to script, the romanised-name parser, one speller per kind of script |
| `footsteps-web/lib/scriptGlyphs.json` | generated: which sign writes which sound, per script |
| `footsteps-web/lib/scriptFonts.ts` | lazy font loading and the canvas width test |
| `footsteps-web/public/fonts/scripts/` | generated: one Noto subset per script, `manifest.json`, `OFL.txt` |
| `footstep-generator/script_glyphs.py` | builds the two generated things |
| `footstep-generator/glyphs/` | its steps: `read`, `check`, `fill`, `write`; the hand-written signs and fonts per script are in `scripts.py` |
| `footsteps-web/scripts/checks/script-sheet.mjs` | the browser check |

What is spelled is the romanised line the tag shows, read as `names.ts` spells it (`sh ch kh gh th dh ng ny ʼ ḥ ʿ ë`,
doubled vowel = long), not `name.syllables`. `ph bh jh chh` are aspirates, and in the Indic scripts `th dh kh gh` are
written with the aspirate letters.

## Rebuilding

Change a sign in `glyphs/scripts.py`, then:

```bash
poetry run python footstep-generator/script_glyphs.py --fonts   # --fonts needs the network (Google Fonts)
```

Signs are looked up by Unicode name, so a mistyped name, a mistyped sound or a repeated one fails the build, naming the
script and the item. Each font holds exactly the characters its table can
produce (343 KB for all 30; 3-46 KB each). Google Fonts ignores `text=` past roughly 800 characters and returns the whole
family, so the build fails if a subset does not come back as one file (Hangul is the largest, 770).
`tests/test_script_glyphs.py` fails if the tables or fonts are stale.

## Checking

```bash
BROWSERS=chromium,firefox,webkit pnpm --dir footsteps-web check:browser --only script-sheet
BLOCK_FONTS=1 pnpm --dir footsteps-web check:browser --only script-sheet   # what a visitor sees if a font never arrives
```

The first draws one name in every script and fails on any missing-glyph box in any character of any subset, on a font
fetched before it is needed, and (Chromium) on a sign drawn by a system font. Last run 2026-12-12 on macOS: 0 problems in
all three engines. Windows and Android have not been checked.

The box test (`canRender`) compares each sign's width with an unassigned code point's. Chromium and WebKit draw one box for
every missing character, so a width match is confirmed by pixels. Firefox writes the code point inside the box and sizes it
by the range, so there the reference comes from the same range and the sign is drawn with and without our font.

## Limits

- **Boxes are rough** ([names](names.md)). Some may claim writing for people who had none. Hokkaido and northern Sami
  country were cut from the Japanese and northern Latin rows before names went on the map.
- **After 1900** only the scripts still in everyday use run on to 2025 (and Mongolian to 1941, Central Asian Arabic to 1928).
  A later place with no row is a gap in the table: the card says "script not in our table", never "no writing".
- **Not written:** Kharosthi, Sinhala, Mongolian, Old Turkic, Khmer, Burmese, Thai, Kawi, Meroitic, Vai (no rule yet);
  Maya, Zapotec, Isthmian, Indus (not in Unicode).
- A sound with no sign takes the nearest one, or is left out; Linear B, Cree and Baybayin drop closing consonants.
- Retroflex consonants are not in the romanisation, so the Indic scripts never write them.
- A font that fails to load is not retried until reload.
- The fonts are SIL OFL 1.1 (`OFL.txt` beside them), credited on the About page.

## What differs from the research prototype

Checked on 40,000 random names against `docs/research/0031-imagined-names-and-scripts/scripts.mjs`: identical in every
script except where intended. `th dh kh gh` take the aspirate letters in Brahmi, Devanagari and Bengali, a Tamil
closing sound with no letter no longer leaves a stray virama, and *yi*, *ye*, *wu* in kana and Linear B are written as
the plain vowel (the prototype slid to the next vowel: *yu* for *yi*). The prototype's font sets also missed Hebrew's final forms
and Greek's final sigma; ours are built from the whole table.
