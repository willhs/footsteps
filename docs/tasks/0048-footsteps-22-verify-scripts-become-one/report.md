---
id: task-0048-report
type: note
purpose: "Every browser script gone through: what it proves, whether it still runs, how long it takes, which unit test overlaps, and lines before and after"
updated: 2026-12-29
---

# 22 verify scripts become one command (29/12/2026)

`pnpm check:browser` now picks the checks a change needs and runs them in one browser ([how](../../ops/browser-checks.md)).
The app did not change.

| | Before | After |
|---|---|---|
| Files in `footsteps-web/scripts/` | 63 | 58 |
| Lines in them | 9,577 | 8,566 (plus a test of which paths pick what) |
| `verify-*.mjs` to choose between | 22 | 0: 16 checks behind one command |
| Files that start a browser their own way | 47 | 2 (`browser.mjs`; `webp-decode` also starts Firefox and WebKit) |
| Scripts that needed Google Chrome installed | 12 | 1 (`terrain-bench`, on purpose: its recorded numbers) |

## What could not be run here

This machine (`TMCG3271NYL-MDM`, Linux) has the Playwright Chromium but no graphics card, no population data (`data/tiles`)
and no route to `footsteps.willhs.me`. **So no check that needs real data has been run against real data after the move.** A plain
`pnpm check:browser --all` here says: 1 pass (`close-up-visits`), 1 fail (`script-sheet`), 14 NOT RUN, exit 1.

To see that the moved checks still execute, they were then run with an invented world answering the page's data requests
(`scripts/made-up-world.mjs`), drawn on the CPU, on a machine at load 16-83 on 16 cores. That world has no land use, food table
or real atlas, so a result there says little about the app:

- **Pass here:** `close-up-visits` (before and after the move) and `language-expansions`.
- **Ran, failed, on the invented world's gaps or the CPU:** `flags`, `fetch-cache`, `first-visit`, `terrain`, `settlements`,
  `households`, `time-of-day`, `their-group`, `ages`.
- **Ran, failed for a reason that is not this machine:** `phone-layout` (four assertions were already out of date) and
  `script-sheet` (one missing-glyph problem on Linux, the same before and after).
- **Could not run (NOT RUN):** `food` (no food table), `webp-decode` (no population images). `languages` ran and failed
  because no day API is here; treat it as not run.
- **Scripts that could not run:** `terrain-bench` (needs Google Chrome). `alive-shots` and `share-card` look for data only
  in the checkout: they ran once the invented world was linked there.

To finish the job, on a machine with data and a graphics card: `pnpm check:browser --all --build`.

The moved checks were also compared line by line with the old scripts: every condition that could fail one is still there.
`process.exit` became `throw`, missing-build and missing-data errors moved into the command, and `food` and `webp-decode` gained
NOT RUN cases.

## The shared page-ready wait

Every script that waited for the map to load and the network to go quiet now does it with `mapReady`. Six keep their own
rule, each with its reason in [browser checks](../../ops/browser-checks.md): `visual`, `smoothness`, `terrain-bench`,
`measure-fps`, `measure-warmup`, `first-load`. Checks that wait only for the thing they test (`households`, `ages`,
`their-group`, `food`, `language-expansions`, `languages`, `close-up-visits`, and `avatar-shots` for people) still do.

After the move to `mapReady`, the moved scripts were run again on the invented world and none reported that the map never
came in. The `first-visit` check stops before its "Back to the map" step there, so that wait was run on its own: ready.

## Times before and after

Timed both ways: `close-up-visits`, `language-expansions`, `script-sheet`, `map-layers`, `alive-shots`,
`terrain-detail-shots`, `first-load`, `first-load-budget`, `time-people`, `share-card` and `prove-guards` (`tree-atlas` did not
change). Each is the old script from the base commit and the new one, here, on the invented world where it needs data. An old script that asked for Google Chrome got the installed Chromium. The load
differed between runs (5 to 27), and one old script took 29 s in one run and 83 s in another, so only large differences mean
anything.

The other scripts have **no "before" time**. Here they fail on what the invented world lacks, do not run, or were still
working when stopped; they need real data and a graphics card to finish as meant. A single time in their rows is that of the new script
failing, or a documented one, and is not a comparison.

## Checks (`scripts/checks/`, one command)

Times are on this machine with the invented world unless marked "doc" (the time its doc gives, on a Mac with real data).

| Check | Proves | Unit tests on the same ground | Still runs? | Time | Lines |
|---|---|---|---|---|---|
| `flags` | Each URL flag on and off: no error, failed request or blank map | `flags.test.ts` pins the list and verdicts, loads nothing | Starts; two loads tried, both fail on files the invented world lacks | ~25 min (doc) | 165 → 113 |
| `close-up-visits` | No loop left running, no graphics memory kept | `closeUpSteps.test.ts` pins the steps, not memory | **Pass** | 33.9 s before, 19.9 s after | 269 → 264 |
| `fetch-cache` | A failed fetch is asked again; old era images are let go | `loadOnce.test.ts` (retry, limit), no real memory | Runs through; the retry is asked; no picture or full-size era image to find | 388 s | 159 → 124 |
| `first-visit` | Opening view, hints, About, share card, wording | `datasets`, `provenance`, `howWeKnow` tests pin the words | First six steps pass, then no featured person appears with drawing off | stopped at 249 s | 200 → 190 |
| `phone-layout` | Sheet, tap notes, North, Tilt, nothing covering anything | `phoneSheet.test.ts`, `touchCamera.test.ts` | **Out of date before this change:** 4 of the first 12 assertions fail; stops at the person step here | 410 s | 287 → 271 |
| `time-of-day` | Night is darker, day keeps colour, no shader error | `timeOfDay.test.ts`, `sunTime.test.ts` | Globe: dark and colour pass; CPU driver speed warnings count as shader errors | 63 s | 132 → 109 |
| `terrain` | Scrubbing reloads no elevation; the world view asks for none | `demTiles.test.ts`, `useTerrainLayers.test.ts` | **Was broken** since typed years began to slide (#188); fixed. All scenes run, 0 extra requests | 411 s | 159 → 144 |
| `settlements` | Spots draw with no console error | `settlementUnits`, `settlementLayout`, `siteRanking` tests | All six scenes run; fails on missing files | 120 s | 56 → 49 |
| `households` | Households and the regional group drawn and explained | `households.test.ts`, `regionalGroup.test.ts` | Nine of ten scenes reached; no regional group in the tenth | 389 s | 84 → 70 |
| `ages` | The modelled age mix on the live map | `peopleAges.test.ts`, `test_demography_asset.py` already prove the mix; this adds the live map | **Not verified:** no people with drawing off | 134 s | 94 → 80 |
| `their-group` | The card's "their group" block | `theirGroup.test.ts` | **Not verified:** no featured person with drawing off | 260 s | 76 → 54 |
| `food` | The card names foods; none fetched with the flag off | `food.test.ts`, `hoverCard.test.ts` | NOT RUN | – | 51 → 49 |
| `language-expansions` | The card's spreading language; flag off fetches nothing | `languageExpansions.test.ts` | **Pass**, 8 scenes | 83 s before, 72 s after | 72 → 55 |
| `languages` | The card's recorded languages, from the real atlas | `hoverCard.test.ts`, `test_languages.py` | Not run: no day API | – | 58 → 55 |
| `webp-decode` | Browsers decode the images as Pillow does | `gridData.test.ts` runs in Node, not a browser | NOT RUN | – | 88 → 101 |
| `script-sheet` | No missing-glyph box in any script | `scriptFonts.test.ts`, `test_script_glyphs.py` | Fails the same way before and after | 5.2 s before, 7.1 s after | 175 → 175 |

Of the checks, `close-up-visits`, `script-sheet` and `language-expansions` could be timed both ways here. Times are with
drawing switched off where the check allows it, so they are not comparable with real use.

## Pictures, measurements and made files (run by hand, listed by the same command)

None of these has a unit test that proves the same: they make pictures and numbers for a person to read. The pure maths
behind some is tested (`flags`, `smoothness-lib`, `terrain-bench-lib`, `visual-lib`, the first-load budget).

"Starts" means it opened the app and was still working when stopped at 100-150 s. That shows it runs, not that it finishes.

| Script | Makes or measures | Still runs? | Time | Lines |
|---|---|---|---|---|
| `visual` | Scenes against committed baselines | Starts | ~3 min (doc) | 252 → 244 |
| `smoothness` | Sudden changes, dark dips, stutter | Starts (`--software`) | ~11 min (doc) | 250 → 243 |
| `map-layers` | Every layer and pixel of two builds | Runs to the end (`--made-up`) | 159 s before, 169 s after | 223 → 214 |
| `closeup-review` | Close-up features on and off | Starts | – | 191 → 186 |
| `alive-shots` | Following a day, herds, sound | Runs through its scenes; herd labels missing in the invented world | 163 s before and after (both exit 1) | 353 → 348 |
| `avatar-shots` | The 3D person off and on | Starts | – | 278 → 277 |
| `dwelling-shots` | Shelter options | Starts | – | 127 → 127 |
| `fields-shots` | Fields, gardens, paths | Starts | – | 75 → 66 |
| `ice-shots` | Ice sheets | Starts | – | 74 → 65 |
| `pastwater-shots` | Past lakes and coasts | Starts | – | 68 → 60 |
| `sky-shots` | Light, sky, water | Starts | – | 69 → 62 |
| `smoke-shots` | Hearth smoke | Starts | – | 103 → 97 |
| `weather-shots` | Cloud shadows, gusts | Starts with `--headless` (opens a window by default) | – | 126 → 119 |
| `terrain-detail-shots` | Terrain colour off and on | Runs to the end | 82 s before, 99 s after | 75 → 64 |
| `phone-check` | Five scenes on a slowed phone | **Was broken** (globe button now in the phone menu); fixed, first scene done | ~4 min (doc) | 285 → 267 |
| `first-load` | Cost of a cold first visit | Runs to the end | 41 s before, 40 s after | 322 → 321 |
| `first-load-budget` | First-load JavaScript against its budget | Pass | 0.3 s before and after | 33 → 33 |
| `measure-warmup` | Cost of warming other years | Starts | – | 149 → 149 |
| `measure-fps` | Close-up frame rate | Starts with `--headless` | – | 201 → 201 |
| `measure-view` | Pan, zoom, scrub frame rate | Starts | – | 210 → 207 |
| `measure-ground` | Ground detail off and on | Starts (`--headless`) | – | 87 → 89 |
| `terrain-bench` | Time to detail, fps, texel size | Could not run | – | 354 → 355 |
| `time-people` | Rebuilding close-up people | Runs to the end | 34.0 s before, 38 s after | 109 → 109 |
| `share-card` | Rewrites the share card | Runs to the end (invented world) | 8 s before, 11 s after | 61 → 61 |
| `tree-atlas` | Rewrites the tree atlas | Runs; byte-identical output | 9 s (file unchanged) | 128 → 128 |
| `prove-guards` | Each codebase check catches its old mistake | Runs; one stale case (`early-detail`, since 27/12/2026) fixed and proven | 49 s before (exit 1), 47 s after | 299 → 299 |

Libraries (imported only, nothing to run): `browser`, `check-browser`, `flag-query`, `flags-lib`, `jest`, `made-up-world`,
`measure-lib`, `measure-trees`, `page-deck`, `registry`, `smoothness-lib`, `smoothness-page`, `static-server`,
`terrain-bench-lib`, `visual-lib`.

## Deleted (9 files, 1,349 lines)

| Script | Lines | Why it no longer proves anything | What still covers the ground |
|---|---|---|---|
| `verify-layouts.mjs` | 64 | It recorded the card line and whether the layouts were explained, and asserted neither: only console errors failed it | `settlementLayout.test.ts`, `hoverCard.test.ts` |
| `verify-modern.mjs` | 57 | No assertions: screenshots for research 0021, long decided | `test_modern_population.py`, `provenance.test.ts` |
| `verify-prehistory-arrivals.mjs` | 69 | It read arrival cells in the served images. The same arrivals are pinned where they are made. **It did also show that the served images matched the model; nothing checks that now but `scripts/smoke.sh`'s signatures** | `test_prehistory_population.py`; decoding by the `webp-decode` check |
| `verify-regularity.mjs` | 46 | Screenshots and console errors only; rows are judged by eye | `settlementRegularity.real.test.ts`, `siteRegularity.test.ts` count them |
| `verify-shelters.mjs` | 81 | No assertions | `dwelling-shots` takes the off/on pictures; `shelters.test.ts` |
| `verify-terrain-scrub.mjs` | 66 | Clicks a "Terrain" button the app no longer has | `pnpm smooth`'s time journeys |
| `verify-year-crossfade.mjs` | 344 | Waits for layer ids `units-<year>` (now `units-continuous@…`) and Units/Grid buttons that are gone | `useYearCrossfade`, `useUnitMorph`, `usePairProgress` tests |
| `test-httpvfs.mjs` | 555 | Tests reading MBTiles with `sql.js-httpvfs`, which is not installed: the data is WebP now | nothing to cover |
| `terrain-shots.mjs` | 67 | Clicks the same gone button and a label class that is gone | `terrain-detail-shots`, the `terrain` check |

## Stale selectors fixed on the way

`ice-shots` and `pastwater-shots` waited for `ice-note` and `pastwater-note`, which the app no longer has; they now read
the "How we know this" text. One comment in the app still names the old close-up script
(`components/footsteps/FootstepsViz.tsx:21`): left, because the spec says not to change the app.
