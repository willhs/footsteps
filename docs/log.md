---
id: docs-log
type: note
purpose: "Record implementation and documentation updates"
---

## [2026-12-31] update | Shared links open the view they were copied from

The address only carried what a link arrived with: moving the map or the time bar never changed it, and some bad addresses
opened the error screen or a blank map. Now one module (`footsteps-web/lib/address.ts`) reads and writes it: the view is
written over the current history entry once it rests, every bad value falls back on its own, and a link that names a view no
longer picks up the reader's saved switches or globe ([shared links](ops/shared-links.md),
[report](tasks/0055-footsteps-a-shared-link-always-opens/report.md)).

## [2026-12-31] fix | Three checks that gave agents wrong answers

- `pnpm visual` compared with committed screenshots that had gone stale: all ten scenes failed on an untouched tree. It now
  builds where the branch left main and compares the two builds; the committed screenshots are gone
  ([visual-regression.md](ops/visual-regression.md)).
- The local browser harness served old `data/tiles/grid` images over the published pre-HYDE ones. It now takes `prehistory`
  first, as deploy does, and says `DATA GAP` for a grid file this machine lacks.
- `first-load.mjs --flags` reported the smoke layer in the first load when it was split out. Layers are now marked by their
  quoted `layerName`, and CI's `check:first-load-js` fails if any on-demand marker is in a first-load script.

## [2026-12-31] update | Wool, linen, goat-hair tents and stitched shoes wait until they were there

Close-up clothes, tents and footwear now check the date rules beside 0053's list (`footsteps-web/lib/roleFacts.ts`): wool and
felt once an animal for wool had reached the cell, goat-hair tents once goats had, linen and stitched shoes in the Americas, the
Pacific and Australia once Old World animals had. `lib/thingEras.test.ts` walks every region and year. Pottery outside East Asia,
roof tiles, cotton and metal have no source that could be opened and are listed in
[the report](tasks/0054-footsteps-buildings-crops-clothes-and-tools/report.md).

## [2026-12-31] update | Nobody does a job before it existed: one dated list of roles

`footsteps-web/lib/roleFacts.ts` is now the one list of what people do close in and what had to reach a place first. Shepherds wait for the
sheep claims (never a horse alone), llama and reindeer country has none, the Andes and much of the Americas have no milkers before Europeans, camps with
nothing to ride mend ropes instead of tack, the weaver's drawn portrait holds a basket before spindles, and the herder's card
shows no goat where there was none. Unsourced roles are listed in
[task 0053's report](tasks/0053-footsteps-nobody-does-a-job-before/report.md).

## [2026-12-30] update | Each check keeps its own broken example

The mistakes `footsteps-web/scripts/prove-guards.mjs` puts back now sit beside their checks (`x.proof.mjs`), found by the
script, so a new check no longer edits it ([how to add one](guides/common-mistakes.md)). All 37 earlier cases are unchanged;
`cardColumn`, `flagDecideBy` and `spotRules`, which had none, got one each, and a test in `lib/guards/` with none now fails
the run. Jest is started by its own shim rather than through `pnpm test`.

## [2026-12-30] update | Each claim check stands alone, and says how to fix what it finds

`footstep-generator/claims_check.py` is now the command and a `CHECKS` table: each of 12 checks, the rule it counts under
and what it is for in plain English. Each check is a module in `claim_checks/` with its own `tests/test_claim_<name>.py`.
A failure names the file and claim, what is wrong or missing, and what a valid fix looks like in that file's own fields
and coordinate order; a file that cannot be read is now one line, not a traceback. No claim, source or data changed, and
old and new pass and fail the same claims
([how that was checked](tasks/0051-footsteps-claims-check-py-24-kb/findings.md)).

## [2026-12-30] update | A URL flag is one row

Thirty days of history showed URL flags as the one shared part that the December clean-ups had not reached: each flag's name was typed again in
up to six lists. The page's record of flags, the close-up's flags, the "What to draw" menu and the live switches now come from the flag's row in
`footsteps-web/lib/flagRegistry.js`. Nothing on screen changes. The script in every page's head is 6.8 KB, was 15.0 KB: it carried every flag's
description. `lib/guards/flagLists.test.ts` fails if a file lists the flags again. How it was chosen, and a past feature redone:
[plan](tasks/0050-one-place-per-flag/plan.md).

## [2026-12-30] update | What people do through the day is one table, and villages without herd animals have no herders

The routine's facts (who does what, when, what must have arrived first, and on whose say) are typed rows in
`footsteps-web/lib/routineFacts.ts`; `lib/routine.ts` only picks from them, with 2,956,974 old answers unchanged.
`lib/routineEras.test.ts` walks every era, hour and kind of person, and found village "herders" driving herds out where no herd
animal had arrived; that role now farms. It also found potters before their region's pottery date; they now farm too.
Doubts about pottery dates, forges and grain are left for Will:
[report](tasks/0049-footsteps-routine-ts-one-table-of/report.md).

## [2026-12-29] update | One command for the browser checks

`pnpm check:browser` (in `footsteps-web/`) picks the checks a change needs from `scripts/registry.mjs` and runs them one after
another in one browser; `--list` only prints them, and pictures and measurements are listed with their own commands
([browser checks](ops/browser-checks.md)). The 15 `verify-*.mjs` scripts still worth keeping and `script-sheet` moved to
`scripts/checks/`; 9 scripts that no longer proved anything were deleted
([report, with why](tasks/0048-footsteps-22-verify-scripts-become-one/report.md)). The app did not change.

Found on the way: `verify-terrain` had failed since typed years started sliding into place (#188), `phone-layout` still
expects a sheet with no card open (four of its checks are out of date), and `ice-shots` and `pastwater-shots` waited for notes
the app no longer has. No check that needs real data was run: the machine that did this has none, and no graphics card.

## [2026-12-28] refactor | Every URL flag listed; `?settlements` and `?sites` deleted; a new flag now needs a decide-by date

All 46 flags are in one table ([audit](tasks/0034-footsteps-list-every-flag-delete-the/audit.md)) with their default, since when,
what was decided and how much code depends on each. Two were on by default and settled, `settlements` and `sites`, so they
and the old Units builder (even groups of 30, 60 and 300 at random spots) are gone. Old links that carry them open at the same
place and year. Nothing turned down in writing was still in the code. 33 flags wait for Will: 17 behind one question (should
"What to draw" keep a switch for each finished feature?) and 16 never decided.

A new flag needs `decideBy` in `lib/flagRegistry.js`; `lib/guards/flagDecideBy.test.ts` fails once that date is 60 days past.
View parameters need none, and the flags that existed before are exempt.

App and Python source (tests, proof scripts and docs apart): 62 lines added, 171 removed. `units.test.ts` (98 lines, five
cases, all for the old builder) is deleted. Web tests went from 2,888 to 2,854: 41 cases went with the two switches and the
old builder, 7 were added for the new check and old links. The built app before and after matched pixel for pixel on three
views with made-up population images (there is no real data on the machine that did this).

## [2026-12-28] fix | Four small bugs: hair under a cap, body paint, the 180 degree line, a stuck pan key

Spec `docs/tasks/0047-footsteps-four-small-bugs-the-cloud/task.md`. All four were real; each had a failing test first.

- A cap over covered hair no longer paints the close-cut hair in the clothes' colour (`hairFor`, `lib/avatarSpec.ts`).
- On a firm wardrobe row the atlas's modelled body paint no longer decides; the row's chance does (`ornamentsAndPaint`).
- The close-up ground's colour wraps across the 180 degree line (`sampleEraInto`, `lib/eraGround.ts`).
- Pressing Cmd lets go of held pan keys (`hooks/useGlobeViewState.ts`). Simulated in a test, not reproduced on a Mac.

18 of the 98 pinned figures changed, one field each:

- `hairIsWrap` true to false: Amazon 1000 CE (boy, youth, man, old man); Rome 100 CE (woman, man, old woman, old man).
- `paint` true to false: Moravia 25,000 BCE (small girl, boy, woman, old man); Denmark 1300 BCE (small girl, boy, youth,
  woman, man, old woman).

## [2026-12-27] refactor | A new layer, control or piece of shared state no longer goes through FootstepsViz.tsx

`FootstepsViz.tsx` had 119 edits in 60 days, three times more than any other file: 37 for a map layer, 32 for something on screen, 20 for
shared state, 16 for one more fact on a card, 14 tidying ([why each](tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md)).
It now only puts lists together (425 lines to 67): layers in `mapLayers.ts`, buttons and panels in `mapControls.tsx`, the rest of the display in
`mapOverlays.tsx`, and what the page knows in seven named parts under `mapState/`. [Where things go](guides/map-part.md).

A test written against the old file records what every hook and card is given, the layer order and the renders per action; it passes unchanged.
Another fails when the page imports a feature again, or when a function made in it uses the shared record: that kept old map layers in
memory (found with `scripts/verify-close-up-visits.mjs`, fixed before landing). `scripts/map-layers.mjs` can now compare two builds on a
machine with no data or graphics card (`--made-up`).

## [2026-12-27] refactor | Styles live with their part; dead rules gone

`app/globals.css` went from 893 lines to page defaults and shared colours and sizes. Deleted: the rc-slider and old time
slider rules (nothing had imported rc-slider since the time bar became a canvas; the dependency went too), `.glass-panel`,
the loading bar, the year and metric flashes, three unused `ov-` classes, and the Next dev-overlay toast rules (the overlay
draws in a shadow root, out of a page stylesheet's reach). Single-owner styles are now Tailwind utilities on their
elements; shared and descendant rules sit in `.css` files beside their owner. `lib/guards/styles.test.ts` holds it
([common mistakes](guides/common-mistakes.md)). The built stylesheet went from 48,038 to 40,969 bytes unpacked (gzip
10,456 to 8,824; zstd, which Caddy prefers, 11,211 to 9,399).

## [2026-12-27] update | The map grid: one clear path from request to picture

Each rule between "the year changed" and "the picture changed" has one owner: `hooks/gridLane.ts` asks a worker, `hooks/gridLoader.ts` says what
is kept, who is asked and what waits, `hooks/useYearGrid.ts` holds the year on the page, and `useGridLayer.ts` only puts layers together. Every
array is the same at 24 times by 4 looks, and it is no slower. New check `lib/guards/buildsBlockNobody.test.ts`: nothing drawn first may wait behind
a whole year being built, the bug that came back most. The path, the history and the figures: [findings](tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/findings.md).

## [2026-12-27] fix | The two time bars share one idea of time

`lib/timeScale.ts` is now the one home for position and year, snapping, keys and what a screen reader hears, used by the
time bar and the `?bar=old` navigator. Fixed on the way: a tap on a moment with a finger's wobble missed it, a marker
beside the needle could not be pressed, Escape saved the typed year, a second finger took the drag, Alt+Left was
swallowed, the screen reader heard a different year from the screen, and year 0 read "0 CE". The look is unchanged.
Findings: [plan](tasks/0040-footsteps-the-time-bar-and-time/plan.md).

## [2026-12-27] research | Ice age clusters stay in mapped Europe only

- Clusters at imagined places in the rest of the world were built, tuned and dropped: nothing says where they were, or that people there were
  as clustered ([research 0034](research/0034-ice-age-clustering/research.md)).

## [2026-12-27] update | One rule for every number on screen (task 0041)

`lib/estimate.ts` is now the only place that rounds a figure, writes a range or hedges it; the sources panel it used to hold is
`lib/estimatePanel.ts`. `lib/guards/rawNumbers.test.ts` fails when another file words a number itself. Every number and date on
screen, its source and its certainty are listed in [design/numbers-shown.md](design/numbers-shown.md), with 13 wording changes
left for Will.

What reads differently: modelled group and town sizes show two figures ("about 4,300", not 4,321); a modelled year shows to
the nearest 100 wherever it appears, not only on the readout; year 0 is "CE" on dated sites as on the time bar; a tiny, huge or
missing value no longer reads "0 thousand", "1000 million", "≈ 1 person" or "NaN".

## [2026-12-27] refactor | Placing groups on the map runs in named steps

`buildSettlementUnits` was one function of about 140 lines. It now runs five steps in the same file: how many groups each cell holds, which cells
ice or past water leaves out, each group's size and way of moving, the cell's people over its groups, and where each group goes
([the steps](ops/settlements.md#the-steps-in-code)). A cell's three streams of random numbers are named in one place, with why their order must
not change. The map is the same: every output array over a made-up world of 384 cells was pinned before the split and passes unchanged, and
200,000 made-up cells give the same bytes, in about a fifth less time.

## [2026-12-27] refactor | The map's limits and the WASD pan are plain functions with tests

`useGlobeViewState` held the limits, the zooming and panning flags and the keyboard pan in one file, and nothing tested the limits or the keys.
The limits and what counts as a zoom or a pan are now `footsteps-web/lib/viewLimits.ts`; one frame of the WASD pan is
`footsteps-web/lib/keyboardPan.ts`; the hook keeps the view, the listeners and the frame loop. The hook's tests were written against the old
file first, and a random run of keys, zooms and pans gave the same views and flags from both, frame by frame. The old longitude limit had a
floor of 10 degrees that no allowed zoom could reach; it is gone. The pan goes about 1% further in its first second at 30 frames a second than at 60.

## [2026-12-27] refactor | Sign tables and atlas build in steps; a check that every hand-written claim has a source

`script_glyphs.py` and `anthropology/build.py` are now short entry points over `glyphs/` and `anthropology/atlas_build/`
(read, check, fill, write). Both write byte for byte what they wrote before, compared on made-up inputs because this
machine has no `data/`; the atlas was not rebuilt. A mistyped or repeated sound in a sign spec used to be dropped without
a word and now fails, naming the script. New: `footstep-generator/claims_check.py` reads the seven hand-written fact files
and found 7 problems among 216 claims, none of them changed
([the list](tasks/0033-footsteps-script-glyphs-py-and-anthropology/findings.md)). The test fails only when a rule finds
more than `claims_baseline.json` records.

## [2026-12-27] refactor | The 3D person is worked out in named steps

`avatarSpec()` was one function of about 100 lines whose random draws all come from one generator, so adding or moving one changed every
later part of every figure, unseen. It is now named steps (body and height, beard, colours, hair, ornaments and paint, work) in the same file, and
`DRAW_ORDER` lists every draw in order, held by a test ([from a person to a figure](ops/avatar.md#from-a-person-to-a-figure)). Each step's rules
have their own tests. No figure changed: the whole spec of 98 made-up people was pinned before the split and passes unchanged.

## [2026-12-27] refactor | One table of steps into the 3D close-up and back

The steps from the flat map to the close-up (`flat`, `fetching`, `building`, `covered`), what each shows and what moves it on are now one
table, `lib/closeUpSteps.ts`; the page, the flat map and the 3D ground follow from it
([going in and coming back out](ops/close-up-scene.md#going-in-and-coming-back-out-2026-12-27-task-0039)). `lib/close3d.ts`, which the task named, holds
no steps: it is mesh maths, sound and only long, and stays. Two faults in the interrupted and failed moves are fixed: leaving
half way left a frame loop running for the life of the page (ten such visits: 11 loops, now 1), and a view whose tiles failed counted as
covered, so the flat map lost its relief and ice with nothing over it. Graphics memory was and is steady over ten visits, and the picture at rest is
the same. `scripts/verify-close-up-visits.mjs` checks all of it on made-up data ([plan and results](tasks/0039-footsteps-close3d-ts-one-clear-set/plan.md)).

## [2026-12-27] refactor | Past water: one entry per place, one pipeline

Each past lake or coast had its own script. A place is now a data entry (`footstep-generator/past_water_places.py`: dates, water
levels, sources, how sure we are, shape) and `past_water_build.py` writes every one the same way. Only the modelling that differs
keeps its own module: published polygons, the traced figure, the Basin of Mexico's close-up shore. `past_water_texcoco.py` is gone.
Nothing a visitor sees changed: `tests/test_past_water_pins.py` rebuilds every committed file byte for byte from inputs reconstructed
out of them, and pins the steps whose real data is not in the repo on made-up inputs. One gap for Will: the Basin of Mexico entry
names no publication for its dates ([past water](ops/past-water.md), "Sources still missing").

## [2026-12-27] review | Where a group sits: faster in Chromium, slower in WebKit, so the refactor does not land

An independent review timed the first cold pass of `eb989793` against main (`4949d14e`) as users run it: `next build` static exports,
ranking in a web worker, a fresh browser each run, 16 spots a cell, past water and ice on, on a Mac with load average 13–33. These
replace the Node figures above as the measure. "all" is 3.59 million land and shelf cells; "pop" is 2.69 million, without Antarctica.
Milliseconds, main → branch, median (minimum):

| Engine and build | Cells | Runs | 1900 | 21,000 BCE |
|---|---|---|---|---|
| Chromium, minified | all | 9 | 3266 → 2796, −14 % (3098 → 2639) | 3303 → 2936, −11 % (3170 → 2749) |
| Chromium, minified, rebuilt | all | 9 | 3134 → 2673, −15 % (3029 → 2628) | 3601 → 3059, −15 % (3377 → 2902) |
| Chromium, minified | pop | 9 | 2413 → 2064, −14 % (2295 → 2041) | 2631 → 2250, −15 % (2497 → 2153) |
| WebKit, minified | all | 5 | 2518 → 2929, +16 % (2450 → 2888) | 2730 → 3084, +13 % (2643 → 3003) |
| WebKit, minified | all | 10 | 2918 → 3003, +3 % (2420 → 2973) | 2760 → 3069, +11 % (2621 → 3006) |
| WebKit, minified | pop | 10 | 2038 → 2252, +11 % (1834 → 2187) | 2075 → 2358, +14 % (2035 → 2300) |
| Chromium, not minified | all | 7 | 2744 → 2916, +6 % (2614 → 2849) | 3083 → 2968, −4 % (2990 → 2891) |
| Node 22, transpiled, separate modules | pop | 9 | 2370 → 2887, +22 % (2167 → 2576) | 2922 → 2882, −1 % (2772 → 2710) |

- The 10-run rows, the pop rows and Node alternated which version went first; the other rows ran main first in each pair.
- Not measured in Firefox (it did not start headless) or on a phone; WebKit here is Playwright's, not Safari.
- **Same spots:** no difference over all 9,331,200 cells for 125 distinct sea-level and exclusion sets and 48 more from every whole year,
  more than the 16 sets checked above.
- **Also found:** repeat passes over cached cells are 3–33 % slower in Chromium (about equal in WebKit; cause not tested). The new tests
  miss some breaks, among them `readWindow` returning the wrong sea state when the sea rises again, `grow()` losing the cache, and
  `unresolved` always false. The branch guard passes a special case written as arithmetic, and does not count `default`.

## [2026-12-27] fix | Where a group sits: faster than main in WebKit and Chromium, with the same spots

Will sent the branch back again for speed. A first attempt timed only 16 spots a cell and was failed by review: at the 1, 2 and 8 spots
the app mostly asks for, WebKit was 2–4 % slower on the first pass and about 30 % slower on a repeat pass. Three causes, all in how
Safari's engine (JavaScriptCore) compiles the code; the rules and their order are unchanged:

- The sort ran inside the loop that measures each spot. It is now its own loop, `sortByKey`, and needs only the key, since each
  rule's keys lie above the earlier rules' (a test pins this).
- The walk called each rule through the `SPOT_RULES` objects, which cannot be inlined. It now calls the same functions through
  constants taken from the list.
- A shortcut that reused the offsets just after ranking was never skipped on a first pass, so the first later pass recompiled.
  Removed.

`next build` of both versions, ranking in a web worker, a fresh browser each run, order alternated, 3,594,091 land and shelf cells,
past water and ice on, 10 runs each, load average 5–15. Median ms, main → branch. No first pass was slower than main in any pair.

| Engine, year | Spots | First pass | Repeat pass (cached) |
|---|---|---|---|
| WebKit 1900 | 1 | 2279 → 2127, −7 % | 159 → 155, −3 % |
| WebKit 1900 | 8 | 2302 → 2159, −6 % | 201 → 197, −2 % |
| WebKit 1900 | 16 | 2360 → 2216, −6 % | 246 → 241, −2 % |
| WebKit 21,000 BCE | 1 | 2438 → 2343, −4 % | 169 → 158, −7 % |
| WebKit 21,000 BCE | 8 | 2491 → 2385, −4 % | 214 → 201, −6 % |
| WebKit 21,000 BCE | 16 | 2522 → 2422, −4 % | 258 → 245, −5 % |
| Chromium 1900 | 1 | 2897 → 2062, −29 % | 211 → 199, −6 % |
| Chromium 1900 | 8 | 2932 → 2093, −29 % | 251 → 240, −5 % |
| Chromium 1900 | 16 | 2983 → 2142, −28 % | 297 → 287, −3 % |
| Chromium 21,000 BCE | 1 | 3038 → 2198, −28 % | 229 → 219, −5 % |
| Chromium 21,000 BCE | 8 | 3080 → 2241, −27 % | 272 → 258, −5 % |
| Chromium 21,000 BCE | 16 | 3138 → 2284, −27 % | 319 → 305, −4 % |

- **Same spots:** no difference from main in the order, offsets, dry count, cause or `isWet` over 475 million comparisons, which
  cover every cell and every year step.
- Added tests for two breaks the review found uncaught: the cache growing, and `isWet` straight after a dry cell. The branch
  guard's counts went down to 13 (`siteRules.ts`) and 60 (`siteRanking.ts`).
- Not measured in Firefox, real Safari or on a phone.
- **Slower than main, found by the second review (`fcabe51d`):** point lookups. Without the last-cell memo listed as deleted above,
  `isWet` straight after `spotsFor` on the same cell works the exclusions out again. With 4 lookups on every fourth cell, a repeat
  pass was 10–30 % slower (about 100–190 ms); with every cell asking, 25–80 %, and the first pass in WebKit at 21,000 BCE 8 % slower.
  The first ranking pass alone is not affected. Restoring the memo changes no choice and closed the gap in the review's trial.
  A third cached pass in WebKit 1900 was also 2–7 % slower; cause not tested.
- **Code is longer still than main:** 547 lines in the two files against 465 (406 against 375 without blank and comment lines).

## [2026-12-27] fix | Where a group sits: the last-cell memo is back, and every first pass is faster than main

The memo in `setLive` listed as deleted above is restored: it changes no choice, and without it the `isWet` lookups that follow a
cell's spots were slower than main. `ordered rules` and tests are unchanged; the branch guard's count for `siteRanking.ts` is 63.

`next build` of main (`ec50faad`) and this version, ranking in a web worker, a fresh browser each run, order alternated, 8 runs each,
3.59 million land and shelf cells, past water and ice on, load average 3–19. Median ms of the first cold pass, main → branch.
Spots 1, 8, 16: that many per cell. "Mixed": 1, 2 or 8 by cell. "Lookups": 8 spots and 4 `isWet` per cell.

| Engine, year | 1 spot | 8 spots | 16 spots | Mixed | Lookups |
|---|---|---|---|---|---|
| WebKit 1900 | 2338 → 2186, −7 % | 2401 → 2194, −9 % | 2376 → 2234, −6 % | 3011 → 2805, −7 % | 3193 → 2500, −22 % |
| WebKit 21,000 BCE | 2463 → 2379, −3 % | 2529 → 2408, −5 % | 2572 → 2462, −4 % | 3160 → 3016, −5 % | 2872 → 2713, −6 % |
| Chromium 1900 | 2989 → 2130, −29 % | 3060 → 2156, −30 % | 3120 → 2239, −28 % | 3221 → 2378, −26 % | 3367 → 2485, −26 % |
| Chromium 21,000 BCE | 3125 → 2261, −28 % | 3156 → 2277, −28 % | 3180 → 2357, −26 % | 3345 → 2500, −25 % | 3475 → 2635, −24 % |

- The branch was slower in 1 of the 160 first-pass pairs (WebKit, 21,000 BCE, 1 spot).
- Repeat (cached) passes, not part of the condition: Chromium 0–14 % faster. WebKit between 8 % faster and 2 % slower on the second
  pass; on the third, up to 8 % slower in 1900 with 1, 8 or 16 spots (about 12 ms).
- **Same spots:** no difference from main in spots, dry count, cause, unresolved or sampled `isWet` over every cell, for 362 distinct
  sea-level and exclusion sets from every whole year (483 passes, 4.5 billion cell-years).
- Not measured in Firefox, real Safari or on a phone.

## [2026-12-27] review | Where a group sits: passes; two new tests are weaker than noted above

An independent review of `de7d05ea` repeated the timing (9 runs each, load 2.5–8): the first pass was faster than main in all 180
pairs, by 3–6 % in WebKit (21 % with 8 spots and 4 lookups in 1900) and 25–28 % in Chromium, with the same spots.

- **Correction:** the tests added "for two breaks the review found uncaught" do not catch them. All tests still pass with either
  copy removed from `grow()`, or with `calm = false` removed from `isWet`. A better cache test needs a cell with sea nearby but none
  under water and one with an exclusion in force; a better `isWet` test needs a sea or modelled-lake point after ranking inland.
- **Lines, main → now:** 465 → 556 in the two files (375 → 413 without blank and comment lines). The task's "clearly fewer lines"
  is not met; Will put speed first.

## [2026-12-27] refactor | The population before 10,000 BCE: named steps, and a source or an admitted guess for every number

`prehistory_population.py` now runs nine named steps from past climate to people on the map, each saying what goes in, what comes out and
whose work it rests on ([method](ops/prehistory-population.md#method)). Every number in it and in `arrivals.yaml` names a source or is marked
our guess, and `test_prehistory_sources.py` fails when one has neither. All 90 images and the totals are byte for byte the same, so nothing
needs publishing. `compare_published_totals.py` sets the model against the estimates we cite. Europe's ice age dip turns out about twice
as deep as intended, and Sahul is far above the low estimates: [findings for Will](tasks/0042-footsteps-prehistory-population-sourced-steps/findings.md).

## [2026-12-26] refactor | Where a group sits: what was deleted, and what the refactor did not achieve

Follows the four-ordered-rules entry of the same day. Deleted from `layers/siteRanking.ts`, none of which changes a choice (the pinned
snapshots also pass on the old ranker; old and new agreed on a second sample of 8,541,000 cell-years with past water and ice):

- The last-cell memo in `setLive` (`lastRow`, `lastCol`, `lastEpochs`): the exclusions in force are now worked out on each call.
- The early return in `setLive` for an empty epochs list: filtering by an empty list already leaves none.
- `MARGIN = 0.5`: multiplying the offsets by `2 * MARGIN` was multiplying by 1.
- The 36-bit record of which pixels were under water: the count of them says the same, as the sets at two sea levels are nested.
- The `YearSites` type and its `anyExclusions` field, which nothing read.

## [2026-12-26] fix | Where a group sits: most of the lost speed won back, still behind main

Will sent the refactor back to rank at least as fast as main. **It does not yet.** One cold pass (fresh Node 22 process, first call to
`spotsFor`) over 1,186,044 land and shelf cells, both versions bundled by Next's webpack with modules merged (not minified), runs
alternated, on a Mac with load average 13–20. Median CPU ms, with the minimum in brackets:

| Year | main | refactor as first built | now |
|---|---|---|---|
| 1900 (11 runs each) | 1171 (1130) | 1565 (1549), +34 % | 1278 (1217), +9 % |
| 21,000 BCE (7 runs each) | 1203 (1161) | 1502 (1420), +25 % | 1262 (1193), +5 % |

Wall-clock medians: 1900 1162 / 1562 / 1267 ms; 21,000 BCE 1160 / 1467 / 1219 ms. Not timed in a browser.

- **What won it back:** the four corner reads of `sample` and `waterAt` written out instead of looped; no second read of the window when
  it has no sea; water terms skipped where nothing can be wet; offsets not recomputed straight after ranking.
- **Same spots:** main and this version agree on every one of the 9,331,200 cells for each of the 16 distinct sea-level and exclusion
  sets (167,961,600 cell-years, two sets repeated), and on the repeat calls and `isWet` points checked: no difference.
- **What did not close the gap**, each tried alone or together on the built code: a direct-index window read and water read (2–3 %,
  inside the noise, not kept), a class for the facts, typed-array facts, the rules' walk moved into the ranker, the rules written out
  by hand, and one large `rank` function as main has. The last three were slower. With V8's inlining off, both versions do about the same
  work, so the rest seems to be which functions V8 compiles together. This does not prove that main's speed is out of reach.
- The branch guard's count for `siteRanking.ts` went from 45 to 61 for these speed paths; `siteRules.ts` is unchanged.
- **Longer again:** `siteRanking.ts` 441 lines plus `siteRules.ts` 99, 540 in all, against 465 on main (404 against 375 without blank and
  comment lines).

## [2026-12-26] refactor | Where a group sits: four ordered rules, and `ranker.why`

The choice of spot inside a cell is now one ordered list (`layers/siteRules.ts`: dry land, doubtful shore, sea or lake, modelled lake or
ice), explained by `ranker.why(cell, spot, seaLevel)`; see [site terrain](ops/site-terrain.md). Nothing moves on the map: the old and new
rankers agree on 1,345,944 cell-years of the shipped images. `siteRanking.ts` went from 465 lines to 416, plus 99 in `siteRules.ts`, so the
two together are 50 lines more. A new guard (`footsteps-web/lib/guards/spotRules.test.ts`) fails on a branch added outside the list.

Two things look wrong and were kept, because removing them changes results:

- A cell that is all sea anyway is counted as under ice or water when the modelled layer covers all 16 spots.
- Flooded spots are ordered by `1 + wet`, not `wet`: the addition rounds shares of 0.9999999999999999 and 1 into a tie.

## [2026-12-26] fix | The person's-day API survives a failing model or store

A bad model answer (wrong shape, empty, broken off) is no longer stored as a real day, two people asking for the same
day pay for one call, a trickling call ends at its time limit, and a full or corrupt store gets a plain reply instead of
a dropped connection. Every limit is now set in `deploy/budgie/api/limits.py`; spend values and prompts are unchanged.
Cases, results and what is unproven: [the note](tasks/0028-footsteps-the-person-s-day-api/note.md).

## [2026-12-26] refactor | The 3D person is built, moved and drawn by separate files

`avatarScene.ts` (24 KB) is now a 2 KB join of building (`avatarBuild.ts`, `avatarPaint.ts`), moving (`avatarMove.ts`) and
drawing (`avatarStage.ts`), with one release list ([the viewer](ops/avatar.md#the-viewer)). The viewer is now tested without
a graphics card on the real assets, and six still figures rendered byte for byte the same before and after. The new release
check found that closing a card never gave back the figure's skeletons, or a hair material made and never worn; both are
fixed. The GPU context was already released, so no lasting graphics memory is known to have been lost.

## [2026-12-26] refactor | fields.ts split so each field rule has one owner

`layers/fields.ts` now says where land goes, `fieldShapes.ts` its shape, `fieldCrops.ts` what grows and every colour; the unused
fresh-water reading is deleted. Patches are exactly as before. The first-load check covers `layers/field*` by prefix. Not looked at on
screen: the work machine has no data. [Note](tasks/0027-footsteps-fields-ts-31-kb-split/note.md).

## [2026-12-26] refactor | One owner per rule of a person's day

The ages that count as infant, child and elder, when a trip's legs turn, what someone is doing now, the wake time and the local
sun hour were each written more than once; each now has one owner, and `lib/guards/routineRules.test.ts` fails on a second
copy. Nothing a visitor sees changes (`lib/routine.pin.test.ts`, recorded on the old code). Five disagreements between parts
of the app are kept and listed for Will, among them the 3D figure knapping while its card says "Asleep in the town", in
[the findings](tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md).

## [2026-12-26] test | The shared distances and grid cells have their own tests

`footsteps-web/lib/geo.test.ts` covers `distanceKm`, `fiveDegreeKey`, `gridCellOf` and `lowerBound`, which many modules use and
no test imported directly ([spec](tasks/0037-footsteps-tests-for-lib-geo-ts/task.md)): the poles, 180 degrees, cell edges, repeated
values and a length shorter than the array. Each function was broken on purpose and a test failed. No bug found.

## [2026-12-26] refactor | The card column is decided in one place

`cardColumn.ts` decides which card the bottom left column shows and `overlays/CardColumn.tsx` draws it
([note](research/cloud-architecture-1.md)). Written by a cloud session without data; checked here on real data, old build against
new, on desktop and phone sizes. `verify-phone-layout.mjs` is out of date on main: it expects a phone sheet with no card open.

## [2026-12-26] chore | The food and anthropology Python is type-checked in pytest

`footstep-generator/tests/test_types.py` runs mypy over `footstep-generator/food` and `anthropology` (settings in
`pyproject.toml`), so a type error there fails the normal test run. The existing errors are fixed with annotations and
narrow asserts, with no ignores; `types-pyyaml` is a new dev dependency. See
[common mistakes](guides/common-mistakes.md).

## [2026-12-26] fix | The seven close-up links open on people again

All seven links in [close-up-alive](ops/close-up-alive.md) opened on empty ground. They were aimed at groups that existed only because
every populated 5′ cell held one; since 415b7f7c (25 December) a thin cell holds one by chance. That change is intended, so the links
moved. `pnpm check:links` (now in CI) rebuilds each link's view with the map's own code and fails when a link has no group, or no herd of
the animal it names. Also fixed: the "no group in this view" note stayed silent when the only groups in view belonged to the other data
year of the pair, and so were not drawn.

## [2026-12-26] research | Where is the step change?

One page on what would make Footsteps a different project to walk through ([research 0035](research/0035-step-change/research.md)). Recommended as a cheap bet, not
proven: deal the visitor a random life instead of asking them to find someone. Runners-up: stand in one spot while time runs, and live one day with choices. Two small
scripts measure how varied each would be. Found on the way: all seven links for judging Follow, wild herds and sound open on empty ground. No app changes.

## [2026-12-26] refactor | The map layers: one owner per repeated rule, and a check for each repeated mistake

A month of fixes to `useGridLayer`, `Close3DLayer`, `useTerrainLayers` and `FootstepsViz`, grouped by cause
([common mistakes](guides/common-mistakes.md), "The map layers"; [task 0025](tasks/0025-stop-repeat-map-layer-bugs/plan.md)).
New owners: `layers/stacking.ts` (how a layer sits against the ground), `hooks/usePairProgress.ts` (time between two data years) and
`lib/datedNotes.ts` (when a note about the year shows). ESLint refuses depth settings, plain `BitmapLayer` and a second glide elsewhere;
three new test files and ten proof cases cover the rest. `scripts/map-layers.mjs` compares two builds: 20 views, 539 layers, every
input and pixel the same before and after. One change in behaviour, on failure only: a dropped connection no longer turns the
past-water pictures off for the session.

## [2026-12-25] fix | The sea no longer flashes or goes dark as you zoom in

- **Sea colour.** At zoom 7.5 the 3D ground replaced the flat map in one step, and the sea went from near-black to pale blue. It now keeps
  the flat map's dark navy at every zoom (Will's choice); haze over land comes in from zoom 7.5 to 11.5 ([close-up scene](ops/close-up-scene.md)).
- **Blue to teal.** From tile zoom 11 the elevation tiles have no sea floor, so at zoom 10.5 the open sea turned to shallow teal, and an Ice Age sea to
  land. The depths now come from the zoom 10 tile.
- **Ground below today's sea.** From zoom 11 the camera's far plane cut off ground lower than about 1% of its height, so Ice Age seas and bared
  shelves were a dark blur. It now reaches the lowest ground on Earth.
- **Dark blur.** The flat map keeps its detail until the 3D ground covers the view, instead of leaving a dark grey blur while that loads.
- **Flicker.** A new ground tile now waits for its mesh before it replaces the coarser one, so no frame is left with a hole.
- **Black coasts.** Capes and small islands took the sea's colour from the ~20 km Earth images; they now take the land's beside them.
- **Sea up close.** No cloud shadows or paler shallows on the water, only faint ripples, glint and foam, and centimetre ripples in the elevation
  tiles' sea fill count as sea.

## [2026-12-25] add | Smoothness tests for zooming and the time bar

`pnpm smooth` makes seven fixed journeys (four zooms, three drags of the time bar) and measures sudden colour changes, ground that goes
dark and comes back, and hitches, following the ground as the camera moves. Optional: it needs a real GPU for the moving part, so it is
not in CI. On the code of that day all four zooms failed and the three drags had no colour faults. `docs/ops/smoothness.md`.

## [2026-12-25] feat | Ice age Europe's people gather where camps are found

- 85% of western and central Europe's people move into the core areas archaeologists mapped, which change from period to period. Totals
  are unchanged, and the gathering fades out by 10,000 BCE ([core areas](ops/core-areas.md), [research 0034](research/0034-ice-age-clustering/research.md)).
- The person cards use the same step.

## [2026-12-25] fix | Ice age people no longer stop on straight lines or fill the map at one zoom step

- **Groups.** A 5′ cell with fewer people than one group now holds a whole group by chance (people ÷ group size, fixed per cell) instead of always one:
  110,276 groups at 19,835 BCE, not 1,259,694. Rows and the even carpet are gone ([settlements](ops/settlements.md)).
- **Zoom.** Groups fill in gradually from zoom 5.6 to 8 instead of all at 5.6 to 6.4.
- **Straight edges.** The two ice-age abandonment boxes fade over 300 km, in the app and the person cards alike.
- **Ice.** The margin is a smooth line with a thin rim at every zoom ([ice sheets](ops/ice-sheets.md)).
- **Year.** Modelled years read to the nearest century (19,800 BCE, not 19,835).

## [2026-12-25] update | A quieter on-screen display

Will picked one candidate for each of six problems found by using the live site. The year and people are said once, on the time bar, and
the legend is gone. The hover card is short enough to fit, and a click keeps that same card open instead of swapping it. The settlements
note, "About the data", close-up note and `?explain=1` panel became one "How we know this" panel under the **?**. The controls are a strip
of four icons, with seven switches and "All options" behind one. A marked moment is named beside the year and no longer moves the panels.
On phones the bottom sheet (`?sheet`) is on by default and a place opens it only as far as its first facts. Rules:
[design/hud.md](design/hud.md). A garbled site name ("Osteria dell’Osa") reads correctly.

## [2026-12-25] update | A zoomed-in link's first groups come 3 s sooner

On a phone profile a link that opens close in (Rome, the Ganges, Mongolia) now draws its first groups at about 7 s, not 10-11 s.
A view reads only the 30° squares of the site terrain and water distance under it (about 120 KB, not 3.3 MB), cut pixel for
pixel from the same images (`footstep-generator/image_tiles.py`); the whole images, for the whole map's count, follow once the
view is built, and neighbour-year prefetches after that. Every group is where and as big as before. Figures and what is left:
[research 0033](research/0033-open-faster-phone/research.md#the-zoomed-in-link-groups-2026-12-25-third-pass).

## [2026-12-25] change | A zoomed-in link shows its people sooner

A link that opens zoomed in now fetches the people on screen first and everything that places the groups after. Phone
profile, Rome: first people 8.17 s → 4.45 s, first groups unchanged at 10.0 s, loaded view identical. Sparse herding
views see no change. Figures and what was not taken: `docs/research/0033-open-faster-phone/research.md`.

## [2026-12-25] update | Opens faster on a phone: the first draw waits only for what it shows

On a phone-like connection the default view draws its people in 3.0 s instead of 7.3 s, and a zoomed deep link draws its
groups in 10.1 s instead of 13.6 s, with nothing changed once loaded. The first draw no longer waits for the year before a
data year (never visible), the settlement model's 3.8 MB waits for the first people on a far-out view, and prefetches wait for
the first view. CI now holds the first-load JavaScript at 495 KiB gzipped. Numbers, method and what is left:
[research 0033](research/0033-open-faster-phone/research.md); the measuring tool gained a phone profile, HTTP/2 and
old-against-new runs ([ops/first-load.md](ops/first-load.md)).

## [2026-12-25] refactor | The grid hook: one owner per job

`hooks/useGridLayer.ts` (31.6 KB) now only puts the looks together (11 KB). Who is in view is `layers/groupsInView.ts`
(pure), the unit morph `hooks/useUnitMorph.ts`, the close-in scene `hooks/useStreetScene.ts` and Grid mode's dots
`hooks/useGridDots.ts`. The unreachable Units whole-year cross-fade is gone, and `lib/guards/gridHook.test.ts` keeps other
modules from importing the hook. Nothing drawn changed: 12 views from the whole world to one farm have the same layer props,
buffers and pixels before and after. The [review](research/0032-map-layers-architecture-review/research.md) ranks two
more candidates (the left column's cards, `fields.ts`), not built. Found on the way: nine of the ten `pnpm visual` baselines
are stale on the old code too.

## [2026-12-25] refactor | The day API has one file per thing that changes

`day_api.py` (32 KB) and `atlas.py` (29 KB) held request checking, prompts, caching, caps, the model call and both atlas
rule sets. They are now 13 files in `deploy/budgie/api/`, the largest 11 KB (see [architecture](architecture.md)):
`day_api.py` is only HTTP, `page_requests.py` says what may be asked, `answers.py` chooses the answer, `day_prompt.py`
and `gapfill.py` say what the model is told, and the atlas is split into its record shape, measured rules and modelled
rules. "Before HYDE" (`is_modelled`), the record's cell and era block and the cell-key centre were written out in several
places; each now has one owner in `atlas_record.py`. The Dockerfile copies `*.py`.

No behaviour changed. The old and new servers were run side by side on 174,765 requests (every atlas cell and era, bad
input, caps, a failing model, missing data) with the model stubbed: responses, prompts, cache keys and logs are
byte-identical, so cached days and gap-fills are still served. The 25 KB check's listed exceptions are all web files, so
none went; `tests/test_day_api_modules.py` now holds the API to the same limit and keeps prompts out of request handling.

## [2026-12-25] refactor | The crop and animal tables are packages

`food/crops.py` (44 KB) and `food/animals.py` (43 KB) are now `food/crops/` (near_east, asia_africa, americas, tropics)
and `food/animals/` (herds, pack, household, plus the fronts sheep, goats and cattle share). `CROPS` and `ANIMALS` import as
before, so no caller changed. Citations used by several files are in `food/sources.py`; the "first era that has reached this
date" rule, written out in both `build.py` and `gate.py`, is `model.first_era`. No claim, number or source changed: the
tables, gate, `claims.csv`, `food.json` and the web export built from real tiles are byte-identical before and after.

The 25 KB check (`fileSize.test.ts`) never read Python, so neither file was on its list. `tests/test_food_tables.py` now
holds `food/` to the same limit and pins what eight places hold. `test_food_gate.py` now compares the committed
`domesticatesGate.json` with what the tables give (before, it checked only the shape). See [food](ops/food.md).

## [2026-12-25] refactor | Clothing and figures each have one owner

`lib/wardrobe.ts` (58 KB) is now `lib/wardrobe/`: the rows, sources, numbers and region boxes (what people wore), `choose.ts`
and `atlas.ts` (choosing) and `pieces.ts` (which meshes draw it). `layers/people.ts` (46 KB) is now `peopleGen.ts` (who stands
where), `personCard.ts` (the card's words) and `PeopleLayer.ts` (drawing). The largest new file is 21 KB. Code was moved, not
rewritten; wardrobe answers, generated people, card words and shader source compare identical before and after.
See [avatar](ops/avatar.md#the-wardrobe-libwardrobe).

New check `lib/guards/fileSize.test.ts`: a source file is at most 25 KB. There was no size check before. Three older files are
over and listed with ceilings (`fields.ts`, `useGridLayer.ts`, `FootstepsViz.tsx`); see
[common mistakes](guides/common-mistakes.md).

## [2026-12-25] fix | Nobody stands in water, and the close-up label names only what is drawn

Candidates 4 and 3 of the [architecture review](research/architecture-review-2026-12/research.md), which is now all done.

- **Label (bug C):** built from the same `closeUpRules` answer that decides what is drawn. It no longer names trees zoomed out, fields
  before 10,000 BCE, or fields and herds with `?settlements=0` or `?mode=grid`.
- **People in water (bug B):** one rule, `stands`, for huts, hearths, smoke and people: a household is dry or not as a whole
  ([close-up scene](ops/close-up-scene.md#nothing-stands-in-the-sea-a-past-lake-or-on-the-ice)).

## [2026-12-25] chore | Mistakes made twice now fail a check

- Added codebase-wide checks in `footsteps-web/lib/guards/` (close-up label, dry ground, lazy loading, load caches, proof-script
  flags) and `footstep-generator/tests/test_deploy_wiring.py`. `footsteps-web/scripts/prove-guards.mjs` puts each past mistake
  back in a copy and shows the check fail. Table: [common-mistakes](guides/common-mistakes.md).
- Recorded, not fixed: review bug B (people in past lakes, ice and sea), bug C (the close-up label names undrawn layers) and
  three hand-written load caches.
- `scripts/smoke.sh` now asks for the animals, food and dated-sites files; three verify scripts lost a no-op `?settlements=1`.
- Guides: [close-up layer](guides/close-up-layer.md), [new dataset](guides/new-dataset.md), [historical rule](guides/historical-rule.md).

## [2026-12-25] update | One module fetches, decodes and keeps files; close-up memory is bounded

Candidate 5 of the [architecture review](research/architecture-review-2026-12/research.md#5-fetch-once-decode-keep-worth-exploring),
with its bugs D and E. About twenty hand-written caches now go through `lib/loadOnce.ts`, and the images that carry numbers
are read through `lib/dataImage.ts`. A failed request for the ground pictures is asked again. The close-up holds 4 era images
as pixels however many years are visited (34 MB, was 352 MB after 40): limiting the cache was not enough, because deck.gl
keeps each long-lived layer's first ground, so every ground now reads one shared pair of images. Nothing looks different.

## [2026-12-24] fix | The ground picture follows the map's way of life

Hovering herders often showed a foragers' picture captioned "foraging" above a row that said "Herding" (bug A of the
[architecture review](research/architecture-review-2026-12/research.md)). The picture and caption now take the map's class for the cell.
It changes 9.8% of peopled cells' cards. Outside steppe only the caption changes for herders: there is no other herding painting.

## [2026-12-24] refactor | One owner for how people lived and what had arrived

`footsteps-web/lib/waysOfLife.ts` answers both, for the map, card, picture, fields, herds, clothes and routine (review candidate 1). The old gate module, the
0.5° rule and the hand-written herd list are gone; `food/gate.py` writes `lib/herdAnimals.json`. TypeScript and Python are compared on every limit and every
1° cell. Old and new answers over 123 years: [ways-of-life-comparison](research/architecture-review-2026-12/ways-of-life-comparison.md).

## [2026-12-23] refactor | Data addresses and versions in one table

Candidate 2 of the [architecture review](research/architecture-review-2026-12/research.md). Each dataset's file addresses and
`?v=` are now in `footsteps-web/lib/dataFiles.json`, read by the app (`lib/dataFiles.ts`) and by `smoke.sh`, the drift check
and the atlas build (`footstep-generator/data_files.py`). Seven version constants and the `sed` scraping of TypeScript are gone.
To bump a version, edit the table.

The app asks for the same addresses as before (every year compared). `smoke.sh` now asks for terrain, habitat and language
expansions with the app's `?v=`, which the edge caches apart from the bare address; 346 ok against prod. Still open: food,
animals and dated sites are not in `smoke.sh`, and the terrain colour pyramid has no drift probe.

The committed `pnpm visual` baselines already differed from `main` before this change (9 of 10 scenes), so before and after
were compared with baselines shot from the old build, which were not committed.

## [2026-12-23] add | Three close-up prototypes behind flags: follow a day, wild herds, sound

`?follow=1` plays one person's day in about a minute, `?wild=1` walks a herd of the place's large animals past the camp, `?sound=1` adds a
synthesised soundscape. All off until Will picks. Links, what to judge and the five ideas not built:
[ops/close-up-alive.md](ops/close-up-alive.md). Flags off is pixel-identical to the build before (`scripts/alive-shots.mjs off`).

## [2026-12-23] add | Architecture review of the world and close-up code

[Report only](research/architecture-review-2026-12/research.md): five rules spread over several files, ranked. First: how people
lived, where the hover card's ground picture shows foragers in about half of herder cells (seen on prod). Then dataset addresses and
versions, where things may stand, the close-up label, and fetch-once loaders. Six bugs with ways to reproduce them; none fixed here.

## [2026-12-22] update | AGENTS.md cut to under 8 KB

The subsystem-by-subsystem section of `AGENTS.md` moved to [architecture.md](architecture.md), the API secrets steps to the
README, and history (the retired Dots view, removed flags and map marks) was dropped. A test in `test_docs_links.py` now fails
if `AGENTS.md` passes 8,192 bytes.

## [2026-12-20] update | Towns: one-sided layouts for small towns only

Rome in 100 CE drew a fan (lanes and roofs on one side of the market only) and read as half a city. A fan is now for towns under
20,000 people (`FAN_MAX_PEOPLE`, lib/townPlan.ts); a bigger town that draws one is laid out radially instead. Will's pick. See
[settlements](ops/settlements.md).

## [2026-12-20] fix | The Bahamas box no longer empties northern Cuba

The one Bahamas first-settlement box (21-27.5°N) held 409 of Cuba's HYDE cells, so northern Cuba was empty until 700 CE
although the Greater Antilles row has it settled from 3800 BCE. It is now three boxes in `lib/firstSettlement.json` that hold
every Bahamian land cell and no Cuban one, and also take in Turks and Caicos, which the old box stopped short of (east of 72°W).
With Cuba out, the rows are flagged `settled_by_farmers` (Lucayans grew manioc), so nobody there is read as a forager.
`worldCorrections.json` and the anthropology atlas are regenerated (3 atlas cells changed).

The adjusted spread was **not** regenerated and `ADJUSTED_VERSION` stays 3: its years (10,000-4,000 BCE) are all before 3800 BCE,
when the Greater Antilles box covers everything the change touches, and old and new tables close exactly the same cells
in every one of those years, on both the 5′ and 0.5° grids.

## [2026-12-20] add | Herds in the close-up, behind `?herds=1`

Herding camps and villages show a small herd from zoom 15, seen from above and grazing on the GPU. Which animals: the food table
(modelled); counts, looks and positions imagined, and the close-up note says so. No wild animals. Off until Will reviews it on prod.
See [close-up scene](ops/close-up-scene.md) "Herds".

## [2026-12-20] fix | Close-up: rivers and towns labelled, rivers lit with the ground

The "3D:" note's hover text now says rivers are today's courses, the settlement note says towns' streets, market and walking people are
imagined, and rivers take the sky's tint and haze (`SkyTint`). See [close-up scene](ops/close-up-scene.md).

## [2026-12-20] perf | A pan in the close-up keeps the people already in view

`peopleForMorph` now keeps each group's people from one build to the next, so a pan that leaves the view box generates only the
groups new to it. In headless Chromium a rebuild of 40,000 people after such a pan went from 18-27 ms to 4-10 ms (CPU slowed
4×: 50-57 ms to 12-25 ms). The 150-170 ms recorded before was measured in Jest, not a browser. A year step still builds from
scratch. See [settlements](ops/settlements.md) "Towns and cities".

## [2026-12-20] update | Nothing stands in a drawn river

With rivers on, the close-up's trees, field pieces, roofs, hearths and people's spots keep out of each river's drawn width; a town whose market would be wet moves off it, and lanes cross. One check, `footsteps-web/lib/riverBanks.ts`. Paris 1800 was the visible case (market in the Seine). See [close-up scene](ops/close-up-scene.md) "Rivers".

## [2026-12-20] plan | Four more tasks for the close-up goal

Refilled the close-up goal's idea lane, each gap checked against main (75788df). No code changed.

- 802b9844: nothing should stand in a drawn river. Only camp and village spots move to the bank; town roofs, trees and fields ignore rivers.
- 002f82ec: label today's rivers and imagined town streets; rivers take the sky's tint and haze.
- 71d1e2a9: herd animals seen from above behind `?herds=1`. A narrower retry of the animals in `?figures=1`, removed on 2026-11-28.
- 9ba547f2: stop rebuilding every person in view on the main thread when the view box changes.

See [close-up scene](ops/close-up-scene.md) and [settlements](ops/settlements.md).

## [2026-12-20] update | Simplify gridData, useGridLayer, and SupportingText

Cleaned up `gridData.ts`, `useGridLayer.ts`, and `SupportingText.tsx` with no behaviour changes (`openImageCanvas` extracts shared image decoding in `gridData.ts`, `useGridLayer` and `SupportingText` trim duplicate branches), adding unit tests for all three.

## [2026-12-20] update | Sky camera maths and the close-up note leave lib/close3d.ts

The last leftover of the close-up plug-in refactor (#207). `farMultiplier`, `SKY_PITCH`, `SKY_MAX_PITCH` and `SKY_FAR_DISTANCES` are now in `lib/sky.ts`, beside the other camera maths; `close3dNote` is in `lib/close3dNote.ts` and takes named flags instead of five booleans. The note's text is unchanged. The far plane now uses the one field of view in `sky.ts` (36.8699°) instead of a second copy rounded to 36.87. See [close-up scene](ops/close-up-scene.md).

## [2026-12-19] update | Towns: their own plans, people off the roofs, town clothes

Each town now draws its form from its own seed: lanes all round, one road through with side streets, a cross, or a fan on one side of the market, with seeded lane lengths, market size and core share (`lib/townPlan.ts` `TownForm`). Town people's doorsteps are inside the lane, and their walks at home are folded onto it, so they no longer cross roofs (`lib/gait.ts` `LANE_SWAY_M`, the `instanceLane` shader attribute). Town people wear dyed cloth seen from above, and the 3D wardrobe has town rows; it also read the group kind's number wrong, so towns wore herders' clothes and camps foragers' (`wardrobeWay`). See [settlements](ops/settlements.md#towns-and-cities-lanes-and-walking-people-2026-12-17) and [avatar](ops/avatar.md).

## [2026-12-17] update | Smoke test reads HYDE_YEARS (#208)

`scripts/smoke.sh` (and `docs/ops/grid-images.md` and `docs/research/0005-world-population-estimates/build.py`) now read `HYDE_YEARS` from `lib/constants.ts` instead of the `TARGET_YEARS` alias removed as the primary declaration in `#204`, restoring main's live smoke test and deploys. See [grid images](ops/grid-images.md).

## [2026-12-17] update | Close-up features as tile plug-ins (#207)

`Close3DLayer.ts` now loads Terrarium tiles (`lib/demTiles.ts`, shared with `useGroundLift` and `TerrainReliefLayer`), meshes the ground under the frame budget, and runs a `TileFeature` plug-in list (`layers/close3d/features.ts`: rivers, trees, land/fields, shelters) over a shared `CloseUpContext`; `lib/groundCover.ts` holds the shared `Cover` constants and shoreline threshold. See [close-up scene](ops/close-up-scene.md).

## [2026-12-17] update | Slim FootstepsViz (#206)

Extracted `lib/pageFlags.ts` / `hooks/usePageFlags.ts`, `hooks/viewContext.ts`, `views/MapCamera.tsx` (replacing `DeckGLView.tsx`, with `lib/mapCamera.ts`), `overlays/DataLegend.tsx`, `hooks/useEmptyViewNote.ts`, `hooks/useFeaturedPerson.ts`, `hooks/useSunDial.ts`, and `selection.ts`, slimming `FootstepsViz.tsx` from 838 to 519 lines. See [close-up scene](ops/close-up-scene.md) and [flags](ops/flags.md).

## [2026-12-17] update | World corrections as named steps matched in Python (#205)

`components/footsteps/hooks/correctWorld.ts` (`CORRECTION_STEPS`) and `footstep-generator/world_corrections.py` (`correct_world`) run the map's corrections in one fixed order, checked cell by cell against `lib/worldCorrectionsCheck.json`; the hover card now reads `cellGate` in `lib/domesticatesGate.ts`, `lib/peopleLevels.ts` owns the WebP level encoding, and `deploy/budgie/api/anthropology.json.gz` was regenerated (`c4c1f59`). See [grid images](ops/grid-images.md).

## [2026-12-17] update | One provenance module for count sources (#204)

`footsteps-web/lib/provenance.ts` (`yearSource`, `tierAt`, `provenance`) replaces scattered `HYDE_MIN` / `countSource` comparisons across badges, hover cards, the estimate panel, About notes, and data lookups; `HYDE_YEARS` is the primary constant name in `lib/constants.ts`. See [first visit](ops/first-visit.md).

## [2026-12-17] update | One WorldAt module for sea, lakes and ice (#203)

`footsteps-web/lib/worldAt.ts` (`WorldAt`, `worldAt`, `tileWater`, `dress`) answers sea level, past water, and ice sheets together for point queries, tile masks, and the site ranker, keeping close-up shelters and trees off past lakes and ice. See [close-up scene](ops/close-up-scene.md) and [ice sheets](ops/ice-sheets.md).

## [2026-12-17] update | Towns and cities: lanes, a market and walking people

Towns (glow cells) and named cities used to draw roofs and no people. Each now has an imagined plan (`lib/townPlan.ts`): a market square and 4-8 lanes out to the fields, roofs kept off them, lanes drawn as worn paths. A thinned crowd of up to 3,000 people lives along the lanes and walks them to the market, the fields and water (`people.ts`, `routine.ts` town way); the card says how many of how many are drawn. Will chose the thinned crowd and simple lanes. See [settlements](ops/settlements.md#towns-and-cities-lanes-and-walking-people-2026-12-17).

## [2026-12-13] fix | Main CI green again: names.ts imports rng from ./rng

The /simplify job moved `rng` from lib/avatar.ts to lib/rng.ts, but lib/names.ts still imported it from ./avatar, so CI's type check failed on main from be3e7b8 and every deploy since was skipped. names.ts now imports from ./rng. Steady task b0c3641a.

## [2026-12-13] update | Imagined names on the map

Person tags now read script form, name, role and age; villages are named from zoom 9.5; person cards give the name, what is
claimed about writing and the sources ([names](ops/names.md#on-the-map)). `?names=0` turns it off.

- Labels moved from a deck.gl `TextLayer` to HTML over the map: the layer draws glyph by glyph and breaks Arabic, Hebrew and
  Indic names.
- Where nobody wrote, Latin letters only. Will's choice between that and a marked imagined symbol set is still open (Steady
  86a35ed3); this takes research 0031's recommendation until then.
- The script table stopped at 1900, so modern places read as unwritten. Scripts still in everyday use now run to 2025; a later
  gap says "not in our table". Hokkaido and northern Sami country were cut from the rows that claimed writing for them.
- Uruk at 3000 BCE read "no writing known here then", which is false. Added a sourced `proto-cuneiform` row (3350-2901
  BCE), shown as in use but not drawn, because it did not spell sounds.
- `lib/names.ts` imported `rng` from a module that had stopped exporting it (after be3e7b8), so `main` failed
  `next build` on the type check.
- `pnpm visual` on `main` already differs from its baselines in all ten scenes. Only `rome-1000bce-person` differs
  between `main` and this change, and only that baseline was updated.
- Tags and the featured card skipped anyone whose group was new that data year (at an exact year the map blends from the
  year before), so Rome at 1000 BCE had a village full of people and no tags. Everyone drawn can now be tagged.

## [2026-12-13] fix | Close-up fires rekindle at the routine's wake time

Family fires were full from a fixed 05:30-06:30 sun hour everywhere. They now come back over the half hour before the
mean wake (sunrise - 0.5 h, from `keptSunrise`, shared with `lib/routine.ts`), so by latitude and season. The task's window
(sunrise - 1 to sunrise) would have left fires half coals at wake, so it ends at sunrise - 0.5.

## [2026-12-13] fix | Sami reindeer on the eastern Kola Peninsula

The herd gate had no herd animal on the Kola Peninsula east of 35°E (Lovozero, the Tersky coast, Ponoi): the Fennoscandia
reindeer claim stopped at 35°E and the Nenets claim starts at 43°E. Added a reindeer claim for that strip from ~1450 CE
(`EAST_KOLA`; [food](ops/food.md)), regenerated the gate and the atlas. Atlas cells 65,35 and 65,40 read herding again in 1900.
The source (Istomin 2023) gives small transport herds "for centuries" but no first date; ~1450 is recalled.

## [2026-12-12] update | Time bar slides to a clicked or typed year

A click, key step or typed year now slides the time there over 450 ms instead of jumping (dragging felt smooth, clicking
jumped). The slide moves evenly along the bar's log scale; a drag or the wheel takes over at once; `?still=1` and reduced
motion jump as before. Landed with PR #188, as did close-up homes and hearths following the year a household at a time.

## [2026-12-12] update | Smoke test retries image fetches on a 5xx

`scripts/smoke.sh` retries an image fetch that fails with a transient 5xx, so one edge error no longer fails a deploy's
full smoke (#200).

## [2026-12-12] update | Simplify footsteps-web/lib: one home for shared helpers, dead code out

`/simplify` over `footsteps-web/lib`, same behaviour. The seeded generator and hash now live in `lib/rng.ts`; distance, grid
cell, 5° key and sorted search in `lib/geo.ts`; `smoothstep` in `lib/math.ts`; the drawn-ground-mesh height rule in
`close3d.meshTop`. Removed parameters, fields and exports nothing in the app used. The ice overlay checks only the neighbourhood
of drawn ice pixels. `names.ts`, `scripts.ts` and `waysOfLife.ts` were left to other jobs.

The equivalence check compares archived HEAD with the refactor: seeded placements, ground meshes and heights, river paths,
food ordering, routines, notes, grid lookups and all 99 shipped ice patches. All ten `pnpm visual` scenes are pixel-identical
between a build of the old code and one of the new. The stored baselines already differ on the old build, so a refactor like
this is judged on fresh before/after captures, not on them.

Found by reading the code, not fixed (it changes what is drawn): `lib/avatarSpec.ts` maps `UnitKind` to ways of life in the
wrong order, so the 3D figure on the person card (on by default) dresses people of herding camps as foragers and people of
towns as herders.

## [2026-12-12] build | Names written in their era's script (library only)

`footsteps-web/lib/scripts.ts` writes a name from `names.ts` in the script of its row (`ImaginedName.rowId`), so sounds and
script come from one draw; `scriptFonts.ts` fetches that script's Noto subset only when asked and falls back to the romanised name if the
browser draws boxes. 30 subsets, 343 KB in all, self-hosted. Sign tables come from `footstep-generator/script_glyphs.py`.
Checked in Chromium, Firefox and WebKit on macOS with `scripts/script-sheet.mjs`; not on the map yet. Found on the way:
Firefox sizes and labels its missing-glyph box per code point, so a plain width test passes tofu above U+FFFF, and Google
Fonts ignores `text=` past about 800 characters. See [name scripts](ops/name-scripts.md).

## [2026-12-12] build | Imagined-name library (people and villages)

`footsteps-web/lib/names.ts` builds a person's or village's imagined name from place, year and id, using research 0031's
sound tiers. New asset `public/names/sounds.json` (PHOIBLE, CC BY-SA 3.0; credited on /about), built by
`anthropology/name_sounds.py` from `written_languages.yaml`. No UI yet. See [ops/names.md](ops/names.md).

## [2026-12-12] fix | Islands first settled by farmers no longer read as foragers

Samoa (0-1200 CE), Tahiti and the Marquesas (1200), Rapa Nui (1200-1400) and, after their collapse, the Marquesas and Rapa
Nui (1900) read foraging on the map and the person cards: HYDE records no cropland there and the people were under 600 a cell.
**Decision:** way of life is how food was got, not density, and these settlers carried their crops (Prebble et al. 2019;
Horrocks & Bedford 2005; Horrocks & Wozniak 2008). Island rows flagged `settled_by_farmers` now count crops as arrived and are
never foragers, one rule for map (`classifyCell`) and atlas (`settled_people`). Rapa Nui also needed the crop gate: no
Polynesian claim in the food table reaches it, so dropping the density threshold alone would have changed nothing before 1500.

Atlas rebuilt: 119 cell-eras went foraging → farming, nothing else changed way. The hover card's ground picture now follows
the map's class too (it could show foragers above "Farming"). Left as foraging on purpose: New Zealand, the Antilles,
Madagascar, and the Bahamas (their box holds northern Cuba, and empties it before 700 CE: a separate bug).
Rule and the full island list: [ops/grid-images.md](ops/grid-images.md).

## [2026-12-12] update | Follow-ups to PR #188: ice layer ids, idle glide, ice docs

The ice overlay draws an epoch once when the last drawn one stands in for a loading one (`iceDraws`), so layer ids do not repeat.
`useCatchUp` no longer glides when there is no morph pair to draw. `docs/ops/ice-sheets.md` now says the dissolve is ±500 years,
with the older ice at full opacity at the edge.

## [2026-12-12] research | Sceptical review of 11-12 Dec (research 0030)

Reviewed 15 commits with probes on real data. The atlas ways of life (e5ef28e) and the gap-fill key (82f5590) hold: replaying all 27,300 cell-eras, 295 flipped to farming and exactly those 295 gap-fill keys changed. #196's drag fix holds at every tilt; #198's exports regenerate byte-identical. Two bugs had reached main through #194 ("No high god" for "absent or not reported"; rings too narrow east-west at high latitude); ab34830 fixed both while the review ran. #188's two small defects (duplicate ice layer ids, re-renders with no morph scene) reproduce on main and stay with task 853d0310. AGENTS.md and routine.md no longer describe the retired Dots view. Filed: fires rekindle at a fixed hour rather than at wake time (4713d2d3), farmer-settled islands read foragers at low density (3aab0082), no herd animals on the eastern Kola Peninsula (97da9acb). Note: `docs/research/0030-sceptical-review-11-12-dec/research.md`.

## [2026-12-12] research | Imagined names and scripts for any place and year (research 0031)

Research and prototype only, no app change. A method gives any person or village an imagined name for any place and year: a script from a 68-row sourced table (area x years, or none), sounds from the language that script wrote via its nearest living relative in PHOIBLE (else a cited expansion, the documented language nearby, or before 3050 BCE a macroarea pool), syllable shape from WALS 12A, and 31 spelling rules with every glyph looked up by Unicode name. Prototype (`docs/research/0031-imagined-names-and-scripts/names.mjs`) gives 20 samples from Lascaux 15000 BCE to Hoggar 1700. All rules drew without boxes in headless Chromium on macOS; Maya, Zapotec, Isthmian and Indus are not in Unicode 18.0. A build-time font subset of every glyph a rule can produce is 1-45 KB per script (271 KB for all 30). Recommends romanised only where nobody wrote; imagined symbols only as a marked opt-in for Will to decide.

## [2026-12-12] fix | Who they knew and How they lived: research 0027 fixes for #187

EA034 code 1 ("high god absent or not reported") now counts as nothing recorded. The rings count foragers only, search as far
east-west as north-south at high latitude, draw once when both sizes land at the same distance, and the card says ~165
gathering "usually a year or more apart". Details in [ethnography](ops/ethnography.md).

## [2026-12-12] fix | Herding north of the Caucasus starts ~4000 BCE; Russia herd boxes tightened

The South Caucasus date (~8 ka) used the wide `CAUCASUS` box, so the gate allowed herding on the Kuban, Kalmyk and north
Caspian steppe from 6000 BCE (research 0029). It now stops at 42°N, and north of it has its own ~6.5 ka claim (4000 BCE on
the gate's years); without that, a strip at 42-43°N would have had no herd animal at all. The Fatyanovo forest-zone claim
stops at 60°N (was 63°N), and the Russian north (~1150 CE, the text said ~800) runs 60-66°N, no longer taking in the Tersky
coast and tundra. The Volga-Urals east edge stays at 65°E: an Abashevo date (~4 ka) falls in the same gate era as
Fatyanovo's. Crop claims are unchanged. Gate and atlas rebuilt; `worldCorrections.json` came out identical.

## [2026-12-12] update | Sourcing debt: last language rows, Kraft time use, wardrobe sources read

All 33 language expansion rows are now checked. Pama-Nyungan's 4,455-6,966 BP was read in the full text; Uralic moved from ~5,300 BP (no date in Honkola 2013's abstract) to 4,000-4,200 BP with a southwestern Siberia box (Nichols 2021, Grünthal 2022, Zeng 2025).
time_use.yaml: the forager-horticulturalist row is `read` (Kraft 2021 Science, author copy): 4.1 vs 4.5 h a day of all subsistence work, 2,162 vs 729 kcal/h; food_getting stays null because the paper's "subsistence" is broader.
wardrobe.ts: seven unread books or articles replaced by read papers (Sunghir beads, Natufian shells and dates, Hallstatt twills, Roman women's dress, Mawangdui robes, Inuit caribou skins, barkcloth). Two corrections: the Roman woman wears a long tunic and palla, not a stola (Radicke 2022: the stola was festive and rare day to day), and the Han robe label drops "wide sleeves". The Natufian row's years are now checked.
Still unverified: Gilligan 2010, Henshilwood 2004's date, Vogelsang-Eastwood, Rudenko, Anawalt, and most rows' end years.

## [2026-12-12] fix | Person cards read crowded places as farming, as the map does

The atlas behind the person cards took way of life from HYDE land use alone, so the islands HYDE leaves out (Tahiti, the
Marquesas, Rapa Nui, the Azores) read foraging while the map drew farmers. It now applies the map's rule: where at least half
of a 5° cell's people live in 5′ cells of 600 or more and crops had arrived, it reads farming (`settled` column in the atlas).
- The same rule changes places where HYDE records a little cropland for many people, such as Japan 1900 and the Nile: 295
  cell-eras in 57 cells went from foraging to farming, 101 of them with no cropland at all.
- The Azores now have crops and herd animals from the Portuguese settlement, on the map too.
- The rebuilt deep-past head counts match the served images; the ones committed since 8473791 did not (about 0.1% of the total).

Correction to the 10 Dec entry for 8473791 ("Azores ×2"): the added cells were Marquesas ×2 and Azores ×1. The Azores cell
has no biome because no D-PLACE society lies within 1,000 km, which is the intended rule.

## [2026-12-12] fix | Gap-fill cache key covers the facts and the prompt

`gapfill_key` (day API) was `v{atlas_version}:{cell}:{era}:{way}`, and `VERSION` has stayed 1 through every atlas
rebuild, so a corrected fact could keep serving a diet or toolkit written for the old one (research 0029). The key is
now `{cell}:{era}:{hash}` of what the model is asked: system prompt, schema and user prompt, without the raw head counts
and land shares. No version needs bumping by hand. A model change does not retire gap-fills, as it does not retire day
cards. Replayed over 8 past atlas rebuilds, hashing the full prompt would have retired 0 to 29,638 cell-eras' keys each;
the new key retires 0 to 11,700, usually a fifth or less of the full-prompt figure.

Cost: every cached gap-fill is orphaned once and refills on demand within the existing cap of 50 a day.

## [2026-12-11] update | Dots view, its tile pipeline and iac/ retired (#197)

The PMTiles Dots view is gone with everything only it used: its web layers, colour scheme toggle and service worker
caching, the Python tile pipeline, the tile upload workflow, Caddy's `/pmtiles` route and the `iac/` terraform (GCS
bucket, tiles worker). Units and Grid are unchanged; an old `?mode=dots` link falls back to the zoom-chosen view.

## [2026-12-11] build | How they lived: belief, conflict and trade rows (#194)

Behind `?lived=1`: one row each for belief (with trance and spirit possession), conflict and trade on the clicked person's
"Their group" block, each recorded for the analog society; no record, no row. Behind `?knew=1`: two rings round a selected
forager band for who they knew. See [ethnography](ops/ethnography.md).

## [2026-12-10] update | Close-up: family fires burn to coals late at night (#191)

One hearth per family stays, but its light follows the local sun hour: full in the evening, coals from about bedtime until
waking.

## [2026-12-10] fix | Close-up: drags keep the ground under the cursor (#196)

deck.gl grabs the map on the sea-level plane while the close-up lifts the camera by the ground's height, so at zoom 20 over
hills a drag moved the map about 9 times further than the cursor. Grab, drag and zoom-at-cursor now use the plane the camera
looks at.

## [2026-12-10] fix | Close-up: full-size name tags at zoom 20 (#190)

The camera lift's 80 m clearance floor stood the zoom-20 camera about twice as far back as the zoom says. Clearance is now
capped at half the camera's height and tags are sized by the drawn scale at the view centre.

## [2026-12-10] chore | Dead web code removed (#193)

The seasons and tilt-with-zoom code cut in the 28 Nov flag review, and files nothing imported. No behaviour change.

## [2026-12-10] research | Sceptical review of PRs #184-189 (research 0027)

Checked the three merged PRs (#184 data drift, #185 Samoa, #186 one corrected world) and the three open ones (#187 who they knew / how they lived, #188 smoother year change, #189 human-constants docs) against code, prod and the previews. #185 and #189 hold. Defects: #186 kept stale model gap-fills and its missing-island and deep-zero corrections never reach the cards; #187 shows 🙏 for "high god absent or not reported" and its rings are too narrow east-west at high latitude; #184 reads a crash as "behind"; #188 can push duplicate ice layer ids and re-renders every frame with no morph scene. Seven Steady tasks filed. Note: `docs/research/0027-prs-184-189-sceptical-review/research.md`.

## [2026-12-10] research | Sceptical review of 9-10 Dec (research 0029): Samoa note and day cache key fixed

Reviewed the seven Footsteps commits from 10 Dec, plus screenquote c6de821 and Steady 06e7ea68 (not landed), against their intent.
Two defects were fixed here:
- `correctionsAt` now shows a region note when the image the map draws carries it. Samoa's "Raised" note was missing from -500 to -1 while the raised 0 CE image was on screen.
- The day-card cache key now includes the atlas facts the prompt is written from. Before, a corrected cell kept serving day cards written from its old record.

Filed tasks:
- Atlas way of life on the missing islands (Polynesia reads foraging; the map draws farmers).
- The herding gate's Caucasus box allows herding north of the mountains about 1.5 ka too early.
- The gap-fill key leaves out the facts it was written from.
- screenquote: mark the prod shared invites as shared.

Data-drift (3295b00, a747f99): cleared.

## [2026-12-10] verify | Corrected atlas no longer serves stale farming gap-fill

Confirmed on production with `GET /api/anthropology?lat=5&lon=15&year=-3000&fill=0`: cell `5,15` is foraging, returns `gapfill: skipped`, and its diet is empty (`value: null`, `source: none`). Before rollout the same request returned cached cereal grains and sheep/goat meat. No model generation or production database edits were used.

The fix already landed in `133502d06f385c4125e4c0953bacdba2e4b66ff0`: gap-fill keys include the corrected way of life, shared by anthropology lookups and day prompt grounding. Its initial CI was cancelled and deployment skipped; the subsequent [deployment of a747f999](https://github.com/willhs/footsteps/actions/runs/48298505926) completed successfully, including live and data checks. This follow-up confirms the original task’s production acceptance criterion; no further code change is needed.

## [2026-12-10] update | Domesticates gate: herd animals added where herding is attested (research 0027)

The gate had no herd animal at Moscow and Bergen (through 1900), the Mauritanian Adrar, Somalia east of 45 E, New Zealand and Hawaii (1900), so the map and the person cards cleared HYDE's grazing there and called herding or mixed places farmers or foragers. `food/animals.py` now has cited fronts (new boxes in `food/regions.py`): sheep, goats and cattle in the Atlantic Sahara (3.5 ka), Somalia (3 ka), the Caucasus (8 ka), the Volga-Oka forest zone and the Baltic (4.5-4.8 ka, Fatyanovo and Corded Ware), the Russian north (from 800 CE), western Norway (4.5 ka, read: Hjelle et al. 2006 abstract, bones of cattle, sheep and goats 2600-2200 cal BC) and the Low Countries; dromedaries in the Atlantic Sahara and Somalia; and dated arrivals in Hawaii (goats 1778, cattle 1793, horses 1803, read on the NPS paniolo page) and New Zealand (cattle and horses 1814, Te Ara, not read: its pages refused our fetch). `domesticatesGate.json` regenerated, `worldCorrections.json` re-exported with nine new probes, and the atlas refreshed (`build.py people --base`): 46 cells and 619 era-rows changed, all at those places. Measured against the live images: 1-degree cells with people and grazing but no herd animal in 1900 fell from 474 (63 M people) to 160 (23 M). Still open: Yunnan, Sichuan and Tibet (yak is not in the table), Fiji and other Pacific colonies, Papua, Shetland and the Atlantic isles, Kola. `food.json` (the `?food=1` hover) was not rebuilt or published.

## [2026-12-10] fix | Missing islands and deep-past abandonments now reach the person cards

Research 0027 found two corrections the map applies that the anthropology atlas dropped. Checked against the committed atlas first: Tahiti, the Marquesas, Rapa Nui and the Azores returned no record in 1700, and Britain at 20,000 BCE read "foraging, mobile camp, 0 people".
- **Missing islands.** `build.py` `hyde_cells` picked its land cells from the uncorrected images, so an island HYDE leaves empty had no cell. The land mask now counts the people the map draws (`corrected_people`), and `refresh_people` adds cells the images newly reach (analogues, ecoregion, Seshat, languages; no deep-past entry) instead of refusing the changed set; a cell that has gone is still refused. `cell_entries` is split out of `build` for it. Ran `build.py people --base https://footsteps.willhs.me`: 904 → 910 cells (Society Islands ×2, Marquesas, Rapa Nui, Azores ×2). Tahiti 1700 now gives 17,500 in its cell (35,000 across the Society Islands, as the map draws). The islands' way of life reads "foraging" because HYDE's land use is empty there, as on the map.
- **Deep abandonments.** `atlas.record_deep`: a cell with 0 corrected people reads uninhabited (it said foraging whenever the arrival table said humans had reached the region); the hominins note says so.
- **World total.** `corrected_people` now scales the continental shares back to the world total before them, as `gridDataFrom` does (deep cells were 4.2% low at 13,000 BCE; the 10,000-4,000 BCE HYDE counts also change).
- `refresh_people` sets `built` to today. Tests: end-to-end that the island cells and their people appear in the committed atlas, `hyde_cells` and `refresh_people` on a stub world, deep cells read uninhabited, shares keep the world total.

## [2026-12-10] update | Samoa correction starts at 0 CE, note wording fixed

The Samoa weight ramped from 1000 BCE, so the "Raised" note showed from -999 while the drawn correction was near zero until about 500 BCE. The first weight point is now -1 (weight 0), so the correction and its note start at 0 CE, the first image with people. The note now says "HYDE has almost no one on Samoa 0-1200 CE; Samoan genomes suggest an early population of at least ~3,440" (the genomes give an effective population, an inference, not a census). `worldCorrections.json` re-exported; the atlas people counts refreshed with `build.py people --base https://footsteps.willhs.me`. `regionTotals.test.ts` pins the weight at -1000, -500 and -1 as 0.

## [2026-12-10] fix | Data-drift check: crashes exit 2, inputs include imports, evidence dataset added

`scripts/check_data_drift.py`: a git error is reported per dataset as unreadable and any unexpected exception makes `main()` return 2 (never 1, which the workflow reads as "behind"). Unreadable rows now win over behind. Inputs gained the generators' imports (terrain_image, climate_series, grid_image, prehistory_population, habitat_lookup) and a new "Dated sites" dataset (`evidence/p3k14c_sites.json.gz`) that will read BEHIND until the sites are republished (prod copy 13 Nov, 380b469 newer).

## [2026-12-10] fix | Gap-fill cache key includes the cell way of life

day_api.gapfill_key appends the way (foraging/farming/...), so a corrections change that flips a cell invalidates its cached model fill. Existing fills are orphaned once (key shape changed); they regenerate on demand.

## [2026-12-10] update | Sourced the figures in wardrobe.ts and time_use.yaml

Re-checked every figure against papers found with OpenAlex, reading the open ones (research 0005, "Sourcing pass"). time_use.yaml: the Agta hours were shares of daylight, so the yaml now names `daylight_hours` and each Agta figure carries its share and where in the paper it sits; leisure, chores and farming ranges corrected, awake hours read from Yetish 2015, the Kraft 2021 DOI (a different paper) marked unverified. `time_use.json` re-exported; `routine.ts` takes `AWAKE_HOURS` and the new farming range. wardrobe.ts: years, latitude cutoffs, child age, paint chances and rank weights are named `FIGURES`, `PAINT`, `SCORE`; each row says what its years rest on (`era`); Egtved, Beck, Hoffmann, Ötzi cites corrected; Gilligan and Henshilwood downgraded to unverified. New tests fail on a figure with no status or place.

## [2026-12-10] research | Siberia lowered to the Russian counts, Norse Greenland raised to its churchyard peak

Research 0028 reads the sources research 0026 left unread. Siberia is not near-empty in HYDE but about three times the counts at
every one (Dmochowski 2019 p. 225, after Kabuzan and Dolgikh: 236,000 in the 17th century, 241,000 male souls in 1719-22,
1,188,200 in 1795, 5,758,800 in 1897); a `siberia` row in `lib/regionTotals.ts` moves the 1795 empire's Asian part to those
counts from 1600 to 1900 (3.79 million → 1.19 million at 1800). To carry several counts a row now has dated `targets`
(`[year, people][]`) in place of `targetPeople`; the old rows are one anchor each and draw as before. A `norse_greenland` row
raises the Eastern and Western Settlements to Lynnerup 1998's ~2,000 peak at 1200-1300 (HYDE ~1,200). Greenland in 800 is
left out: HYDE has nobody there (0026's 45 people were on Baffin Island), Late Dorset were in the north-west from ~500 CE
(Holly & Friesen 2025) but no source gives a number. Australia 1000-1500 unchanged (research 0017). The person cards' atlas
was rebuilt with the new tables. See [research 0028](research/0028-siberia-greenland-australia-sourced/research.md).

## [2026-12-10] update | Language expansions: 19 of the 21 unchecked rows checked against literature

`languages_expansions.yaml` went from 12 rows `checked` / 21 `unverified` to 31 / 2. Each source was found with OpenAlex and its abstract (or, for Cochrane et al. 2021, the open-access full text) read this session; no citation is from memory. All 13 historical rows (Spanish, Portuguese, English, Arabic, Turkic) now cite a scholarly source, not Wikipedia. Deep rows checked: island Southeast Asia, West Polynesia, Madagascar, Quechua (Wari, Inca) and Aymara. Three corrections: La Isabela 1493 → 1494 (founded early January 1494), West Polynesia 2,900-3,200 → 2,700-3,000 BP (nothing supports 3,200), island Southeast Asia 3,500-4,000 → 3,300-4,000 BP. Still `unverified`, with the reason updated: Pama-Nyungan and Uralic (no figure in the open abstract, full text paywalled or refused). `expansions.json` rebuilt (6,499 bytes); only West Polynesia's `from_year` moved. `docs/ops/languages.md` carries the new counts and caveats.

## [2026-12-10] chore | AGENTS.md checked against the repo; smoke.sh covers every dataset

`AGENTS.md` had become a diverged copy of `.gent/rules.md` instead of a symlink; it is a symlink again and the source carries the merged, corrected text (removed `?evidence`/`?plants` flags and missing files, wrong paths, ethnography variable count 45, jest command). `scripts/smoke.sh` gained one signature check each for water, sites, ice, ground, prehistory totals, other humans, languages. Full run against prod: 354 ok, 0 fail.

## [2026-12-09] perf | Scrubbing no longer waits on whole-year builds

After #188 a scrub still showed the loading state about half the time. Tracing worker messages on Will's Mac showed the wait was mostly
the firelight: its grids (the warm-up's and the pair on screen) were read in the one grid worker, queued behind whole-map unit builds
(about 0.7-1.4 s each, uninterruptible). `gridLoader.ts` now runs a second worker that never builds a whole year: it serves view
morphs (the cells in view, with the next pair's prefetched in the scrub direction) and grid-only reads; `loadGridData` asks both
workers and takes the first answer. The build worker's wait-for-views gate is gone. Readings are capped at 4 years per worker.
Drag probe (7 s drags, share of time `main[data-loading]` was on), PR 188 preview vs this: Nile z6 47 % to 0 %, Europe z5 25 % to 0 %,
fast Nile z6 48 % to 2 %, deep-time Europe z5 46 % to 0 %; fps unchanged (55-59). Cost: a year is decoded in both workers.

## [2026-12-06] feature | Smoother change between data years

A 5-second scrub at zoom 6 on prod waited on the next year pair for about 60 % of it, so the groups froze and then jumped. Now the drawn time
glides to the scrub once a pair lands (`hooks/useCatchUp.ts`, groups, cities and fires), the next pair's unit morph is built ahead in the
direction of the scrub (`prefetchUnitMorph`, a 4-pair cache in `gridLoader.ts`), and the fires' wait dim eases instead of blinking. deck.gl
draws `opacity` as `opacity ** (1/2.2)`, so the additive fires were 46 % brighter mid-way between years and fading layers vanished from a quarter
strength: time cross-fades now go through `lib/linearOpacity.ts`. Ice margins dissolve across each 2.5 ka window edge (drawn only;
`docs/ops/ice-sheets.md`). Research 0018 had left this out as "cross-fade good enough".
## [2026-12-06] ops | Flag prod data that is older than main

The Philippines fix (#178) sat unpublished for 8 days with nothing to say so. `scripts/check_data_drift.py` compares each published dataset's
Last-Modified on prod with the last commit touching its generator on `main`; `.github/workflows/data-drift.yml` runs it daily and keeps one
`data-drift` issue open while anything is behind. Its first run (before the republish above) found modelled people before 10,000 BCE (#178) and food (#180) behind, matching
the hand check; four older look-alikes (generated before their commit landed) are recorded as `known_current` with the reason.

## [2026-12-06] fix | Desert sand stripes fade out sooner (zoom 9 Nile)

At zoom 9 the 1800 m megadune and 320 m dune stripes in `groundDetail.ts` covered the whole desert as regular kilometre-wide waves. They now use their own fade (`smoothstep(0.02, 0.06, mpp/1800)` and `smoothstep(0.05, 0.15, mpp/320)`): gone by ~110 and ~48 m per pixel. Zoom 11 and 13 look the same; zoom 9 is much calmer, with a faint fine texture left. Before/after shots at zoom 8, 9, 11, 13 on the Nile view are in the job's evidence directory. Will judges the look.

## [2026-12-06] fix | HYDE grid and land-use URLs carry ?v=HYDE_GRID_VERSION

Cloudflare held a cached 404 for `humans_1950.webp` and the old 2000/2025 maps. The app, first-load preload and `smoke.sh` now ask for `/grid/humans_{year}.webp` and `/grid/landuse_{year}.png` with `?v=HYDE_GRID_VERSION` (2), beside `MODELLED_GRID_VERSION`. Bump it when regenerating. The one-off Cloudflare purge stays with Will.

## [2026-12-06] update | Republished the modelled people images and food.json from main, under new ?v= URLs
Prod's `/grid/humans_{-100000..-11000}.webp` (48 of 90 differed) and `/food/food.json` (31 of 1,370 cells) predated the Philippines row (`91eb9cf`) and the cited farming fronts (`13dad3a`). Rebuilt from main (the atlas, `holoceneShares.json`, `prehistory_totals.json` and research 0009's results were already current), rsynced to budgie, and versioned the URLs the way terrain's `DETAIL_VERSION` is: `MODELLED_GRID_VERSION = 2` (`lib/constants.ts`, used by `gridUrl`, the first-load preload, `smoke.sh` and `verify-prehistory-arrivals.mjs`; HYDE years stay bare) and `useFood.ts` `?v=2`. Public bytes under `?v=2` equal the build for all 90 images and every food cell; the Philippines box at 40,000 BCE went from 1,339 people (14 cells) to 26,514 (139). `scripts/smoke.sh` against prod: 346 ok. The bare grid URLs expire from the edge by themselves in a day (purge: Steady 70d2801a). See `docs/ops/prehistory-population.md`, `docs/ops/food.md`.

## [2026-12-06] fix | Their group: EA012 code 4 names the mother's brother

EA012 code 4 ("Avuncu-virilocal", optionally patrilocal or avunculocal) said "the husband's father's or uncle's family", which reads as the father's brother and so as patrilocal. It now says "the husband's father's family or his mother's brother", matching codes 1 and 3. `lib/theirGroup.test.ts` pins the wording.

## [2026-12-06] review | Sceptical review of the 5 Dec overnight wave (research 0025)

All 11 commits (e61561f, 7841ff6, 868b36e, 05c70e4, 4a5ebb1, 6a92a3d, ae15fab, e1e5e89, abc88ae, 16a2a96, 8a1a437) do what they claim. Prod serves main (`8a1a437`), smoke passes, and 9 views load with no console errors and no 4xx/5xx. The before/after checks used builds of 57f8765 and main on prod data. One gap was filed: EA012 code 4 still says "uncle" for the mother's brother (task d3787672).

## [2026-12-06] investigation | Zoom-7 blocky blur at 50,000 BCE is the Krapp 0.5° biome grid

Checked the `uk-50000bce-empty` baseline against `terrain_image.py`: the soft rectangles are Krapp biome cells (0.5°, blurred sigma 1.2 cells) carried through `era ÷ ref`, not the detail pyramid, the 2.5′ ice overlay or the shader. No code changed; options and the reason are in `docs/ops/terrain-images.md` Known limits.

## [2026-12-05] update | ?sky=1 raises the hand-tilt cap so the horizon can be reached

Research 0020 found the sky backdrop and haze never showed: auto-tilt is off and deck.gl caps a right-drag tilt at 60°, short of the ~72° the horizon needs. With `?sky=1` the view now sets `maxPitch` to `SKY_MAX_PITCH` (80°). Flag off: unchanged. Option B (delete the sky backdrop, haze and ground-lift code) is not taken; Will picks. Not yet looked at in a browser (no screenshots).

## [2026-12-05] check | Time-of-day dial browser check (`verify-time-of-day.mjs`)
Replaces the night-darkens check lost with `verify-sun-seasons.mjs`. Loads the globe, Units, Grid, Dots and the close-up at `?hour=10.5` and `?hour=22`, compares mean brightness (night under 0.85 of day, day not black or grey), fails on WebGL/shader console errors, and turns the dial by hand in Units. Dots is measured over open sea: its people are static marks the dial does not darken, only the map under them. Ratios on 2026-12-05: globe 0.58, Units 0.43, Grid 0.22, Dots 0.22 (sea), close-up 0.18, hand-turned 0.43. Found on the way: the dial's key handler reads a stale `hour`, so fast key presses (faster than a re-render) are lost.

## [2026-12-05] fix | "Band of 1" on the person card
A thin cell's group has a head count under 15 (1 in the Alps at 1000 BCE). `nominalPeople` already drew it as a typical group (band 30), but `Person.groupPeople` kept the raw count, so the featured and clicked cards read "Band of 1". `groupPeople` now holds the size as drawn (`people.ts`). Test in `peopleGen.test.ts`. The snow seams at Alps zoom 13 were not reproduced: the snow line is already one smooth line across tiles (`lib/snowLine.ts`) and edge normals are one-sided (`close3d.ts`); no render available in this job, so the cause is still open.

## [2026-12-05] fix | First load: terrain detail waits for zoom 2.5
`useTerrainLayers` loads the colour pyramid's manifest, reference photo and layer chunk (~285 KiB) only once the zoom reaches 2.5 or the close-up opens. `first-load.mjs --flags` sweep gains trees, smoke and three.js. fields/shelters/sky/avatar still in the first chunk (docs/ops/first-load.md).

## [2026-12-05] update | Firelight warm-up: grid only, and only the 6 years nearest the time

Steady f105d2df. `usePresenceLayers` warmed every year through `loadGridData`, which started a full `loadGrid`, so the one grid worker also built
each year's settlement units (28 further years, 67 MiB, 109-145 s of worker on a default visit). The warm-up now calls `loadGridOnly` (new, `gridLoader.ts`;
worker request `{ id, year, gridOnly }` answered by `readYearGrid` with settlements off, nothing cached) and keeps `WARM_YEARS = 6` years round the current
time, following the slider. The pair on screen still takes the full path. Tests: `gridLoader.test.ts`, `gridWorker.test.ts`, `usePresenceLayers.test.ts`.
Not re-measured on prod yet (`docs/ops/first-load.md` "After first people").

## [2026-12-05] update | Modern city sizes 1901-1974: constant growth from 1900, GHS-only cities fade in from 1950

Research 0022 finding 2. `cityPopulation` (`footsteps-web/lib/settlements.ts`) now grows a city at a constant rate between two figures from 1900 on
(`CONSTANT_GROWTH_FROM`), not along a straight line in people, and a GHS-only (`ucdb:`) city carries `fadeFrom: 1950` (`modern_cities.py`
`FADE_FROM`) and rises on a straight line from 0 to its first 1975 figure instead of switching on. Dhaka 1950: 5.97 M → 1.93 M; Jakarta 8.84 → 2.72;
Seoul 7.31 → 2.84; Lagos 1.92 → 0.68; Karachi 3.14 → 1.35. Catalogue total 505 M → 338 M (1950) and 663 M → 875 M (1970), 1,009 M at 1974
against 1,045 M at 1975 (was 695 M → 1,045 M). The ~0.4 M / 1.0 M "real" 1950 figures in the task were not checked: every UN WUP download URL tried returned
404 from here, so there is no cited anchor and Dhaka and Seoul probably still read high at 1950 (GHS's urban centre is also a wider area than the UN's agglomeration).
Table: evidence/city-sizes-table.txt in the job workspace.

## [2026-12-05] fix | Adjusted-spread note no longer waits for the whole map's groups
useGridLayer now returns the year's early GridData (loadGridData) as `grid` until the full YearGrid lands, so the spread note, estimate panel and hover read `adjusted` as soon as the people are drawn.

## [2026-12-05] fix | their group: EA031 codes 6-8 read as town/city presence, not community size

Codes 6-8 now say "Communities over 1,000; no town over 5,000" / "Had towns of 5,000–50,000" / "Had cities over 50,000". Residence 3 says the husband's mother's brother.

## [2026-12-05] fix | modern_cities merge: Rotterdam keeps the Rotterdam/The Hague centre, not Delft
Research 0022. The GHS centre "Rotterdam [The Hague]" now matches any bracketed name, and with no named city the biggest 1900 city (5x or more over the nearest) wins over the nearest. Only change in the catalogue: Rotterdam gets the 1975-2025 figures, Delft stops at 1900 (as Shenzhen does inside Guangzhou). The Hague still stops at 1900: one centre feeds one city. The 1/20 audit (1900 under 1/20 of 1975) lists 58 cities, all real growth (Lima, Jakarta, Lagos...), no further mismatches.

## [2026-12-01] review | Research 0024 addendum: main since the review

93a7bb2 re-took the visual baselines, so finding 1 is probably fixed (task 7a356056 now only asks for a confirming run). The spread
note still waits on the whole map's groups (task ef9d6dd9). c4b9b1d moved the adjusted spread to v3.

## [2026-11-30] update | Default view measured after the 28 Nov flip; endless retry fixed; baselines refreshed

Tables in [first load](ops/first-load.md), "Default view after the 28 Nov flip".

- **Fixed:** the background warm-up asked again and again for a year that would not load (about ten requests a second,
  counting its land-use map) for as long as the page was open. With the edge's cached 404 for `humans_1950.webp`, a default visit to prod sent 443 requests in 120 s and never
  warmed the later years. A failed year is now left out of the warm-up; going to that year still asks for it.
- First load: JS before first people 437 → 516 KiB, bytes (desktop) 8,115 → 8,997 KiB. After first people the warm-up
  pulls 31 MiB in 30 s on desktop (17 MiB on the phone profile) with the grid worker busy 28 s; 67 MiB in all. The
  untouched frame rate is not clearly lower while it runs.
- Frame rate: **measured under load (about 10 concurrent jobs)**; it settles nothing. Re-measure is filed.
- Strict flag sweep on prod: no app error or blank map; the only repeatable failure is the cached 1950 404.
- `pnpm visual`: 10 scenes re-baselined for the changed past-water and ice notes; 11 of 11 pass.
- Prod data behind main: the modelled people before 10,000 BCE (no Philippines) and `food.json`. Not published here.
- New tools: `scripts/measure-warmup.mjs`, `scripts/measure-fps.mjs`.

## [2026-11-29] fix | The globe view shows the Earth again

The 3D globe drew only the lights on black: an Earth image first drawn on the flat map stayed a single quad, which has no
area on the globe. Every image on the map now uses `layers/ViewBitmapLayer.ts`, which rebuilds its mesh when the view's
mesh resolution changes.

## [2026-11-29] update | A first minute for a new visitor: share card, About page, opening view and hints

For Steady 64206dc6 (research 0018, direction 2). See [ops/first-visit.md](ops/first-visit.md).

- **Share card:** title, description, Open Graph and Twitter tags (`lib/share.ts`) and a 1200 × 630 screenshot,
  `public/share-card.jpg`, made by `scripts/share-card.mjs`.
- **/about:** five lines, the vision's measured / modelled / imagined table and 23 dataset rows from one table
  (`lib/datasets.ts`). Every ops doc now has a `datasets:` frontmatter line, tested.
- **Opening view (proposed):** 1000 BCE over Eurasia and North Africa instead of the whole world; three
  alternatives in the doc (100 CE was tried: +18 % people-image bytes on first load). Three one-line hints that go once used (`?hints=0` off). No tour.
- **Counts past 1900** no longer say HYDE: cards, legend, empty-view note, explain panel and the day API
  (`lib/countSource.ts`).
- **Quieter status notes:** past water and ice are named only when their mask covers 0.05 % of the screen (nothing off
  screen counted), and today's ice (0 ka, about 700 CE on) gets no note.
- Already on main before this, so not redone: the day API hardening (ebff662, 12d9c7e) and the first off-screen
  filtering of the notes (fd11f8c, 9428799).

## [2026-11-29] review | Research 0024: the later 29 Nov landings hold up; visual baselines stale

The first-load, Nile fields, globe, Bay of Naples, dwellings preview, adjusted spread v2 and on-screen notes fixes were driven in a
local build with real data. They hold up, and they do not break each other. First people: 1.31 s on desktop against e4a3762's
1.21 s, run alternately. No lighter phone view was ever built (333c1fd decided against one), and dwellings are preview-only.
`pnpm visual` fails 10 of 11 scenes because its baselines still carry the old notes (task 7a356056). The spread note waits on the
whole map's groups (task ef9d6dd9). Deleting the sun-seasons verify left Grid, Dots and flat Units with no night check
(task d74b3712). Fixed here: `smoke-shots.mjs` no longer clicks the removed Day/night button; a dropped `close3d.test.ts`
assertion is restored; `mobile.md` no longer lists the globe as broken.

## [2026-11-29] update | Phone: a sheet layout to judge, hover-only text readable by tap, North and Tilt buttons

Steady `0647727c`. `?sheet=1` (off until Will judges it) puts the card column in a bottom sheet (peek, half, full) upright, and in a
full-height side panel on its side, where a card went from about 50 px to about 356 px. On by default for touch screens: a tap shows
any `title=` explanation, the Features menu can write out its descriptions, and the controls offer North while the map is turned and
Tilt / Flat over the close-up. Checked in headless Chromium dressed as a phone (`scripts/verify-phone-layout.mjs`), not on a real
phone. See [ops/mobile.md](ops/mobile.md).

## [2026-11-29] fix | Adjusted spread no longer moves people onto islands not yet settled

The climate-adjusted spread (`?spread=1`) put 39,206 people at 10,000 BCE on islands the app empties before their first
settlers (HYDE: 2,217), so the drawn cell totals missed HYDE's by up to 0.8% and the real-data decoder test failed. The
island list moved to `footsteps-web/lib/firstSettlement.json`, read by the decoder and by `hyde_climate_spread.py`, which
now leaves those cells exactly as HYDE has them. Images regenerated and published as v3; worst difference now 0.0096%.
See `docs/ops/hyde-climate-spread.md`.

## [2026-11-29] fix | Ice and past-water notes count people not drawn, not groups

Every populated cell counts at least one group, so GHS-POP's fractions of a person on Greenland's ice read as ~9,000 "groups" for a few
thousand people (research 0022). The hover text now says "about N people are not drawn". The counting and the data are unchanged; zeroing GHS
cells under ~0.5 people in `modern_population.py` (the task's optional extra) was not done.

## [2026-11-29] update | Modern people totals: 1950/2000/2025 are an older UN revision, not WPP 2024

Checked UN_TOTALS against WPP 2024 Medium (regions 903/935/908/904/905/909). 1950 2,508 M vs 2,493 M, 2000 6,152 M vs
6,172 M, 2025 8,225 M vs 8,232 M. The other six years match to 1 M. docs/ops/grid-images.md now says so, rather than
re-running the GHS-based maps. Research 0022 §6.

## [2026-11-29] feature | Preview options for dwellings at village zoom (?dwellings=)

Added `?dwellings=big,roofs,yard` (off by default) so Will can judge how dwellings should read at zoom 16. Research 0023 has the shots
and one finding that changes the question: the people marks cover the houses.

## [2026-11-29] fix | Phone frame rate: the "12 fps" was the test browser

The phone check ran in Playwright's headless shell, which gave even a blank page about 24 fps on this Mac. `phone-check.mjs` now
uses full Chromium's headless mode, reads a blank page first and reports the main thread's milliseconds a frame. With it the
world and Rome views run at 48-76 fps and the Nile close-up and person card at 20-24 (CPU 4x slower, load 21); the close-up cost
is JavaScript, no single layer family or the pixel ratio stands out on this GPU, and dragging the time bar is slow (3-8 fps).
No lighter default view was built. `?fps=1` and `?dpr=` let Will read the rate on a real phone ([ops/mobile.md](ops/mobile.md)).

## [2026-11-29] fix | Open sea with ?sky=0 over Terrarium's 0 m fill

With `?sky=0` the Bay of Naples drew as mottled land: the "exact 0 m is sea" rule in `lib/close3d.ts` `tileWater` applied only to lit
meshes (it was gated while sky was unreviewed). It now always applies while the sea is within 2 m of today's, so the unlit mesh and
plant/tree placement agree with the lit one.

## [2026-11-29] perf | First people was 4-6 s again: the island check ran on every cell. Now 1.8 s

Research 0020's 5 s held up. Alternated builds on one machine (load 13-15 on 18 cores), desktop first people: task 0014's
build 1.28 s, main 4.38 s, main with the fix 1.76 s; fast 4G 5.89 / 8.70 / 6.18 s. The 0.74 s claim itself did not
reproduce (same build, 1.3 s). Cause: `ed505b0` had the grid decoder ask `unsettledAt` of all ~1.3 million populated
cells of each year; `unsettledCells` (`lib/firstSettlement.ts`) now walks only the boxes' cells. Decoded cells are
byte-identical on 14 years. Left: fast 4G first globe is 2.5 s later than task 0014 because past-water Earth years are
not preloaded. See `docs/ops/first-load.md`.

## [2026-11-29] fix | Past-water and ice notes only where they are on screen; "unplaced" no longer blames the sea on them

The status notes now show only with the scenario's water or ice on or near the screen, name no count, and their hover text says in plain words
what the whole-map count of groups not drawn means. Root cause of the large late-Holocene "under the ice" counts: a cell with no dry spot was
counted whenever it lay inside a patch's bounding box, so all-sea coastal cells were not drawn and blamed on ice or past water. Now the water
or ice must be what took the ground (`siteRanking.ts`). At 1900: 1,274 groups (153,253 people) → 207 (572), mountain icefields. Details in
`ops/ice-sheets.md` and `ops/past-water.md`.

## [2026-11-29] update | `pnpm visual` repaired and re-baselined after the default flip

All 11 baselines remade and read by eye (Steady 99bb9c38); `docs/ops/visual-regression.md` is current.

- **Harness:** every scene now waits for the people to be counted (Nile and Doggerland did not: Doggerland was shot with 0 groups).
  The count still comes before the marks, so close default-look scenes also wait for the legend to name them, and Units-mode scenes
  (hover included) wait for the centre mark to be pickable. Hover, click and tap are repeated until the card opens (on a loaded
  machine an early tap was dropped, or opened the card without its village).
- **Terrain pyramid:** not served. Every scene sets `terrain_tiles=0&spread=0`, because neither look's data is built locally, so
  `pnpm visual` does not cover them.
- **Already fixed before this job:** the hover scene's drawn-people wait (928b3ac); the person scene captured on an unchanged tree.
- **globe-1900:** the Americas and Australia are darker because of night shading (10:30 local at 0° longitude), not the data reruns
  a4562ff and c86e10d. Mean brightness, old baseline / new / `utc=18` / `utc=2`: North America 43 / 15 / 42 / 41, Australia
  52 / 12 / 13 / 52.

## [2026-11-29] research | Research 0022: sceptical review of the 29 Nov landings

The phone check, the close-up refactor (0 px on the map, built before and after) and both addenda (class typo, pre-1900 cities) hold up.
Found: Cloudflare serves a cached 404 for the 1950 map and the old 2000/2025 maps; 1901-1974 city sizes are a straight line to GHS
1975 (Dhaka 6 M in 1950); Delft holds the Rotterdam/The Hague centre; the their-group card reads EA031 6-8 as community sizes; the ice
note counts GHS dust on Greenland as ~9,000 groups; three UN years are not WPP 2024. One Steady task each.
See `docs/research/0022-landings-2026-11-29-sceptical-review/research.md`.

## [2026-11-29] fix | Close-up: fields, corrals and shadows no longer vanish under the ground

Memphis 3000 BCE at zoom 13 built 534 fields and showed none with the default look. Not the trees themselves: skipping their draws changed
nothing. deck.gl pulls each layer forward by its place in the layer list, and the fields' own `depthBias` replaced that, so later ground
tiles covered them; the tree layers only made the list long enough. The ground now takes no polygon offset (`GROUND_OFFSET` in
`Close3DLayer.ts`), so what lies on it stays in front. It was not only the Nile: Rome's fields had ragged holes, and the Memphis river drew
broken; both are whole now. Shadows had the same offset fault. See [close-up-scene.md](ops/close-up-scene.md).

## [2026-11-29] update | Groups of the view are built before the whole map

The worker built every group on Earth, for both years either side of the time shown, before drawing any. It now builds the
cells in view first and the whole years after; the groups are identical. Phone check on a loaded Mac, groups on the map:
Rome zoom 9 77.0 s -> 18.4 s, Nile zoom 12 71.4 s -> 29.7 s. New load mark `footsteps:first-groups` and
`groupsOnMapMs` in `phone-check.mjs`. See `docs/ops/mobile.md`.

## [2026-11-29] fix | verify-food and verify-language-expansions: current hover-card wording

The hover card no longer says "recalled" (food) or "Languages spreading here" (expansions). Food's card ends "possible foods · 5° model, not a measured diet", so `verify-food.mjs` now asserts that. The expansions line is "Spreading: Family (from …)" with the detail "cited · rough areas", and the `langs` flag is on by default (`?langs=0` turns it off), so `verify-language-expansions.mjs` expects the new wording and no longer passes `?langs=deep`.

`verify-sun-seasons.mjs` is deleted: it tested the `seasons` flag (gone) and a "Day/night shading" switch (replaced by the time-of-day dial in `lib/timeOfDay.ts`). `docs/ops/settlements.md` no longer names it.

Both scripts also timed out waiting for the card's people line. The line is not gone: it needs the year's whole grid snapshot, groups included, from the grid worker, which took more than 60 s on a heavily loaded machine (load average 40-90, 18 cores). The wait is now 300 s, and `verify-households.mjs` raises Playwright's 30 s default to 150 s for the same reason.

`verify-households.mjs` also passed while showing nothing: it screenshotted before any group had loaded ("Groups, whole map 0") and looked for old legend text without asserting it. It now waits for a non-zero group count, opens the folded settlement note, and asserts the households line (absent with `?settlements=0`) and the regional-group line on the two hover scenes. All three scripts exit 0 against production, with no console errors from households.

## [2026-11-29] data | Publish regenerated climate-adjusted HYDE spread

Rebuilt all seven adjusted images with the e586635 proportional-loss method and `--verify`, then published to budgie.
Regional totals agree, raw totals differ from HYDE by at most 0.0086%, and all public v2 and origin images match
the generated bytes. Base grids and land-use files are unchanged. Production smoke passed with one unrelated
warning for past-water terrain at -6000. Bumped the adjusted-image URL version to 2 because v1 still serves cached data.

The real-data decoder test still fails: first-settlement island exclusions remove different totals from each
spread (0.799% difference at -10000). Filed as Steady task eda07420; no tolerance change here.

## [2026-11-29] update | Day API request checks and separate generation budgets

"Imagine their day" requests are reduced to a `day_api.Day` (closed sets and ranges, rounded counts, an age band, a
server-chosen confidence note); the prompt is written from that alone and the cache key covers every field
(`PROMPT_VERSION` 4, so earlier cached days are not served). A request outside those gets a 400. Days and atlas
gap-fills have separate daily caps (150 and 50, `DAY_DAILY_CAP` and `DAY_GAPFILL_DAILY_CAP`; the total is the 200 it
was) and separate per-address hourly counts. Portrait lookups pass `fill=0`, so the page no longer starts a gap-fill;
cached ones still show. The server limits body size, idle connections and concurrent threads.

## [2026-11-29] review | Flag registry refactor (9bd8879) reads every flag as before

A sceptical review (write-up in lossy's `docs/research/0037-faces-flags-refactor-review/research.md`) checked 9bd8879 against its
parent a4562ff. New `footsteps-web/lib/flagContract.test.ts` pins each pre-refactor parser (rule and a4562ff file:line) and walks the
registry: 507 cases (default, `=0`, `=1`, empty, repeats, odd values) read as before, and a registry spelling with no pinned rule
fails. `theirgroup` (added after the refactor by 2f39f30) is pinned to its registry rule, opt-in `=== '1'`: 521 cases in all. Every consumer reads the same flag name as before. Old vs new static exports in headless Chromium, four views (default and three
flagged): same pixels, same preloads, and the same console errors (local-data 404s, in both builds). One behaviour change, not a regression: `useGlobeViewState`'s initialiser
now reads the URL view on the first render; `FootstepsViz` never renders on the server (it waits for `started`), so there is no
hydration mismatch. Its stale comment is corrected.

## [2026-11-29] update | Phone check: small fixes, a phone visual scene, and what still breaks

Five scenes in headless Chromium dressed as a phone (not a real one). Fixed: the year panel folds its notes on small screens; a tap
now shows what hovering shows (place card, dwellings, other humans); touch targets are 44 px; the settlement note scrolls. `pnpm
visual` gained `phone-rome-1000bce-tap`, and its hover and person scenes now wait for groups before interacting. Open: landscape,
frame rate (about 12 fps), 6-17 s until groups appear, no Earth on the 3D globe. See `docs/ops/mobile.md`.

## [2026-11-29] update | Real maps of people for 1950-2025 (GHS-POP) and modern cities

Research 0021 (`docs/research/0021-modern-population-source/research.md`) picked GHS-POP R2023A (JRC, CC BY 4.0,
scripted download) for the modern years; HYDE 3.5's own 1910-2025 grids are still behind the Yoda portal's bot check
and are the fallback. `footstep-generator/modern_population.py` now builds 1950-2020 by 10 and 2025 (`MODERN_YEARS`):
1980-2025 from GHS-POP summed to 5′ cells and scaled per UN region to UN WPP 2024; 1950-1970 a rough log1p blend of
HYDE 1900 and GHS 1975. 1950/2000/2025 keep their UN targets. The readout says "rough" only from 1900 to 1980.
The city catalogue gains GHS-UCDB R2024A figures for 1975-2025 (`anthropology/modern_cities.py`,
`modern_cities.csv`): 588 Reba cities extended (only those with a 1900 figure), 1,316 new, so Lagos, Phoenix and the Pearl River Delta are named at
2025. Task 0020; `docs/ops/grid-images.md`, `docs/ops/settlements.md`.

## [2026-11-29] refactor | The close-up 3D layer is built in one place

`Close3DLayer` was created in `useTerrainLayers` and then cloned twice by id in `FootstepsViz` (light and lift; then dwellings,
clearings, fields, hover), with the flag combinations spelled out inline. The rules are now `footsteps-web/lib/closeUp.ts` (tested) and
the finished layer comes from `hooks/useCloseUp.ts`; the year's ground, past water and ice moved to `hooks/useCloseUpGround.ts`, and
`useTerrainLayers` draws only the flat Earth. No visual change intended: 20 close-up scenes across the flags gave identical deck.gl layer
dumps before and after.

Kept as it was, and worth a look: with `?settlements=0` and trees on, the dwellings are still drawn (without homes3d, fields or hearths).
`pnpm visual`'s committed baselines were already stale before this change (all ten scenes differ on the untouched tree), as research 0020
found; the comparison here is before against after on the same machine.

## [2026-11-29] update | "Their group" on the person card; groups, belief, trade and conflict counted

The ethnography export goes from 25 to 41 variables: EA032, who did which work by sex (EA044-054, exported and shown nowhere), the share of
subsistence from trade, market exchange and being attacked (SCCS819, 893, 1733, 1734), each with its coverage. The task's premise was partly
stale: EA012, EA033, EA034 and the main SCCS war and trade variables were already exported.

Counted per world region among the 425 societies groups are drawn from: groups 425, belief 310 (one coarse code), trade 100, conflict 97.
Only groups was built: `?theirgroup=1` (off until reviewed) puts the household, and what was recorded for the group's analog society (size,
moves, home after marriage, authority above the community), on the clicked person's card, labelled modelled. See `docs/ops/ethnography.md`.

Noticed, not fixed: in thin cells the card says "Band of 2" while a typical band of 30 is drawn (`people.ts` `nominalPeople`).

## [2026-11-29] research | Sceptical review of the close-up wave: one bug, one broken fallback, scripts that compared on with on

Research 0020 drove each close-up feature of 20-24 Nov on prod (256f3bc), default vs `?name=0` (they are on by default since 28 Nov;
the tour is removed), with screenshots, console errors and pixel diffs (`footsteps-web/scripts/closeup-review.mjs`), plus headed fps.
No shader or page error in 52 loads. Scores: works as claimed: smoke, avatar, terrain tiles; works with caveats: trees (speckle at
z14), sky (lighting and water work; horizon and haze unreachable since the auto-tilt went; `sky=0` draws the Bay of Naples as land), ground and weather (subtle), shelters (drawn but
~5 dark px at village zoom, readable at z18), ice and past water (global status notes; 13 of 16 past-water Earth frames are cached 404s
at the edge); broken: fields at the Nile (Memphis 3000 BCE) vanish whenever trees are on; unproven: first load (5.1 s to first people
vs 0.74 s claimed, but measured at load 35) and close-up time to detail. Headed fps with every close-up look on: Rome z14 ~91 vs ~103
off, Memphis z13 67-101 vs 116-140 once settled (18 fps in the first ~15 s).

Fixed here: every `*-shots.mjs` / `measure-*` script and four `verify-*.mjs` shot "off" by leaving the flag out, which now means on; `scripts/flag-query.mjs`
reads the registry and `lib/flagQuery.test.ts` checks every boolean flag through `parseFlags`. `scripts/smoke.sh` now WARNs on each
past-water Earth frame at the app's `?v=`. `pnpm visual` fails all ten scenes; not re-baselined (two scenes are harness bugs). Nine
follow-ups filed in Steady.

| Feature | Score | Follow-up |
|---|---|---|
| smoke, 3D person, terrain tiles | works as claimed | |
| trees | works with caveats (speckle at z14) | |
| ground, weather | works with caveats (subtle; motion not checked) | |
| routine | works (shallow check) | |
| sky | lighting and water work; horizon and haze unreachable; `sky=0` broken at Naples | b1274c9d, c5a0233e |
| shelters | works with caveats (unreadable at village zoom) | 560ea650 |
| ice, past water | works with caveats (global notes; cached 404s) | 314d3f97, 443888c1 |
| fields | broken at Memphis with trees on | d303a6d0 |
| first load | unproven (loaded machine) | 941a379d |
| close-up time to detail | cold 2.25-3.35 s vs 2.43 claimed, warm slower; loaded machine | 941a379d |
| tour | removed 28 Nov | |
| `pnpm visual` | fails 10/10, same at 256f3bc | 99bb9c38 |

## [2026-11-28] update | Docs synced with the 2026-11-28 direction

Will picked, row by row, between the docs and the direction set on 2026-11-28. `vision.md` keeps "an instantiation of the data, as
accurate as possible" as the base and adds best-guess, plausible and simple after 1900; it gains "How it looks" (realism up close,
short text with icons and ⓘ, culture and language cautious short term and planned long term), uncertainty as the opt-in `?explain=1`
panel, and "Open questions" (explainer default, paths). Tufte's data ink becomes a rule for data viz anywhere, not the map's look
(`design-philosophy.md`, `design-system.md`). `.gent/rules.md` gains "Ways of working" (code style, flags as staging, merging), and
`AGENTS.md` is synced to it (it had drifted).

## [2026-11-28] update | Timeline checks: New Zealand from 1300, the Congo forest's collapse, cited farming fronts

Research 0019 checked four timeline points against papers found through OpenAlex. South America (Monte Verde, Prates 2020) and the Lapita and East Polynesia dates already matched. New Zealand is now empty before 1300 (Pacific rat dates ~1280 CE; HYDE had people at 1200). The Congo rainforest moves toward a quarter of HYDE's 400 CE people from 400 to 1000 CE and back to HYDE by 1400 (Seidensticker et al. 2021, read in full), in `lib/regionTotals.ts`, where HYDE grew it threefold. The Neolithic front dates in `food/crops.py` now cite an abstract each; the gate is unchanged. See [research 0019](research/0019-farming-fronts-and-the-congo/research.md).

## [2026-11-28] research | Strategic overview: what next after two weeks of building

Research 0018 (`docs/research/0018-strategic-overview-2026-11/research.md`): a ranked memo read at `3f8d757`. Five next
directions, each with a first task in Steady's idea lane (not dispatched): measure the new default view after the 28 Nov
flag flip, a first minute for a new visitor (share card, About and sources page), groups / belief / trade / conflict from
D-PLACE, real maps of people for 1950-2025, and a phone check. Three debts: nothing checks that what is live is right (the
visual baselines predate the flip, data is published by hand); the paid day API is not ready for strangers; `AGENTS.md` no
longer matches the code and has no test ladder. Also: cards for 1950-2025 wrongly say their counts are HYDE estimates;
what to stop (more close-up layers, flags for review, Dots, the GCP leftovers); and corrections to the task's premise (the
board was not empty; the flags had been promoted that day). No code changed; nothing was run in the app.

## [2026-11-28] refactor | One registry-backed URL flag snapshot

Moved FLAGS into browser-safe `lib/flagRegistry.js`, shared with the Node sweep.
`lib/flags.ts` now owns parsing and typed boolean/raw lookups. The head applies saved
choices, parses the URL once for preloads, and shares the immutable snapshot with
the application. Server defaults cannot seed browser state. View/clock validation,
worker message shape, live toggles, defaults and off-switch values stay unchanged.
Deleted feature-local parsers and their paired flag-only tests; the registry-driven
snapshot tests cover every flag, empty/repeated values, aliases and head ordering.
The Features menu derives its defaults and switch values from the registry.

The premise was confirmed against the source and default-flip commit `72546d4`.
The main risks outside the diff are preload serialization, saved-choice ordering,
static rendering and worker settings. The snapshot tests exercise head execution
and reuse, and existing view/clock/preload tests preserve their domain contracts.
Close3D construction and derived flag dependencies remain separate follow-on work.

## [2026-11-28] fix | No firelight on past lakes

Will saw fires on the open water of Lake Mega-Chad at 5000 BCE, zoomed out. The groups were already kept off past water, but the
far-out firelight is built straight from the grid's cells (`buildFireMarks`), which knew nothing of it. A mark that would land on
an active epoch's water is now drawn again in its cell, and a cell wholly under water has its marks on the nearest shore, so no
one is lost (`pastWaterWetAt` in `lib/pastWater.ts`; off with `?pastwater=0`).

## [2026-11-28] update | Holocene foragers: climate-matched analogs where none were recorded nearby; dug house types

Mesolithic Britain no longer draws Inuit snow houses, nor the Natufian Levant Congo Mbuti. Forager cells whose region's nearest
analog is over 1,000 km away take the year's climate-matched mix (bands of about 10-50); new cited dug house types (Natufian,
PPNA, Jōmon, Mesolithic, Linear Pottery, Yangshao); snow houses only in the Inuit Arctic from 500 BCE. See docs/ops/settlements.md.
Herding camps: Andean stone houses, European shielings, and black tents / yurts / lavvu by region instead of whichever cloth tent the analog had.
Fields: the longest-grown crops lead (maize, not wheat, in 1600 Mexico), no pasture where no grazing animal had arrived, swidden
clearings for tropical root-crop villages. Smoke: Arctic Inuit households glow with oil lamps instead of smoking.

## [2026-11-28] update | One shared icon system

Every emoji in the UI now goes through one name→glyph map (`lib/icons.ts`, `ICON_GLYPHS`) and one `<Icon name>` component
(`components/ui/Icon.tsx`), with `iconGlyph(name)` for plain strings. Data carries icon names (`BiomeNote.icon`, `CardRow.icon`,
`LINE_ICON`, `SKY_PHASE_ICON`). A guard test fails on any emoji written elsewhere. No visual change. `docs/design/icons.md` holds the
concept inventory, which need custom prehistoric drawings, the proposed line style and the plan to swap in SVGs from Lucide.

## [2026-11-28] add | Rivers in the close-up

The close-up had no river geometry, so even the Nile did not show at zoom 13. Natural Earth 10m rivers are now baked into
`public/water/rivers.json` (`footstep-generator/rivers_asset.py`) and draped on each ground tile as a path (`lib/rivers.ts`,
`Close3DLayer`), on by default, `?rivers=0` off. Present-day courses; none in the sea, past water or under the ice.

## [2026-11-28] fix | Square holes in the adjusted spread

The climate-adjusted spread emptied whole 0.5° blocks in central and southern Africa around 5000 BCE (45% of cells
between 20°S and 20°N, 5-45°E were empty, against 15% in HYDE). `climate_shift` subtracted each cell's lost share of the
capacity, which exceeded HYDE's people wherever HYDE was sparser than the capacity model, once the Green Sahara pulled
capacity north. Losses are now proportional (`hyde × share_then / share_now`), gains stay additive. Needs
`hyde_climate_spread.py --verify` and `GRID_ONLY=1 scripts/deploy-budgie.sh` on budgie.

## [2026-11-28] fix | No people on islands before their first settlers; no farmers or herders before domesticates

HYDE peoples Iceland and the Faroes from 10,000 BCE, Galápagos before 1535, and the Canaries, Madagascar, Hawaii and the
Caribbean before their first settlers. `lib/firstSettlement.ts` empties those islands before a cited first-settlement year.
The way of life now also needs a crop (farmers) or herd animal (herders) to have reached the 1° cell by then
(`lib/domesticatesGate.ts`, from the food table via `food/gate.py`); a crowded cell with neither stays foragers.
Research 0015 has the per-island counts read off the served images and what was found but not fixed.

## [2026-11-28] fix | Two language boxes that claimed the wrong places

`arabic-maghreb` (from 670) covered [25, -15, 40, 25], which took in Andalusia, the Peloponnese and southern Italy; it is now
North Africa plus the Ifriqiya cell (Tunisia and Sicily). `turkic-central-asia` (from 552) took in northern Iran, Afghanistan
and Tibet and left out Mongolia, where the Khaganate began; it now runs 40-55°N from 50°E to 120°E.

## [2026-11-28] fix | Nobody in Britain or the north European plain at the glacial maximum; no towns before crops; Green Sahara note

The modelled bands ran up to the ice in Denmark, north Germany and Britain at 20,000 BCE; `ABANDONMENTS` in
`lib/firstSettlement.ts` empties them for the dated gaps. A cell of 40,000+ is a town only once a crop had arrived. The hover
card's way of life reads land use through the domesticates gate too. On Saharan land 9000-3500 BCE the card says the climate
model is too dry (the Green Sahara), as the terrain images' overlay already paints it. Research 0015 section 3.

## [2026-11-28] fix | City names of the time; the hover card's way of life matches the map

The Reba catalog files Cahokia's 1000 CE figure under "St. Louis" (founded 1764) and Tenochtitlan's under "Mexico City";
`cityNameAt` in `lib/settlements.ts` labels them Cahokia, Tenochtitlan, and Istanbul as Byzantium / Constantinople before
330 / 1453. The hover card's way of life now reads the map's class for the cell (head count, land use and the domesticates
gate) instead of HYDE land use alone, which called Cusco, Mohenjo-daro and Memphis "Foraging".

## [2026-11-28] fix | No herder camps in medieval Germany; no foragers in Poland or Tibet

Grazing cells with 150+ people where crops are known are mixed farming (Germany 1000 CE had 31% of its cells drawn as herder
camps, median ~350 people; the steppe's herders are 13-44 per cell). Light grazing (≥ 2%) is herding and light cropland
(≥ 0.5%) farming, so Poland, England and Tibet are no longer mostly foragers. Research 0015 section 4.

## [2026-11-28] fix | Forager food is the game modelled there, not the biome's default

The food row (`?food=1`) gave foragers their biome's generic animals, so Ice Age Honshu, Doggerland and NE Siberia all ate
"moose, caribou". Where the fauna layer has large prey for the place and time, those are the animal staples now
(`gameAnimals` in `lib/fauna.ts`).

## [2026-11-28] fix | People on Tahiti, the Marquesas, Rapa Nui and the Azores

HYDE has no populated cell on these islands in any year, so Tahiti at 1500 said "No one here" while its card listed
Austronesian languages and taro. `lib/missingIslands.ts` adds a rough, cited count from settlement (Tahiti ~35,000 at contact,
Rapa Nui ~3,000 in 1722, the Azores 256,000 in 1900) over a few cells each, only where the image is empty.

## [2026-11-28] add | The lakes of the Basin of Mexico, before the colonial drainage

Past water had no Lake Texcoco, so at 1400 the Valley of Mexico's towns stood on its bed. `past_water_texcoco.py` floods the
basin floor from Texcoco on the same smoothed DEM as Mega-Chad, at a level calibrated to the lakes' area (1,598 km²), from
2050 BCE to 1600 CE; Tenochtitlan's island is kept dry, and only the fresh southern lakes (Xochimilco, Chalco) count as
fresh water. See docs/ops/past-water.md.

## [2026-11-28] add | Reindeer in the food table, and as herd animals in the Arctic

The food table had no reindeer, so Arctic Eurasia could never have herders and its card listed none. `food/animals.py` adds
them, dated: harnessed reindeer at Ust'-Polui on the lower Ob ~2 ka (Losey et al. 2021), riding reindeer round the Sayan in
the first millennium CE, Ohthere's tame herd c. 890 CE, and the large tundra herds of the Nenets, Dolgan, Chukchi and Koryak
from the 17th-18th centuries. They count in the herding gate (`domesticatesGate.json`, regenerated). The hover card's food
list (`public/food/food.json`, built from data on budgie) shows them once `food/build.py` and `export_web.py` are re-run there.

## [2026-11-28] fix | The hover card corrects the biome model on the prairie and the mammoth steppe

Kansas at 3000 BCE read "Temperate deciduous forest", and the ice edge at 20,000 BCE "Deciduous taiga". The card keeps the
model's biome and adds a line under it where the record disagrees: "Grassland, not forest: the prairie" (the Plains, 6000
BCE-1880) and "Steppe-tundra, not forest: the mammoth steppe" (north of 45°N and Beringia, 28,000-13,000 BCE), beside the
Green Sahara note, all from `lib/biomeNotes.ts`.

## [2026-11-28] fix | No city glows before a region's first towns

HYDE crowds city-like numbers into cells long before any city stood there (central Mexico glowed at 3000 BCE). A cell is now
drawn as a city only from its region's first towns (`lib/firstCities.ts`, 20 regions, 1500 CE elsewhere; no city in the settlement catalogue predates its region); before that it is a
dense farming village, and the hover card's density says village too.

## [2026-11-28] fix | More islands left empty before their first settlers

`lib/firstSettlement.ts` now also covers the Marianas (~1500 BCE), Vanuatu, New Caledonia, Fiji, Tonga and Samoa (Lapita, kept
from HYDE's -1000), Madeira (1420), Cape Verde (1462), Bermuda (1612), St Helena (1659) and the Seychelles (1770).

## [2026-11-28] fix | Trees on the Sahel at 3000 BCE, and the close-up follows the biome corrections

The close-up drew no trees on the Sahel at 3000 BCE: the biome model is too dry there, as in the Green Sahara. The close-up's
ground now reads corrected biomes (`correctedBiome` in `lib/biomeNotes.ts`): savanna on the Sahel until ~4.5 ka (Shanahan et
al. 2015) and in the southern Green Sahara, grassland in its north, prairie grass on the Plains, steppe-tundra at the ice edge.
The ground is rebuilt only when the set of corrections in force changes.

## [2026-11-28] fix | Farming and herding dates in Africa, the Americas and Southeast Asia

A probe of the domesticates gate found farming and herding at the wrong times in several regions, from boxes that were too wide
or claims that were missing. Fixed in `footstep-generator/food/` and `lib/domesticatesGate.json` regenerated:
- Herds at Lake Chad (~3.8 ka), on the Middle Nile (Khartoum Neolithic, ~7 ka), in the West African Sahel (~4 ka) and at
  Kintampo (~3.5 ka); goats in the Congo basin (~2 ka). Before this the gate gave none until 500 CE or later.
- No farming at the Cape or in the Kalahari before Europeans (sorghum and millet stop at the Fish River and the Limpopo).
- The Great Plains farmed from ~900 CE (Central Plains tradition), not the Archaic; Southwest and Eastern Woodlands boxes
  narrowed to where maize was grown.
- No farming or llamas on the Pampas or in Patagonia; Andean farming stops at the Sierras de Cordoba; the Amazon box no longer
  reaches the Chaco. Potato in south-central Chile only west of the Andes (Mapuche).
- Mainland Southeast Asia farmed from ~2500-2000 BCE (taro moved from 7 ka to match rice; Higham); rice in the Philippines at
  ~4.2 ka, after Taiwan (~5 ka).
Tested in `tests/test_food_gate.py`. `public/food/food.json` still uses the old boxes until it is rebuilt on budgie.

## [2026-11-28] fix | The food hover card leads with the long-established staple, and foragers get wild food

Central Mexico at 1600 listed wheat, barley, sheep and goats before maize, because domesticates were listed in table order.
`foodHere` and `cropsAround` (`lib/food.ts`) now list them by their first era in the cell, then table order. Where the way of
life is foraging, the card gives the biome's wild staples even when farmers in the same 5° cell had crops.

## [2026-11-28] fix | The Basin of Mexico's lakes in the close-up: a traced shore, not bands and fragments

Will's review of the preview: the lake round Tenochtitlan was a straight-edged diagonal band with fragments and fields standing in
it. The 2.5′ mask's edge is straight at close-up scale, and the plane (2270 m) clipped to today's DEM left the city's buildings
and fill above the water. The close-up now uses a finer shore (`texcoco_shore.webp`, 7.5″): today's ground smoothed ~0.5 km and
flooded at 2250 m, islands carved as discs, water flat at that level. `LakePlane.levelAt` uses an epoch's shore when it has one.

## [2026-11-28] change | River colour and shorter biome notes, from Will's preview review

Rivers are drawn a dark, slightly green blue (`RIVER_RGB` 52, 86, 92), as river water looks from above, instead of the shallow-sea
teal. The hover card's biome notes are shorter, with an emoji: "🌾 Prairie, not forest", "🦣 Mammoth steppe, not forest",
"🌿 Green Sahara: wetter than shown"; the detail line is unchanged.

## [2026-11-28] update | Continental shares across the hand-over to HYDE

Research 0016: by continent, HYDE 3.5's 10,000 BCE map has Africa at 5% and the Americas at 51%, so the 14,000-10,000 BCE blend moved
~2 M people from Africa and Southeast Asia to the Americas and Siberia. `holocene_shares.py` → `lib/holoceneShares.json`: per-continent
multipliers 13,000-4,000 BCE (pure model's shares, fading to HYDE's by 3000 BCE; West Asia kept), applied in `gridDataFrom`. Also flagged,
not changed: South Asia empty while Southeast Asia is full 68-45 ka; Ice Age Europe the right size but missing its glacial-maximum dip (Tallavaara 2015); Sahul possibly several times too full.

## [2026-11-28] fix | Prevent long-lived missing asset responses

Caddy now applies day-long caching only to successful image and PMTiles responses,
including partial-content responses. File-server errors return `Cache-Control:
no-store`, preserving their status so a request before data publication cannot
prime a cacheable 404. The URL-version changes in 97dc388 and 9a291c4 remain useful
for already cached responses; this change prevents new ones at the origin.

Run `scripts/check-caddy-cache.sh` (Docker and curl required) to validate the
production Caddyfile and check missing, existing, range, and publish-after-404
responses with disposable fixtures. Existing Cloudflare entries are not purged;
production behavior can be checked once this configuration lands and deploys.

## [2026-11-28] feature | Time-of-day dial replaces the Day/night switch

Will asked for a day/night dial the viewer turns, defaulting to day, with people following basic schedules as it turns. A round
dial in the map controls (`components/ui/TimeOfDayDial.tsx`) picks the local sun hour at the view's centre in quarter hours
(drag, click, arrow keys; ☀️ 🌅 🌇 🌙 from where the sun really is). `lib/timeOfDay.ts` turns it into a sun-clock instant on a
late-spring day of the view's hemisphere, and `setSolarClockAt` (`lib/solarClock.ts`) stops the clock there and tells listeners,
so the close-up light, the globe's night shading, the hearths' firelight, the people's routine and the person card all update
live. The Day/night switch and the close-up's fixed daylight are gone: the dial's default (10:30) is that daylight. `?hour=` opens
at an hour. Checked in the browser on a Nile 1500 CE village: at 10:30 people are out among the fields, at 22:30 they lie asleep
by the glowing hearths and the card says "asleep in the village".

## [2026-11-24] fix | Close-up shader failed with ?sky=1 plus ?ground=1 or ?weather=1; featured card shows the 3D figure

On prod, `?sky=1` with `?ground=1` or `?weather=1` broke the close-up ground: "Fragment shader is not compiled". A link-time
WebGL hook showed `[object Object]` at line 462 of simple-mesh-layer-fs. deck.gl's `mergeShaders` joins every extension's
injection for a hook as text, so `skyLight.ts`'s `{ order: 50, injection }` became "[object Object]" beside `groundDetail.ts`'s
string. Both it and `NightExtension.ts` now inject plain strings (extension order sets the order; Close3DLayer lists
GROUND_DETAIL before SKY_LIGHT); `layers/shaderInjections.test.ts` keeps it so. Checked on a local build: sky+ground, sky+weather
and all eight close-up flags with `?avatar=3d` load with no shader failure at Rome 1000 BCE z14. The overnight flag sweep missed it
because its close-up scene is the Nile at zoom ~10. Also: the featured-person card uses the 3D figure under `?avatar=3d`, prefers
someone aged 5 or more (a baby only if no one else is in frame), and babies' ages read "under a year old", not "about 0".

## [2026-11-24] fix | ?spread=1 reads its published images: versioned URLs past the edge's cached 404s

The after-merge job for the climate-adjusted spread (a01a8ba7) published all seven `grid/adjusted/` images to budgie but parked:
Cloudflare had cached 404s for the bare URLs from before they existed, so `?spread=1` fell back to HYDE's images on prod. As with
the terrain pyramid (9a291c4), the app now asks for `?v=${ADJUSTED_VERSION}` (`lib/adjustedSpread.ts`) and `smoke.sh` checks the
same URLs: prod `ok grid adjusted -10000/-8000/-4000`. Bump `ADJUSTED_VERSION` whenever the images change.

## [2026-11-24] feature | 3D person part 2: wardrobe by era and place, tools and work loops (behind ?avatar=3d)

The 3D person in the card now changes with time, place and role. `lib/wardrobe.ts` is a cited table of 28 rows (era band ×
region × climate × way of life, with sex-specific outfits, hair-dos, ornaments and paint): sewn fur parkas in glacial
Eurasia, hide and string skirts, Nile linen kilts and sheath dresses, Bronze and Iron Age wool tunics and cloaks, tunic and
toga in Rome, steppe felt and trousers, Han robes, Andean unku and mantles, Mesoamerican loincloth and huipil, draped
capes for Neanderthals. 18 sources checked on Crossref, the rest marked unverified with why. The atlas record overrides the
table when its source is real, and a modelled gap-fill only over unverified rows. The build makes 13 garment pieces per
body from the bodies themselves (fitted shells, hanging lathes; 1,677 KiB for all avatar files, 0.6-0.75 MB per person);
body triangles under fitted cloth are hidden so skin never pokes through. Tools, ornaments, caps and braids are
primitives on bones. `lib/avatarWork.ts` gives each role a tool and a keyframed work loop over the pack's clips
(knapping, grinding, spinning, herding, digging, reaping, shaping a pot, scraping, holding, carrying), era-gated and
alternating with the idle; with `?routine=1` the state now chooses where it maps cleanly. Contact sheet:
`docs/ops/avatar-sheet.webp` (`node footstep-generator/avatar/sheet.mjs`). Flag off: no change. Task 0019,
docs/ops/avatar.md.

## [2026-11-24] feature | Hearth smoke and firelight (?smoke=1)

Close-up (zoom 12-18) made more alive, behind `?smoke=1` (off by default, nothing else changes; Vision: Footsteps the close-up scene). Every household of a group in view gets a
hearth (`lib/hearths.ts`, taken from the same places `sheltersForGroups` / `sheltersForTown` stand a dwelling, so no dwelling table is needed): four soft camera-facing smoke puffs per hearth
rise 90 m and widen over a 40 s cycle, drift with one seeded wind per 0.5° square (swinging slowly), and fade; a town roof's smoke is thicker (capped); at most 1,200 hearths
(4,800 puffs) drawn, thinned by seed. At night by the local sun clock (`solarClock`, so `?utc=` / `?warp=` bend it) each hearth casts a warm flickering additive pool of light about a household
spacing wide. All motion is in the vertex shader from a time uniform and per-puff seeds (`layers/SmokeLayer.ts`; no per-frame CPU work); `?still=1` freezes it. Own hook `hooks/useSmokeLayer.ts`;
`useGridLayer` returns `hearths` (its group scan is now shared with the dwellings: `viewGroups`).
Decision against the brief: drawn at z = 0 (where the people's footprints are), not on the Terrarium height. The close-up ground is raised by height × 1.6 while the camera looks at sea
level, so on the Meseta at Madrid (1,076 m) at zoom 15 the ground, and `?shelters=1` roofs with it, sit about 600 px up the screen from the people; a hearth on the ground was off-screen
from its own people. A layer inside a Close3D tile also cannot do it (the next tile's ground paints over it), so smoke and light are top-level layers and `lib/groundHeights.ts` (tile heights
remembered by `Close3DLayer`) only drops hearths over water. Proof: `scripts/smoke-shots.mjs` (flag off and on, real data: Meseta 1000 CE day and night z15, East Africa 50,000 BCE night z15, Rome
100 CE day and night z14), `scripts/measure-view.mjs` with `CLOSE=1 QUERY=smoke=1` for frame rate. Unit tests `lib/hearths.test.ts` pin the seeding and the count caps. See `docs/ops/close-up-scene.md`.

Frame rate (zoom 15 Madrid / zoom 14 Rome, still / panning): flag off 13.6 / 13.0 and 25.6 / 27.2 fps, on 13.8 / 13.4 and 27.2 / 29.3: no measurable cost (the level is low with the flag off too on this loaded machine, so the 45 fps aim is untested). `pnpm visual` passes (flag off). `lib/flags.test.ts` fails on main before this change (`?ice` is not in the registry); not touched.

## [2026-11-24] feature | 3D animated person in the card behind ?avatar=3d (part 1)

With `?avatar=3d` the person card shows a rigged, animated 3D figure instead of the SVG drawing: CC0 Quaternius "Universal
Base Characters" and "Universal Animation Library" (licence checked on the pages and in the zips, sha256 pinned in
`footstep-generator/avatar/sources.json`), built by `footstep-generator/avatar/build.mjs` into nine meshopt GLBs
(851 KiB in all, ~0.45-0.5 MB per person) with colour baked into vertices and a plain tunic shell, no textures. The palette
moved from `Portrait.tsx` to `lib/avatar.ts` with its draw order kept, so the SVG draws exactly what it did (210 people
checked) and the figure takes the same skin, hair and garment colours; `lib/avatarSpec.ts` adds body by sex and age
(children scaled with bigger heads, elders stoop), hair mesh and beard. The viewer (`overlays/Avatar3D.tsx`,
`avatarScene.ts`, three.js through `lib/lazyModule.ts`) idles, glances, turns when dragged, gives one still frame with
`?still=1` or reduced motion, draws at most 30 fps and only on screen. First frame 200-300 ms from the click; no map fps
drop; default first load +866 B; `pnpm visual` unchanged. Other kinds of human get "Illustration of our own species'
body; their build differed." Measured with `scripts/avatar-shots.mjs`. Off until Will reviews it; part 2 adds wardrobe
and work animations. See docs/ops/avatar.md, task 0018.

## [2026-11-24] feature | Fields, gardens and paths round settlements behind ?fields=1 (task 0016)

The close-up can now show what each group's way of life did to the land, off by default until Will reviews it: farm strips, fallow and
pasture round villages (area = the 5′ cell's HYDE cropland × the village's share of the cell's people, at least 0.5 ha per villager,
packed round it to at most 2 km after Chisholm 1962), coloured by the food table's crops and the season, terraces along the contour on
8-25° slopes, kitchen gardens by the houses, gardens and a ring of fields round towns, grazed paler grass and a corral round herding camps,
a trodden clearing round forager hearths, and worn tracks to the nearest fresh water and neighbours. Seeded per group, never on sea, past
water or ice, built once per view box and cached per site, draped per elevation tile (`layers/fields.ts`, `layers/fieldsDrape.ts`,
`hooks/useLand.ts`). Headed pan at zoom 13-15 stays at 82-112 fps with the flag (108-117 without). `scripts/fields-shots.mjs` makes the
four review scenes; `scripts/measure-view.mjs` gained a close-up mode (`CLOSE=`, `QUERY=`, `--serve`). Found on the way: at some flat
Mongolian valley floors the 3D ground itself is not drawn (flag on or off). See docs/ops/close-up-scene.md.

## [2026-11-24] feature | Close-up light, sky and water behind ?sky=1

With `?sky=1` (off by default) the close-up 3D is lit in the shader by the local sun clock's sun (warm at dawn and dusk, a moonlit
blue-grey floor at night), hazes into the sky's horizon colour with distance, and ends in a sky gradient instead of an edge; open water
has drifting ripples, sky reflection, a glint, lighter shallows and broken shore foam (`lib/sky.ts`, `layers/skyLight.ts`). At the
plain 55° tilt the horizon is never in frame, so the flag tilts on to 74° from zoom 10 to 12 and lifts the camera over high ground
(deck.gl put it inside the Alps); lit meshes also treat Terrarium's exact-0 m sea fill as sea (the Bay of Naples had drawn as land).
Flag off is pixel-identical (`pnpm visual` passes). Pan fps at zoom 14 on a loaded machine: ~28 both ways. Task 0015,
[close-up-scene.md](ops/close-up-scene.md).

## [2026-11-24] feature | Opt-in biome tree impostors

Added `?trees=1`: a generated, shaded sprite atlas (55 KB; conifer, broadleaf, palm, acacia, shrub, dead, three variants each), placement by the same biome, snow and water rules as the old plants but denser, no trees on ice, lakes or household clearings, real-metre heights, wind sway, and a per-tile distance LOD from projected tree size. On six real scenes the trees cost at most about 5 fps headless, within run-to-run noise. Rainforest reads as scattered crowns, not a closed canopy, because of the per-tile cap. The flag is off by default and `?plants=1` is unchanged. See [close-up scene](ops/close-up-scene.md) and [task 0017](tasks/0017-biome-tree-impostors/task.md).

## [2026-11-24] feature | Cloud shadows and wind in the close-up behind ?weather=1

Off by default behind `?weather=1`; works with or without `?ground=1`. In the ground fragment shader (`layers/groundDetail.ts`, uniforms, no new geometry):
cloud shadows drift over land and water along the wind, their cover from the place's Beyer precipitation (`lib/weather.ts` `cloudCover`: 34 mm Nile 3000 BCE 0.09,
708 mm Britain 1000 CE 0.56, 849 mm Pampas 1500 CE 0.61), and grass, reeds and crops brighten and dim as gusts travel through, with ripples inside the gusts at zoom 15+.
Wind direction is from the latitude's planetary belt; the patterns drift in a time-lapse (clouds 60 m/s, gusts 90 m/s) integrated frame by frame so a pan bends the drift
instead of jumping it; `?still=1` freezes it. The note adds "weather imagined". `Ground.precipAt` is new; `buildTerrainMesh` takes `paints` so weather alone keeps the
per-vertex mottling and the ground looks as it did. `pnpm visual` with the flag off: all ten scenes pass. fps at zoom 14 within noise (frame is CPU-limited).
`scripts/weather-shots.mjs` takes the on/off shots, a frame sequence and the fps. Flag row in `flags.md` and `flags-lib.mjs`; section "Weather" in `ops/close-up-scene.md`.
Found, not fixed: `lib/flags.test.ts` already fails on main because `?ice=1` (task 0013) is in neither the registry nor `flags.md`.

## [2026-11-24] feature | A featured person at street zoom, without a click

Will asked for the left column to show a person by default when zoomed in. At street zoom (people at least half faded in)
`FeaturedPerson.tsx` shows someone in frame: `lib/featuredPerson.ts` keeps the current pick while they stay well inside the view
(half of a 15% inset) and otherwise picks whoever is nearest the middle of an inset frame, so zooming in narrows the choice and
panning brings a new person; keyed by place, because `Person.id` counts the people in view and changes as it moves. It takes the
hover card's place at that zoom; clicking it opens the full person panel ("Imagine their day"). Portraits were seeded with `id` too,
so the same person's look changed as you panned: now seeded by `Person.gait` (their spot). Checked near Rome at 1000 BCE: card at
zoom 13, opens the panel, a new person after a pan. `pnpm visual`: the person scene re-baselined (portrait seed). The richer
3D animated person Will chose is two Manager jobs behind `?avatar=3d` (b79d9ae9 figure and viewer, 26286cca wardrobe and work).

## [2026-11-24] fix | Bands no longer vanish at street zoom; other kinds of human drawn smaller, their sites as rings

Will zoomed in on a group and it disappeared at the closest zoom. Reproduced at 50,000 BCE in East Africa: a forager band's
fire showed to zoom 11.8, faded by 12.8 and nothing replaced it, because a unit whose cell holds under 15 people (one whole group
with probability people ÷ group size, `units.ts`) drew no individuals (`peopleDrawn`). It is now drawn as a typical group of its
kind (`nominalPeople`, moved from shelters.ts to people.ts: band 30, camp 60, village 300), members and dwellings alike; checked in
the browser (the band becomes walkers at zoom 12-13). A 1000 CE village on the Meseta (700 m) already held to zoom 17 in 3D, so
elevation was not the cause there. Other kinds of human: their guessed bands are 0.7 of our band sign's size at middle zoom and
0.8 far out, and their 24 dated sites are small hollow lavender rings instead of flat filled discs that read as population marks.
Also registers `?ice=1` in the flag inventory (`flags-lib.mjs`, flags.md; the ice job had left `lib/flags.test.ts` failing).
`pnpm visual`: the Croatia scene re-baselined (ring, smaller sparks, and the counter range from the P8 model rerun).

## [2026-11-22] feature | Ice sheets at their dated extent (?ice=1)

Task 0013 (`docs/tasks/0013-ice-sheets-dated-extent/`), research 0014 rank 2. Source: PaleoMIST 1.0 (Gowan et al. 2021, PANGAEA
doi:10.1594/PANGAEA.905800, CC BY 4.0), read by HTTP range from its 3.7 GB zip (only the margin files, CRC-32 checked, sha256 pinned in
`footstep-generator/ice_sheets_sources.json`). Its Eurasian margins follow DATED-1's most-credible slices; DATED-1 and Dalton 2020 are not
used separately. `ice_sheets.py` rasterises Eurasia, North America and Patagonia to one 2.5′ mask per 2.5 ka epoch, 0-80 ka (99 patches,
353 KB; one epoch ~12 KB) with `public/ice/ice_sheets.json`. A year shows the nearest epoch, never interpolated. Reproduced against
PaleoMIST's own 1° thickness grid (no node ours-only, 82-89% agree) and DATED-1's 5.5 million km² LGM area (ours 5.59 at 20 ka).
Behind `?ice=1` (off by default): a white overlay with a blue-grey edge, an ice surface in the close-up (no height), ice patches as extra
exclusions in the site ranker (cells all ice counted `unresolved`, totals kept), a hover row "Ice sheet (PaleoMIST 1.0, 22.5 ka)" and a
note. Antarctica left out. See `docs/ops/ice-sheets.md`.

## [2026-11-22] perf | First load: people on screen in 0.74 s instead of 4.7 s (fast 4G 5.6 s instead of 13.7 s)

Task 0014 (`docs/tasks/0014-first-load-time-to-first-people/`). New `footsteps-web/scripts/first-load.mjs` (replaces
`measure-first-load.mjs`): cold cache, desktop and fast 4G (9 Mbps, 150 ms, 4× CPU), local build or `--base` prod; JS bytes
(wire and parsed), first globe and first people from User Timing marks the app now sets (`lib/firstLoadMarks.ts`), long
tasks; `--flags` checks each opt-in loads its code and the default first load does not. Measuring showed the people image
in at 0.2 s but nothing drawn until 3.8–5 s: the grid worker built the whole world's settlement units (after fetching the
2.4 MB site terrain and 0.9 MB water images) before answering. Cuts: the worker posts the decoded grid first and the
far-out firelight draws from it (`loadGridData`); deck.gl/luma.gl resolve to their ES module builds and tree-shake (the
CommonJS alias on `@deck.gl/mesh-layers` alone shipped glTF/Draco/KTX loaders and apache-arrow); the close-up 3D layer,
`?terrain_tiles=1`, `?figures=1`, `?evidence=1`, `?tour=1`, `?chart=1` and `?bar=old` code loads on use (`lib/lazyModule.ts`,
`next/dynamic`), the close-up prefetched after first people; an inline head script preloads the opening year's Earth and
people images (`lib/firstLoadPreload.ts`) and the worker starts before React mounts. Local, 5 runs: JS 689 → 437 KiB
(initial scripts 728 → 471 KB gzip), first people 4.74 → 0.74 s desktop and 13.7 → 5.57 s fast 4G; first globe unchanged on
desktop, 3.21 → 3.58 s on fast 4G (shares the line with the preloaded people images). `pnpm visual` per-scene counts match
main's; flag sweep passes. Biggest remaining costs (the settlement images fetched before anyone zooms in, ~3.8 MB) in
`docs/ops/first-load.md`.

## [2026-11-22] update | Flag sweep: every URL flag on and off across six scenes, and the flag inventory

Added `footsteps-web/scripts/verify-flags.mjs` (+ `flags-lib.mjs`): six scenes (globe 1900, Rome 1000 BCE z9, Nile 3000 BCE close-up 3D, UK 50,000 BCE z7, Sahara 6000 BCE z8, Croatia 50,000 BCE z10) x 29 variants (no flags, each opt-in flag alone, each off switch alone, `mode=units|grid|dots`, every opt-in together, with grid and with dots, every off switch together) = 174 loads on the real GPU and data. It fails on console or page errors, failed requests that are not known-optional data (each entry has its reason), no canvas, a flat-colour map, or a page that never settles. Result: 174/174 pass, no app bug found, so no fixes were needed. Known-optional data missing on this machine (terrain photo pyramid, past-water frames, adjusted spread grids, the day API) means those flags ran on their fallback path; `--strict` fails on them.

Grepping the source for URL reads found 30 parameters (plus the aliases `lng` and `z`); `docs/ops/flags.md` lists each (default, what it does, ops doc, reviewed or not). `?ice` is not a flag. `lib/flags.test.ts` fails if the code reads a parameter that is not in the registry or the doc, so a new flag cannot land unlisted. `footsteps-web/AGENTS.md` points to it. The elevation-tile cache moved from `visual.mjs` to `visual-lib.mjs` so both scripts share it (`pnpm visual` re-checked on globe-1900 and nile-3000bce-3d). No defaults changed.

## [2026-11-22] lint | Docs audit: index created, links fixed, built research marked

Docs-lint over 81 files in `docs/` (82 with the new index), links checked by script, not by eye. **Before: 124 error findings** — 81 orphans (the repo
had **no `docs/index.md`**; the task's "refresh" was really "create"), 6 broken links (`docs/log.md` ×5 used `../ops/` and `../research/` from
inside `docs/`, plus an old `../README.md#-how-to-use` anchor that no longer exists; two more `file.ts:25` links in research 0005 first
showed as broken but are fine, and the checker now strips the line suffix) and 37 frontmatter findings across 29 files (10 with none, 4 task/history records missing `id`/`type`/`purpose`,
15 reading `type: ops` or `research`). **After: 0 errors, 6 warnings.** 257 relative links, 0 broken (anchors included); 69 index entries, all
with a description, every `docs/ops/*.md` among them; log headings 75 of 75 in `## [YYYY-MM-DD] verb | title` form, newest first.

- **Index:** `docs/index.md` written (agent notice, sections Start here / Ops / Research / Tasks / Design). It notes the number collisions rather
  than renaming: two `0005` research folders (`0005-time-use`, `0005-world-population-estimates`), a third unrelated `tasks/0005-settlement-patterns`,
  and separate series for `research/`, `tasks/` and `work/tasks/` (research 0011 ≠ task 0011).
- **Fragments:** `docs/log.d/` held only its README and there is no `docs/index.d/`, so there was nothing to fold. The convention is that the land
  step stitches fragments (this entry is one); no fragment was folded by hand.
- **Research status lines (each with the commit, checked with `git cat-file`):** 0006 ages `4ae7ab2`; 0007 step 1 `9331154` (production check
  `05303f4`), steps 2-3 `0d4d440`; 0009 P1/P2/P4 `66b5c2d`, P3 `41fb3a6`, P5/P6/P8/P9 `c063e26` (published `0ac1ec6`), P7 and P10 not built;
  0011 settlement experiment `7fd9ac4`, default `74b8f6e`; 0012 follow-ups 1-4 `2452090`, `9e03f5c`, `93079adf`, `c9b12e2` (5 and the polity name
  not built); 0014 rank 1 `bb3f535`…`21be386`, ranks 3-4 `c2b598c` and `675a6b3` (2 and 5 not built).
- **Frontmatter added** to 11 hand-written docs (design-system, grounding-facts, design-philosophy, one-pager, the two hosting notes, the GPU guide,
  state-of-the-project, work/tasks 0001-0003). The two 2025-08 hosting notes also got a "superseded" banner (production is a static export on Caddy at
  budgie). Content otherwise untouched.
- **Left, explained:** `type: ops` / `type: research` (15 files) are this repo's own types, not the skill's five; no `front-matter-schema.json`
  exists, so I accepted them rather than rewrite 15 files. The three `docs/ops/terrain-bench/*.md` are generated benchmark tables with no
  frontmatter (indexed, kept as the tool wrote them). Three `work/tasks/` records are 427-444 days old (two done, one paused): history, not stale.
- **Not run:** docs-lint checks 4, 6 and 9 (shared-tag cross-refs, contradictions, `related` inline links) were not run beyond the status checks above.
  Not checked: whether research 0004 and 0008 want a "built" line like the others (`ops/ground-view.md` and `ops/food.md` suggest yes).
  `docs/design-system.md` was last revised 2025-09 and I did not check it against today's UI.
- **For Will, AGENTS.md / `.gent/rules.md` drift (not edited; `AGENTS.md` is a symlink to `.gent/rules.md`):** `docs/ops/climate-series.md` and
  `docs/ops/grounding-facts.md` are not referenced from any of the three AGENTS.md files; every other `docs/` path they cite exists.
  The link checker is `evidence/docs_check.py` in the job workspace; it is not committed (no code changes in this job).

## [2026-11-21] feature | Past water: European LGM lakes and rivers, Mesopotamian coast stages (?pastwater=1)

Task 0011 (`docs/tasks/0011-past-water-lgm-europe-mesopotamia/`), research 0014 ranks 3-4. Both sources checked first: the CRC806
"LGM major inland waters of Europe" shapefiles are CC-BY (227 + 77 KB, pinned by sha256); Giosan & Goodman 2025 (PLOS ONE) is CC BY 4.0
but its SI holds no coastlines, so the three coast stages are traced from its Fig 6 and labelled interpreted. The past-water machinery
now takes several scenarios: the epoch is the unit (unique id, mask, optional freshwater-distance patch, level rule: plane, per pixel or
the sea), a year has a set of active epochs, and epochs active together never share a cell, so the ranker's one-byte cache still holds.
LGM: one snapshot, 26.5-19 ka BP only; lakes are wet, rivers and fresh lakes count as fresh water; no Black Sea in the data. Mesopotamia:
~7-8, ~6 and ~4 ka BP stages at the head of the Gulf, sea (not fresh). Real data: 0 groups in modelled water with the flag on at -20000,
-6000, -4000 and -2000 (14,242 / 4,002 / 4,119 / 168 off), people conserved (unplaced groups counted), nothing moved outside the regions;
controls unchanged. Flag off: no change (`pnpm visual`). Patches 105 KB fetched only with the flag; 8 new Earth frames (local only).
`docs/ops/past-water.md` rewritten for three scenarios.

## [2026-11-21] feature | Guided tour behind ?tour=1

Task 0010 (`docs/tasks/0010-guided-tour/`). With `?tour=1` a card at the top of the left column walks a first-time visitor
through nine stops: Africa at 100,000 BCE, the first people outside Africa (60,000 BCE), Sahul (46,000 BCE), the
Neanderthals fading (38,000 BCE), the Americas (12,000 BCE), HYDE's first year (10,000 BCE), the Nile (3000 BCE), Rome
(year 0) and the world in 1900. Each stop flies the camera, sets the year and gives two sentences, labelled measured or
modelled, whose numbers are computed from `PEOPLE_TOTALS`, `OTHER_HUMANS` and `seaLevelAt` or pinned to `arrivals.yaml`
by `lib/tour.test.ts`. Arrows step, Esc leaves; a drag, wheel or key stops a flight. `scripts/tour-shots.mjs` steps through
every stop on the real build with no console errors. Without the flag nothing changes (`pnpm visual`). The wording is a
first draft for Will: `docs/ops/tour.md`.

## [2026-11-21] update | Pre-HYDE model: research 0009 P5, P6, P8 and the rest of P9 applied, rerun and published

Three new optional `arrivals.yaml` row fields, read by `prehistory_population.py` ([task 0012](tasks/0012-pre-hyde-research-0009-rest/plan.md)):
`density_multiplier` (P5: `europe_west` at half density 26-20 ka; its 26-20 / 36-30 ka people ratio 1.49 → 0.78 against evidence 0.87 raw / 0.55 corrected,
22 ka people 196k → 104k, rank correlation with the evidence 0.30 → 0.69), `weight_evidence: none` (P8: eight rows; `totals.json` gains `unevidenced_share`,
40% at 20 ka, and the counter's range at 18,000 BCE goes 2.3–8.0 M → 1.8–11.2 M) and `hyde_after_arrival` (P9: Madagascar, the Caribbean and Arctic Canada
get no HYDE people before 10,000 BCE; was up to 806 / 638 / 6). P6: ramps steppe and central Asia 4 → 2 ka, east Asia 4 → 8 ka. P7 left alone, P10 not started;
`pacific_remote` (holds the Philippines) left in the blend. Reran `prehistory_population.py --verify` (28 of 90 images changed, central totals unchanged),
`model_vs_evidence.py`, `arrival_check.py` (unchanged) and `anthropology/deep.py`. Published with `GRID_ONLY=1 scripts/deploy-budgie.sh` from this job.
See [research 0009](research/0009-model-vs-evidence/research.md#after-p5-p6-p8-and-p9-2026-11-21).
Origin: all 90 images match `rerun-0012/prehistory-manifest.sha256`; prod smoke passes; `humans_-20000.webp` and `humans_-11000.webp` through Cloudflare match with a
cache-busting query, while the plain URL was still the old cached copy (24 h `max-age`, no purge credentials), so the new images show once it expires.

## [2026-11-21] feature | World population chart under the counter, behind `?chart=1`

A small SVG chart (300 × 70, the app's panel style, no chart library) under the counter in the time panel: world people on a log
scale (100k to 1B) over the time bar's own compressed time axis, 100,000 BCE to 1900. Before 10,000 BCE it shades the MODELLED
low-high band (dashed central line) and labels it "modelled"; from 10,000 BCE it draws HYDE's measured totals solid, labelled
"HYDE"; the slider year is a vertical line with a dot on the curve. Click or drag on it sets the year (the same scale as the bar,
so a year is the same fraction of both widths). Off without the flag: `PopulationChart` renders nothing, the DOM and `pnpm visual`
are unchanged.

One source of truth: `lib/populationSeries.ts` builds the series from `PEOPLE_TOTALS` (the counter's own table: the model's
low / central / high from `prehistory_totals.json`, HYDE's `HYDE_TOTALS`) and `posAt` / `timeAt` from `timeScale.ts`. The band
closes onto HYDE's figure at HYDE_MIN with one join point that is also the line's first point: no gap, no year drawn twice
(`lib/populationSeries.test.ts`). `node scripts/verify-chart.mjs <dir>` drives it in the real app (shots at 50,000 BCE, 5000 BCE,
1900, desktop and phone width; no chart without the flag; a click and a drag set the year). The app has one dark look, so no
light shots. Flagged until Will has looked; the time bar's comment already says population over time is the counter's chart.

## [2026-11-21] perf | Close-up 3D reaches detail in ~2.4 s cold instead of ~6.9 s

Task 0009 (`docs/tasks/0009-terrain-close-up-time-to-detail/`). Tilted zoom 10 waited for ~90 Terrarium tiles from AWS S3,
six at a time, and meshed each burst of tiles in one long task. Now the elevation tiles are one zoom coarser and meshed
every 2 pixels (the same ~300 m vertex spacing, a quarter of the requests), spread over the bucket's two hostnames (12 in
flight; the flat relief too), requested as soon as the close-up is on, and meshed at most ~8 ms per frame by a cheaper
builder (`lib/eraGround.ts`); far tiles of the tilted view merge into parents (`lib/demLod.ts`) and every tile has skirts.
The flat colour pyramid is no longer drawn under the close-up, draws one zoom coarser below zoom 4.5, and fetches its
reference photo once. The benchmark now reports long tasks while tiles stream (boot excluded).

Headless before/after on Will's MacBook (operator: no windows), interleaved per scene, load 3-8 (`docs/ops/terrain-bench.md`
"Close-up time to detail"): tilted zoom 10 cold median/worst 6.85/6.99 → 2.43/3.02 s (pyramid off) and 6.99/7.43 →
2.47/3.16 s (on); warm → 0.71/0.66 s; terrain requests 89 → 34; longest task while streaming 113 → 51 ms; headed fps
46 → 101 worst. The worst scene (Alps) still misses the 3 s cold target by 0.02-0.16 s: S3 round trips from NZ; budgie or
Cloudflare-hosted DEM tiles are the next lever. Remaining long tasks are WebGL shader linking on a layer's first draw and
React re-rendering, not terrain work. Ground is unchanged (Doggerland and UK 50,000 BCE screenshots pixel-identical; Alps
snow patches move a little because the snow line's base is a now-larger tile's mean height).

**Colour pyramid (`?terrain_tiles=1`) pass/fail, for Will to decide the default:** it no longer slows the close-up or its
fps (tilted cold/warm equal to off; headed worst fps 112 on vs 101 off), but zoom 4 is still 0.37 s slower to full detail
(0.57 vs 0.20 s; era image on screen at 0.15 s either way), a 191 ms shader-link task appears at zoom 4, and tilted cold worst
is 3.16 s. So it does not pass every target; it stays behind the flag (operator steer: Will decides defaults).

## [2026-11-21] feature | Group marks at middle zoom: signs and households instead of flat discs; a quieter time bar

Will saw big flat circles between the far-out firelight and the street-level footprints. A unit mark (MorphScatterplotLayer,
`unitMorphVertex.ts`) now changes with zoom in three steps, all in one shader: far out it is the flickering fire it was; from
about zoom 7 it turns into its kind's sign at a fixed size (a fire for a forager band, a tent for a herding camp, a house for a
farming village, three roofs for a small town); once its footprint is bigger than the sign (~7 px) it shows its households at
their real spread (hearths, tents, houses; about 60% of cells, never finer than 8 px so each reads as a house, ragged edge), over a faint wash. The kind
is read from the mark's colour (`VILLAGE_GREEN_CUT`, `BAND_GREEN_CUT`, tested against `LOOKS`), the head count from its radius.
Footprints are now about where people stand at street zoom (`FOOTPRINT_M`: band and camp 250 m, village 500 m, times
sqrt(people / typical)), not 600 / 900 / 1500 m. Towns and cities, grid glow cells and named Reba cities alike, are their built-up
area at 15,000 people per km² (`cityRadiusM`: Rome 100 CE ~3.1 km, not a 30 km disc) packed with roofs in a glow that runs well
beyond it; city names are a clean label above the town (count `~450k`, dim, from zoom 8) instead of "Rome / 450,000 modelled".
The legend uses the same signs (`WaySign.tsx`). Time bar: the faint population wedge, data-year ticks and the "modelled |
measured" words are gone from the track (measured years are a shade lighter, a hairline at 10,000 BCE, "· modelled" on hover;
population over time is the counter chart's job, `?chart=1`); the readout hides "sea ≈ today" (sea level shows when 5 m or more
off today) and the "data year" chip, says "estimated" only between data years, and loading is a small dot (detail on hover).

## [2026-11-21] feature | Climate-adjusted HYDE spread behind ?spread=1

The app now reads `hyde_climate_spread.py`'s adjusted images (Green Sahara, exposed shelves; regional totals kept) for
10,000–4,000 BCE when `?spread=1` is set, from `/grid/adjusted/` (a subfolder of budgie's existing grid mount, so no compose
or Caddy change). `lib/adjustedSpread.ts` owns the flag, years and words; the decoder marks `GridData.adjusted` only when the
image was read and its world total matches `HYDE_TOTALS` (else it draws HYDE's and the note says so). Units, Grid, the morph,
hover card, grounding panel and empty-view note follow; the counter note says "Adjusted spread (modelled on HYDE)", Dots says
it is not applied. Real data: world totals agree to 6e-5 every year; at 8,000 BCE the Sahara box goes 38,000 → 101,000 people
and the North Sea box 8,400 → 15,700; the -4,000 → -3,000 Sahara step is smaller with the flag (537k → 627k vs 242k → 627k).
`pnpm visual` without the flag: 7 pass, 3 (Rome grid, dots, person) fail identically on main's own build (stale baselines after
44db356's terrain-note change), so not this change. `deploy-budgie.sh` rsyncs `grid_adjusted` (never deletes); `smoke.sh` warns
while unpublished (prod: WARN). Publish after merge with `GRID_ONLY=1 scripts/deploy-budgie.sh`. Task 0007,
`docs/ops/hyde-climate-spread.md` "In the app".

## [2026-11-21] feature | Cited language expansions behind ?langs=deep (research 0007 steps 2-3)

`footstep-generator/anthropology/languages_expansions.yaml`: 33 hand-written rows. Step 2 covers historical and colonial
movements: Spanish (6 areas), Portuguese, English (4), Arabic (2) and Turkic (2). Step 3 covers deep-time expansions: Bantu (3),
Austronesian (6), Pama-Nyungan, Sino-Tibetan, Uralic, Quechua (2), Aymara, and Indo-European, Afro-Asiatic and Uto-Aztecan as
disputed rows with no area. Every source was fetched (Crossref + Europe PMC abstracts, one open full text, publisher pages): 12
rows checked, 21 `unverified` with the reason. Britannica, Te Ara, NZHistory and the NMA refuse automated fetches, so most
historical dates were read on Wikipedia only. `languages_expansions.py` validates the table and writes
`footsteps-web/public/languages/expansions.json` (6,579 bytes, 1,698 gzipped). The hover card adds "Languages spreading here:
Bantu (from about 4,000-5,000 years ago; Koile et al. 2022)" only with `?langs=deep`, only on land, never before 3050 BCE
(5 ka, enforced in the asset and again in the lookup). The atlas and the API are unchanged. Browser check
`footsteps-web/scripts/verify-language-expansions.mjs`: Mexico 1700, central Africa 1000 BCE and Anatolia 1200, plus 4000 BCE for the
floor, each with the flag on and off. Spec and plan: `docs/tasks/0008-languages-cited-expansions/`. See `docs/ops/languages.md`.

## [2026-11-21] deploy | Terrain colour pyramid published to budgie

Rebuilt `data/tiles/terrain/detail/` with `footstep-generator/terrain_tiles.py` from fresh Blue Marble 500 m
downloads (the earlier build lived only in a reaped worktree): 47,662 tiles + ref + manifest, 138.2 MB, the same
per-zoom counts as `docs/ops/terrain-images.md`. Rsynced to budgie `app/terrain/detail/` (the deploy script's
`detail/***` rule, run alone so no other data moved). Prod serves the manifest, ref and z7/z8 tiles as PNG/WebP, and
`?terrain_tiles=1` on footsteps.willhs.me draws the sharp tiles (UK 50,000 BCE z7). `scripts/smoke.sh` still printed
its "not published" warning: Cloudflare held a 404 for the bare `manifest.png` from before publishing, because the
Caddy `/terrain/*` rule gives 404s the same one-day `Cache-Control`. The app's `?v=2` URLs were unaffected. Fix
filed as Steady task 63cb97ee.

## [2026-11-21] feature | Terrain colour pyramid behind ?terrain_tiles=1

`footstep-generator/terrain_tiles.py` tiles NASA Blue Marble at 500 m into one year-independent Web Mercator pyramid
(z3–8, 47,662 tiles, 138 MB, alpha = today's land from Natural Earth 10m ramped inland). The browser recolours it per
terrain year as `photo × era ÷ ref` (`lib/terrainDetail.ts`, `layers/TerrainDetailLayer.ts`, and the close-up 3D
ground), keeping the year cross-fade and fetching no tiles on a scrub. Benchmark (tiles off vs on, matched load):
texel 64 → 2 px at zoom 8, 256 → 8 at 10, 1024 → 32 at 12; tilted zoom 10 cold 6.6 → 4.9 s; but zoom 4 waits
+0.4–0.7 s for tiles and tilted pan fps drops up to ~15 (still ≥ 94), so it ships behind `?terrain_tiles=1`.
Fine texture on past eras is today's ground, labelled imagined. Publish with `GRID_ONLY=1 scripts/deploy-budgie.sh`
(after merge). See `docs/ops/terrain-images.md` "Detail tiles", `docs/ops/terrain-bench.md`, task 0006.

## [2026-11-21] add | Screenshot regression: `pnpm visual`, ten fixed scenes compared with committed baselines

`footsteps-web/scripts/visual.mjs` opens ten fixed scenes (globe 1900; Rome 1000 BCE in Units, Grid and Dots; Nile 3000 BCE and Doggerland 10,000 BCE close-up 3D; UK 50,000 BCE empty-view note; Croatia 50,000 BCE other humans; the hover card; a selected person) in headless Chromium on the real GPU with real data, waits until each is settled (no requests, `main[data-loading]` off, the scene's own condition, three identical screenshots), and compares with `e2e/visual/*.webp` by pixelmatch (0.1 % of pixels allowed). A failure writes an expected | actual | diff sheet. New `?still=1` (`lib/still.ts`) stops the shader clock and pins the sun clock to one fixed day so pixels are stable. Elevation tiles are cached on disk (`visual-cache/`); data is found in this checkout or the primary checkout of a worktree. The static server moved out of `terrain-bench.mjs` into `scripts/static-server.mjs`. Not wired into CI: no GPU, no data in git. `docs/ops/visual-regression.md`.

## [2026-11-21] feature | A dated, shared Mega-Chad highstand behind ?pastwater=1

Research 0014's first build. `footstep-generator/past_water.py` flood-fills the Terrarium DEM at 329 m from Lake Chad (4-connected, inside a lid it must not reach): 358,873 km², against Armitage et al.'s 361,000. It writes a 646 B mask, an 8 KB freshwater-distance patch and a manifest (datum "metres above the geoid, not the year's ocean level", dates **calendar BP from 1950: 11.5–5 ka BP = -9550…-3050**, fresh water assumed, uncertainty listed) to `public/pastwater/`. One mask and one epoch function now feed the Earth picture (`terrain_image.py --pastwater`: 7 frames, full strength inside the window, nothing outside, no alpha fade), the ranker's wet exclusion and freshwater distances (`siteRanking.ts`: epoch-keyed cache, so a cell with no sea around it still re-ranks when only the epoch changes), and the close-up lake plane (`lakeVertices`: mask and DEM below 329 m, surface 329 m on the DEM's own datum, not `seaLevel`). Outside the window the scenario is inactive (geography unknown, not dry lakebed): -12000 and 0 draw and place exactly as without the flag, and the note says so.

Cell and world headcounts are untouched. A cell the lake covers has no usable spot: its groups are not drawn and counted in `Units.unresolved` (3,263 groups, 9,552 people at -6000, shown in the note), never forced into the water or dropped from the totals. A spot the lake touches at all is never a "doubtful shore spot" (a first build left 23 groups in lake pixels; real data now shows 0, by the ranker-free check in `past_water_check.py`, against 3,410 with the epoch off). Grid places nobody and says so; Dots is a static archive and says the model does not apply there. Real-data counts, bytes and screenshots in `docs/ops/past-water.md`. Flag off: nothing changes (the standard -6000 and -12000 frames regenerate byte-identical). No deployment; `deploy-budgie.sh` gained the pastwater frame rsync and the app falls back to the ordinary frame if one is missing.

## [2026-11-21] verify | Glottolog language baseline confirmed on production

Confirmed deployment of `9331154`: CI, image rollout, quick smoke and full smoke passed. The production anthropology API serves Glottolog 5.4 family counts and nearest languages for Oaxaca in 1500 and 1900 (194 languages, baseline year 1500), with no language value in 3000 BCE. The browser harness passed all five real-data scenes, including the absent line before 1500 and Atlantic-Congo at Lagos; screenshots retained with the follow-up job evidence. See `docs/ops/languages.md`.

## [2026-11-21] add | Hover card: a language line from Glottolog, a baseline for about 1500 CE (research 0007, step 1)

`footstep-generator/anthropology/languages.py` reads Glottolog 5.4 (Zenodo 24104033, CC BY 4.0, both files pinned by sha256), drops sign, pidgin, creole, artificial, post-1500 transplanted (27) and ancient written (124) languages, and adds a `languages` block to 804 of the atlas's 904 land cells: families with language counts and the 3 nearest languages within 500 km. The record serves it as `fields.languages` for eras 1500-1900 and says unknown before (nothing before 5 ka; no family colours on the globe). The left-column hover card shows "Languages recorded here (about 1500 CE): ..." from 1500, with a caveat that points are documented positions and later movement is not applied. `GET /api/anthropology` takes `&fill=0` (never calls the model; the card asks per cell as the cursor moves). D-PLACE societies carry their `glottocode` through `build.py`. Record size 641,973 -> 699,872 bytes gzipped (+9.0%). Fixed on the way: `build.py` took Seshat snapshots back to 100,000 BCE, so a rebuild differed from the committed atlas; it now reproduces it. Browser check on real data (Oaxaca 1500, 1900, 3000 BCE, 1400; Oyo 1500): `scripts/verify-languages.mjs`. Not done: colonial replacement (step 2), deep-time expansions (step 3), Seshat family normalisation. `docs/ops/languages.md`.

## [2026-11-21] feature | People's ages come from modelled life-course profiles by way of life (research 0006)

`people.ts` no longer draws every age from one rough structure. `demography_asset.py` compiles `demography.yaml` (new `sampling` block: bins, the editorial 50+ tail, a 2,000-year early-farmer window) into the validated `lib/demography.json`; `lib/farmingOnset.json` (the year crops first reach each 5° cell in the food model) is the regional transition evidence. A band uses the forager profile; a village uses early-farmer until 2,000 years after local crop onset, then agrarian (no calendar cut-off; no onset evidence: agrarian); herding camps have no researched profile and keep the old structure, labelled. Ages come from each person's own hashed stream (band by the share CDF, integer age within it, 50+ by the truncated exponential tail), so a profile change moves no position, sex or id. The adult anchor, minimum group sizes, caps and the 13/55 role cut-offs are unchanged. The person card says "Age drawn from the X scenario. Modelled age structure; individual speculative." and the grounding note no longer says "typical pre-modern population". Tests: fixed-seed repeatability, five-bin frequencies per profile over ~75,000 people, 80+ still possible, edges at 5/15/30/50, ids/coordinates/sex unchanged when the profile changes, profile choice by region and year; pytest that the committed asset matches the YAML. Browser check on real data (`scripts/verify-ages.mjs`): Kalahari 1800 forager band, Nile 1500 CE agrarian village, Levant 7000 BCE early-farmer village. `docs/ops/ages.md`. Open for Will: the herder profile, the role cut-offs, tail scale sensitivity.

## [2026-11-21] update | Pre-HYDE model: southern China split from mainland Southeast Asia (research 0009 P3)

`arrivals.yaml`: `southeast_asia_mainland` capped at 22°N (`[92, -2, 112, 22]`, still 70 ka), new `south_china` row (`[92, 22, 112, 28]`, `east_asia`'s dates, central 42 ka, ramp 8). Kunming, Guilin and Yuchanyan were in the 70 ka box although the oldest dated sites there are 34.0 and 21.5 ka. Reran `prehistory_population.py --verify`, `anthropology/deep.py`, `model_vs_evidence.py` (research 0009 charts and `results.json`, now 28 regions) and `arrival_check.py`. The three places first have people at 40,000 BCE (was 68,000); 36 of 90 images changed (68,000 to 33,000 BCE), `totals.json` byte-identical, mainland Southeast Asia south of 22°N moves only by the world rescale (+3-5%). The images are published after landing with `GRID_ONLY=1 scripts/deploy-budgie.sh`. See [research 0009](research/0009-model-vs-evidence/research.md#after-p3-southern-china-split-from-mainland-southeast-asia-2026-11-21).

## [2026-11-21] add | Close-up shelters behind ?shelters=1: dwellings from Ethnographic Atlas house codes

At street zoom (11.5+, flat map's 3D relief) `?shelters=1` draws one dwelling per household of each group in view, and dense roof clusters for glow cells and named cities, as six low-poly instanced shapes (windbreak, dome, cone, drum, gable, block) standing on the Terrarium ground height, never on water. The type is modelled: `Units.society` carries the analog society the settlement model drew each group from, and `public/dwellings.json` (15 KB, `settlements.py --dwellings`) holds its EA079/EA081/EA083 house codes; two dug types (mammoth-bone huts on the Russian Plain, Near East mud-brick) override where they cover the place, era and kind of group. Where each dwelling stands is imagined (its household's place). Hover one for "Like the X, recorded 19xx: ..." / "Imagined: ..." / "the ethnographic present is not the past"; legend and settlement note say the same. Off by default until Will reviews it on prod. `docs/ops/settlements.md` "Shelters in the close-up"; browser check `scripts/verify-shelters.mjs`.

## [2026-11-21] feature | Opt-in people figures and nearby animals

Added `?figures=1`: the newest footprint becomes an upright adult/child silhouette, with the remaining prints as its trail. The merged daily routine (`20d321b`) supplies sleep, rest, trip poses and carried equipment. Person objects, ids and picking remain unchanged, including other kinds of human.

Nearby GPU-animated animals use PHYLACINE ranges at their own cell and millennium; domestic herds require farmer/herder people and food-model availability. Counts and looks are imagined, bounded and capped. Species picking labels wild ranges and domestic spread separately. Footprints remain the default pending Will's review on prod. The real-data browser harness captures the four requested scenes, day/night, and measures street fps.

## [2026-11-21] add | Terrain benchmark: fixed camera paths with a baseline

`footsteps-web/scripts/terrain-bench.mjs` (pure parts in `terrain-bench-lib.mjs`, pinned by `lib/terrainBench.test.ts`) drives headed Chrome over 5 scenes (Alps, Nile, Doggerland, Amazon, steppe) at zoom 4 to 12, flat and tilted 3D from zoom 8, cold and warm. It reports time to detail, fps over a fixed pan, long tasks, network bytes and requests, and the colour texel in screen px, with a screenshot per variant, JSON plus a markdown table with goal checks, and `--compare old.json new.json`. No rendering changed. Baseline on main `5943d1f` (before the close-up ground-cover job): zoom 10 tilted takes 6.7 to 7.1 s cold and 1.7 to 2.2 s warm (goal 3 s / 1.5 s), 125+ fps panning (passes), longest main-thread task 164 ms (goal 50), colour texel 256 px at zoom 10 (goal 2). A first run on a busy machine (load 60 to 118) was 2 to 3 times worse, so each result records the load average and `--max-load` waits for quiet. `docs/ops/terrain-bench.md`.

## [2026-11-21] update | People follow a daily routine at street zoom (?routine=1)

Will asked for humans with a basic state and a plausible routine from anthropology. Behind `?routine=1` (off until reviewed on prod), each person at street zoom is asleep, at the hearth, playing (children), or away on a trip (gathering, hunting, fishing, fields, herding, water and wood, visiting another camp) by the local sun time. A `DayPlan` per person per hour (`lib/routine.ts`, seeded by the spot hash, tilted by way of life, role, sex and age; sleep, day length and food-getting hours from `time_use.yaml`, a test fails if they drift) reaches the footprint shader as two attributes and the sun hour as a uniform: sleepers stand still with paired feet, trip people walk a straight road at 1.2 m/s to a spot 0.2-15 km away, work a small loop there and walk back. The name tags follow people along their trips and the person card says what they are doing now, labelled imagined ("the pattern is modelled from time-use studies, this person's day is not known"). `?utc=` and `?warp=` bend the sun clock (stats panel, Day/night shading and the routine) for checking day and night. Seen on a Nile 1500 CE village, night and midday. Existing behaviour found: bands under 15 people draw no individuals at street zoom (Kalahari 1800 CE), so no forager band could be shown in the browser. `docs/ops/routine.md`.

## [2026-11-21] research | Past terrain and water sources

- Research 0014 (`docs/research/0014-past-terrain/research.md`) compares ice/GIA/regional sea level, lakes, shelf drainage and Holocene delta sources, including licences, grids, epochs, sizes, pipeline consumers and unresolved access.
- Corrects the premise: Mega-Chad is already painted, but does not feed water distances or lake exclusion. `2028734` only hides modern coastline lines.
- Recommends a shared Mega-Chad water model first; filed headless M task `eb6ee923-1664-439e-ab09-72bc149aee6c` under the close-up goal, default off behind `?pastwater=1`. No app or production data changes.

## [2026-11-21] add | Close-up 3D ground cover by biome behind `?ground=1`

The zoomed-in ground now reads as its biome instead of flat era-image colour, behind `?ground=1` (off until Will reviews it on prod). Each ground vertex carries a `Cover` from its Krapp biome, the snow line and low flat ground (`coverFor`, `lib/close3d.ts`); a deck.gl extension (`layers/groundDetail.ts`) paints it in the fragment shader: grass patches and clumps, a lumpy tree canopy for forest (sparse crowns for savanna), sand dunes and ripples, cracked ice, reed and pools on low flat ground, banded rock on steep slopes. No new download; the old plant marks stay off (`?plants=1`). Pattern size follows the pixel (a lattice never under ~3 px), so it stays visible at zoom 10-12 without shimmer. The "3D:" note says "surface imagined" and its hover text says the biome is modelled and the pattern imagined (`close3dNote`). Before/after shots for Amazon, Sahara, Mongolian steppe, Scandinavian ice and Mesopotamian marsh at zoom 10 and 12 came from the new `scripts/measure-ground.mjs`; frame rate with the flag on or off is inside the noise (mean 19.9 vs 21.6 fps at zoom 10, 15.8 vs 15.3 at zoom 12). Wet ground is a geometry rule (low and flat), since the elevation tiles carry no rivers. `docs/ops/close-up-scene.md`.

## [2026-11-20] change | Other kinds of human walk at street zoom like our own people

Will asked for footsteps and "the rest of the human things" when zoomed in. At street zoom each guessed band in view becomes its ~15 people in lavender footprints (`walkersOf`, `PeopleLayer`), with name tags and the same click card, which names their kind and says the band is a guess. "Imagine their day" sends `kindOfHuman`: the day API names the kind, drops our own head counts and recorded-forager analogies, and limits the day to what archaeology supports. The portrait is still our generic template ("not a likeness"). `docs/ops/other-humans.md` "Walkers".

## [2026-11-20] add | "No one here at this date" note for an empty view

A blurry, empty close-up (UK, 50,000 BCE) read as still loading. `lib/emptyView.ts` totals the people in cells inside the view box (pitch included, half a cell of margin, dateline-safe) and counts other-human bands; when no one of our species is there, the left column says whether the model or HYDE puts no one in view, or that the lavender sparks are another kind of human. Shown only zoomed in (≥ 4), on the flat map, once the year's data has loaded; checked 400 ms after the view settles. Checked: UK 50,000 BCE (note), Croatia 50,000 BCE (other humans only), central Africa (no note).

## [2026-11-20] change | Modern coastline lines off by default

Will saw solid lines over the UK at 50,000 BCE, zoom 7: the faint modern coastline (Natural Earth 110m, `useTerrainLayers.ts`), whose long straight segments show close in and sit inland in the Ice Age. Off now; `?coast=1` draws it. Checked at the same time: that view is fully drawn after ~10 s (no pending requests; zoom 7 is below the 3D close-up, so no elevation tiles); it looks unfinished because the era image is ~20 km per pixel and the model has no one in Britain then (hover card: "No one modelled"). The sharpness is goal 4cb72add.

## [2026-11-20] change | No floating pop-ups: the left column shows what is hovered or selected

Will: no hover modal, just the left info panel for whatever is hovered or selected. The other-human site/band card (`OtherHumansTooltip`), the dated-evidence card (`EvidenceTooltip`, `?evidence=1`) and the Dots click popup (`PopulationTooltip`, now read through `useTooltipData`) render in the left column instead of at the cursor. One at a time: a hovered site, band or mark beats the place card; over the column itself nothing is hovered, so the legend returns. `getTooltipPosition` is gone.

## [2026-11-20] change | Other kinds of human drawn like our own people

Will saw sparkling fires for our people and static triangles with name labels for Neanderthals, and asked for them not to differ in so many ways. The bands now use the people's own `FireLayer` sprite, size and flicker, thinned far out by the same people-per-fire and zoom rule (`peoplePerFire`, `fireVisibleFraction`; all bands from the groups zoom), so colour is the only difference. The shapes (▲ ■ ✦ ★) and the name labels are gone; the hover card names the species and when it was last seen. `docs/ops/other-humans.md` "Bands".

## [2026-11-20] change | Other kinds of human drawn as guessed bands, not areas

Will asked for the other humans to be drawn like the people: points, even if guessed. The hand-drawn ranges moved to `footstep-generator/other_humans/bands.yaml` with guessed numbers (Neanderthals 20,000 inside Bocquet-Appel & Degioanni's 5,000-70,000; Denisovans 10,000, Flores 500, Luzon 1,000, all said to be guesses) and a band of 15 (Skov 2022). `other_humans_bands.py` spreads the bands by the pre-HYDE habitat model inside each range, on dry land at each 1 ka step's sea level, with stable cells so bands persist (`public/other_humans/bands.json`, 97 KB). The app draws one mark per band, ▲ Neanderthals, ■ Denisovans, ✦ Flores, ★ Luzon, hoverable, thinning out band by band as a species fades. `docs/ops/other-humans.md` "Guessed bands".

## [2026-11-20] change | Hover card docked in the left column; plant marks off

Will asked to dock the hover card in the left pane and to drop the trees unless they could look much more real. The card now sits in the left column (`FootstepsViz.tsx`) in place of the legend while the cursor is on the map; over the column the card goes and the legend returns, so "About the data" stays reachable. It shrinks to fit (ground picture capped at 22vh); on a ~715 px tall window the lower rows (regional group, animals) are cut. The column's top tracks the stats panel's measured height (`--ov-stats-h`), and the settlement note is in the column's flow above the card instead of absolute. The close-up 3D plant marks (cones and blobs) are off; `?plants=1` draws them, and the 3D label reads "3D: ground measured". The cursor-anchor helpers (`cardAnchor`, `cardHeightFor`) are gone.

## [2026-11-20] change | Settlement model is now the default Units view

Will asked to make `?settlements=1` the default after the rows, panel and largest-settlement fixes. `lib/settlements.ts` `settlementsFromParams` (used by `FootstepsViz.tsx` and the grid worker) is now on unless `?settlements=0`; `?settlements=1` and `?seasons=1` still turn it on. The panel reads "Settlements · modelled" (was "Settlement experiment"). `?settlements=0` keeps the old even-groups path byte-for-byte. `docs/ops/settlements.md` "Turn it off", `scripts/verify-settlements.mjs` (baseline scene is now `settlements=0`).

## [2026-11-20] fix | Smoke retries the API check through the Watchtower restart window

The live smoke got a 502 from /api/anthropology because the API container restarts separately from the web one. scripts/smoke.sh now retries that request for ~2 minutes (curl --retry-all-errors).

## [2026-11-20] update | Groups no longer line up in rows under ?settlements=1

Will's screenshot (Italy 1000 BCE, zoom 7) showed groups in a grid. Premise checked and quantified first: `siteRanking.ts` ranked a cell's 16 spots by a score that ties or follows a smooth interpolation slope on flat inland ground (the water layer is one value per 5′ cell, the slope a 2.5′ class), and ties kept index order, so the best spot was a corner of the cell: candidates 0/3/12/15 won 65 % of first groups (25 % if even). Measured with a new `siteRegularity.ts` (nearest-neighbour spread, Clark-Evans, and a square order: how often nearest neighbours lie on the grid axes): square order 0.45 (Italy 1000 BCE) and 0.42 (Nile 1500 CE) with `?settlements=1`, against 0.13 and 0.11 for `?sites=0`. Fix, behind the flag only: candidates now cover the whole cell (middle 80 % of each stratum, was ±0.45) and the score gets a stable per-(cell, spot) factor of 1 ± 0.35 (±0.2 left the square order at 0.15-0.19). After: 0.144 and 0.139, cv 0.56 and 1.02, no rows in the screenshots flat or in 3D. Cell totals, group counts, ids and the stability of a group's spot across years are unchanged (tests). Group counts per cell stay exact on purpose: the metrics show per-cell exactness did not force a lattice once spots and noise were fixed, and varying counts would break cell totals and the morph's ids. The clustered-point-process option is written up as research 0012 follow-up 5, not built. `docs/ops/site-terrain.md` "Regularity", `scripts/verify-regularity.mjs`, `settlementRegularity.real.test.ts`.

## [2026-11-20] change | Settlement experiment panel collapses to one line

Under `?settlements=1` the "Settlement experiment · modelled" note is one line until tapped (`SettlementNote.tsx`). Expanded it is seven short plain-word lines; Pin keeps it open on later visits (localStorage, try/catch), Close folds it. Checked flat and phone width.

## [2026-11-20] fix | Capped the "largest settlement around here" figure (?settlements=1)
Central Italy 1000 BCE showed "about 36,000" on a foraging-with-a-little-farming cell. `lib/rankSize.ts` now: gives no figure unless the hovered cell is farmer or urban; uses a ~150 km block (level 4) instead of ~590 km; caps the tail at the biggest Reba city within 1,500 km that year (if above 5,000) else at a 5,000 town ceiling (`TOWN_CEILING`); never goes below the HYDE town cell under the cursor; a named city in the block still wins. The card line says what bounded it. Checked against the catalog: Italy 1000 BCE → 5,000 ceiling; Nile 1500 CE → Cairo 400,000; Mesopotamia 3000 BCE → Uruk 40,000; Rome 1 CE → Rome 800,000 (named). The cap numbers are assumptions (the ceiling is a round figure for the largest Neolithic/Bronze Age towns), not data.

## [2026-11-20] update | Farm settlement layouts by EA030 and a largest-settlement hover line (?settlements=1)

Research 0012 follow-up 4 (options A then B), behind `?settlements=1` only. A: each farming group takes the EA030 settlement pattern of the analog society it was drawn from; dispersed homesteads scatter (farthest free ranked spot), hamlets cluster (later houses 450-650 m from the first), villages and complex societies stand apart on the best ranked spots (what every group did before). Only positions change; totals, counts, ids and sizes are untouched, and the group's place depends only on the groups before it. B: the hover card gains "Largest settlement around here: about N people" from a rank-size tail over the ~590 km block (`lib/rankSize.ts`), exponent 0.6 / 0.7 / 0.8 for dispersed / hamlet / village regions, mixed by the analogs and labelled assumed and imagined; a named city or HYDE town cell in the block is a floor. The task's premise that NW Europe is a dispersed-farmstead region was false: the catalog gives it (and Rome and the Nile) only villages and complex societies, so those look as before; hamlet regions are the Sahel and SE Asia, dispersed the Amazon, Melanesia and tropical Asia. The exponents are assumptions tuned by eye to two places, not a fit. Hover-card height is now reserved per row (the new row ran off a 900 px window). Not done: street-zoom household spacing by layout; cells still cap at 4 farming groups. `docs/ops/settlements.md`, `scripts/verify-layouts.mjs`.

## [2026-11-20] update | Households and a hover-only regional group (?settlements=1)

Behind `?settlements=1` only. At street zoom a group's people now stand in households of 2-7 (mean 4.51, Binford 4.48 as cited in research 0012) round the group's ranked spot, laid out on a sunflower spiral (`layers/households.ts`, `people.ts`); age, sex, role and footwear are unchanged and person *i* never depends on group size, so the year morph's steady/leaving/entering split holds. The level above is a regional group of about 840 people (Binford 839): a block of 2^k x 2^k HYDE cells, nested and year-independent, sized to the smallest block that holds that many (`lib/regionalGroup.ts`); none is modelled where one cell already holds over 3,360 or the land is nearly empty. It is drawn only as one soft tint for the hovered or selected place (`layers/regionTint.ts`) with a hover-card line "Part of a regional group of about N people" (modelled); the legend says layout and edge are imagined. Checked in a real browser (`scripts/verify-households.mjs`): a forager band at 11,000 BCE and a 1500 CE village, flat and 3D, 110-120 fps. Deep-time sparse cells (Ohalo II, 21,000 BCE) never hold a group of 15, so no individuals appear there. See [settlements](ops/settlements.md).

## [2026-11-20] update | Modelled Ice Age people only on land sub-cells

`gridData.ts` no longer shares a 0.5° modelled block's people equally over its 36 five-minute sub-cells: it gives them only to the sub-cells that are land at `seaLevelAt(year)`, read from the baked site terrain (`hooks/landSubcells.ts`; a sub-cell is land when under half of its 2 × 2 terrain pixels are sea). Block totals are now exact (no re-rounding to encoding levels), a block that is all sea at that level keeps its people (`GridData.seaBlocks`: 1 at 21,000 BCE). At 21,000 BCE people on wholly-sea sub-cells go 70,606 → 302, cells 1,175,040 → 1,156,314, the world total moves 0.03 % (3,703,509 → 3,702,465) as the old rounding goes; with `?settlements=1` groups in the sea there go 867 → 38. App-side only: `prehistory_population.py`, the images and `totals.json` are untouched, nothing to republish. The terrain image is now fetched for every modelled year. Checked in the browser at 21,000 BCE on Doggerland, the Sunda shelf and the Bay of Biscay coast. See [prehistory population](ops/prehistory-population.md) and [site terrain](ops/site-terrain.md).

## [2026-11-19] update | Ranked, stable group spots on land near water (?settlements=1)

`?settlements=1` now puts group *k* of a cell at the cell's *k*-th ranked spot (16 candidates: flat ground x near fresh water x near the year's coast, never in the sea or a lake at that year's sea level) instead of a seeded random point; the default Units path is unchanged and `?sites=0` keeps the old positions. Baked `footsteps-web/public/sites/site_terrain.webp` (2.4 MB, 2.5' grid, Terrarium z6 + Natural Earth land and lakes) with `footstep-generator/site_terrain.py`; the ranker is `layers/siteRanking.ts`, cached by cell id in the grid worker. Measured first on the real data: 42,738 of 2.6 M groups were in the sea in 1900 CE (46,746 by Natural Earth's polygons); now 13,924 (10,508 by the polygons), not zero: the coast is only known to 4.6 km and about 3,970 cells have no surely dry spot; the modelled 21,000 BCE image puts 17,862 sub-cells' people in the sea, which a placement change cannot fix. First year load costs about 17 s more in the worker, later years under 1 s. See [site terrain](ops/site-terrain.md).

## [2026-11-19] update | Published the Hokkaido/Ryukyu prehistory rerun to budgie
Regenerated the 90 modelled-population images (all matched the research 0013 manifest) and rsynced them to budgie; only `humans_-36000.webp` to `humans_-26000.webp` changed. Origin and public bytes match. No Cloudflare purge issued (no credentials). See [research 0013](research/0013-arrivals-deep-past-source-check/research.md#rerun-2026-11-19).

## [2026-11-19] update | Prehistory model rerun for Hokkaido 38 -> 30 ka

Reran `prehistory_population.py --verify`, `anthropology/deep.py` (full), `model_vs_evidence.py` and `arrival_check.py` against `arrivals.yaml` at `7e31399`. Hokkaido is empty until 28,000 BCE (was 36,000); 11 of 90 images changed (36,000 to 26,000 BCE), the other 79 are byte-identical; world totals and `totals.json` unchanged; the Ryukyu 38 -> 36 ka edit from the same commit also shows. The atlas `deep` cells were refreshed (only `people` changed). The images still need publishing from `main`. See [research 0013](research/0013-arrivals-deep-past-source-check/research.md#rerun-2026-11-19).

## [2026-11-19] update | Baked a river and lake distance layer for placing groups

`footstep-generator/water_distance.py` turns Natural Earth 10m rivers, lake centerlines and lakes (v5.1.2, pinned sha256, public domain; saline lakes left out) into one
year-independent lossless WebP: great-circle distance from each HYDE 5′ cell to the nearest fresh water, 8-bit on a square-root scale (31 m steps near water, 2,000 km at the top,
code 0 = water in the cell). 5′ not 2.5′: 872 KB against 2.47 MB. Committed at `footsteps-web/public/water/` with a JSON sidecar, so no deploy-script or compose change; Caddy
caches `/water/*` like `/ground/*`. The distance is a numpy jump flood ranked by haversine; two rounds match brute force on 4,000 sampled cells. HydroRIVERS not used (agreement unread).
Present-day courses only: the Green Sahara is a documented caveat with an `--extra-water` hook, nothing palaeo invented. No app code reads it yet (research 0012 part 2).
See `docs/ops/water-distance.md`.

## [2026-11-19] update | Checked the memory-only entries in arrivals.yaml and deep_past.yaml

Looked up every `verification: memory` entry (15 arrival regions, 8 habitat rules, 31 technocomplexes, the biome-prey block).
None is left as `memory`: each is `checked` (DOIs in `source`, all 141 DOIs resolve in Crossref) or `could_not_verify` with a reason,
and a `could_not_verify:` sentence lists the details no paper was found for; the atlas passes it into each field's note. Fixed
wrong citations and values (Burney/Dewar Madagascar, Kostenki, Tolbor, Bourgeon, Chusang, Japan dates, Lapita, Tallavaara's
"ka" that were people, Cueva de los Aviones 50 ka not 115, Mezhirich 18 ka not 15, the eyed-needle "first", the Fort Rock sandals
mis-placed at Paisley). **Hokkaido's arrival moved 38 → 30 ka** (Nakazawa 2017); with Madagascar, Caribbean and Pacific changes
(after the model window) it is listed in `docs/research/0013-arrivals-deep-past-source-check` as a population-model rerun follow-up; the
model was not rerun. `deep.py --tables-only` refreshes the committed atlas's table sections without the model data.

## [2026-11-19] update | Food table: recalled dates looked up, 56 of 531 claims checked

Every origin and every other dated claim in `footstep-generator/food/` was looked up (Crossref and Europe PMC abstracts, a research agent for pages the abstracts missed). 56 claims are now `checked` (was 19), each with a DOI or URL in its `source`; the 8 origins and 35 other dated claims that could not be confirmed carry `unverified`, the reason; fronts and historic dates keep a default reason (`model.NOT_VERIFIED_DEFAULT`). Two tests enforce this, so a recalled figure cannot pass as a checked one. The forager table is marked could-not-verify (books). Wrong values fixed, several moving the first-appearance era: potato 8.0 → 5.0 ka (no directly dated find is older than ~5.4 ka), cassava in Mesoamerica 4.6 → 6.5 (4600 BC misread as 4.6 ka), broomcorn millet origin 8.7 → 10.0 and Europe 6.0 → 3.6, common bean in the Andes 2.5 → 5.0, sorghum 4.5 → 5.0, donkey 6.0 → 7.0, water buffalo (Yangtze 7.0 ka removed; Indus 4.5, SE Asia 3.0), guinea pig 6.0 → 5.0, soybean in Japan 5.0, wheat in China split (lower Yellow River 4.6, Gansu 3.9), dingo 3.35, dromedary 3.0, Ganges rice demoted from a second origin to a spread. Several citations were wrong (Kwak 2009 is Crop Science, Kaplan & Lynch 1999 is Economic Botany, Lee 2011 is PLoS ONE, Balme 2018 is Scientific Reports, Hather & Kirch is Mangaia). The hover row now says "checked" / "not verified" instead of "checked summary" / "recalled". `food.json.gz` and the web export were rebuilt in the job workspace but are git-ignored: publish with `GRID_ONLY=1 scripts/deploy-budgie.sh` from the home network. Details: `docs/ops/food.md`, "Verification pass".

## [2026-11-19] update | Checked the recalled sources in the footwear and other-humans tables

Looked up every citation written from memory. `lib/footwear.ts`: the ~40,000-year footwear start is Tianyuan 1
(Trinkaus & Shang 2008), not Trinkaus 2005, which finds footwear frequent only by ~30–26 ka in western Eurasia; Fort Rock
sandals (10,500–9,300 cal BP, Connolly & Cannon 1999), Areni-1 (3627–3377 cal BC, Pinhasi 2010) and Otzi (~3300 BC) confirmed;
Han stitched shoes and a separate heel could not be verified, so neither is claimed. `lib/otherHumans.ts`: each of the 24 sites
and four species now has a DOI and is either checked or says why it could not be (`couldNotVerify`, shown in the tooltip);
fixed ranges for 12 sites, two wrong coordinates (Mandrin, Teshik-Tash), the Chagyrskaya head-count, the Kebara hyoid
claim and the "Welker 2024" Baishiya citation (Xia et al. 2024; also in `arrivals.yaml`). Tests now fail on an unexplained
unchecked entry and when the end dates drift from `arrivals.yaml`. See `docs/ops/other-humans.md`.

## [2026-11-19] feature | Marauder's Map name tags beside walking people

At the closest zoom (from ~16.6, full at 17.4, flat map) each of up to 150 people nearest the view centre gets a small warm tag
"role, age" beside their newest footprint, e.g. "potter, 34", fading in with zoom. Imagined, like the people. Tags skip overlaps
in screen space, prefer people tagged last time (no flicker), and in the tilted close-up 3D view drop tags the perspective would draw
too small to read. To follow a walker, `lib/gait.ts` ports the shader's footprint gait to TS (pinned by `lib/gait.test.ts`; the two
carry a "keep in sync" comment). GPU `sin` hashes differ between cards, so the per-person hash is now computed in TS
(`Person.gait`, `gaitSeed`) and read by the shader as an attribute; people's walks changed pattern once but are as stable as before.
Tag positions update every 200 ms as data only (no layer rebuild). `?tags=0` turns them off. Checked in the browser: flat and 3D
village (1500 CE, Nile delta), a 14,000 BCE band; ~140 fps with and without tags. See `footsteps-web/AGENTS.md`.

## [2026-11-19] research | Better human groups: placement, nesting, hierarchy, polities

Research note `docs/research/0012-group-structure/research.md` (no app code). Groups in a cell are not "evenly spread": `settlementUnits.ts` clumps them at two random anchors
per cell and neither builder tests land or water. Only sub-cell data (Terrarium slope, distance to water, the year's coast) can move a group, since HYDE, biome and climate are
cell-sized or coarser and cell totals are fixed. Recommended first build: a ranked, year-independent site list per cell (group k sits at site k, so scrubbing and ids stay
stable) behind `?settlements=1`, plus a baked river-distance image. Nesting uses Hamilton et al. 2007 Table 1 (4.5 / 15.6 / 53.7 / 165 / 839, ratio about 3.8) and shows one extra
level at a time. Polities: no borders (vision), at most a baked hover-card name from Cliopatria (CC BY 4.0, verified). Four follow-up tasks outlined; unresolved licences listed.

## [2026-11-18] feature | People as walking footprints

Zoomed in to individual people, each one is now a pair of footprints instead of a dot, inspired by the Marauder's Map
(`docs/philosophy/design-philosophy.md`). On the real clock a person walks (a new print every ~0.7 m step, the older
prints fading as the next foot lands) or stands with both feet together; about three in ten walk a lot, the rest
mostly stand and take a few steps now and then. The prints lie on the ground (tilt with the close-up 3D view) and draw
over its raised ground. Far out a walker steps almost on the spot; the stride shows only when zoomed right in, because
positions stay real-time and real-size. Footwear is imagined per person from era, latitude and way of life
(`lib/footwear.ts`, recalled sources): barefoot before ~40,000 years ago and for small children, hide wraps in cold
country, sandals for warm-country farmers after Fort Rock (~10,500 years ago), stitched shoes with a heel for Eurasian
villagers from 1 CE. Four print shapes (`layers/people.ts`); the person card names it.

## [2026-11-18] feature | Other kinds of human on the map

Neanderthals, Denisovans, *H. floresiensis* and *H. luzonensis* are drawn before ~30,000 BCE: approximate lavender ranges,
24 key dated sites with tooltips (find, age, source, "recalled" flag) and names with "last seen about N years ago", fading
out between each species' earliest and latest last dates (`lib/otherHumans.ts`, `hooks/useOtherHumansLayer.ts`,
`overlays/OtherHumansTooltip.tsx`). On by default with a View panel switch; `?humans=0` starts it off. The legend says the
ranges are approximate whenever they show. `TextLayer` drew nothing because deck.gl's CJS build wrapped `@mapbox/tiny-sdf`
wrongly; a webpack alias to `lib/shims/tinySdf.cjs` fixes it (and the `?settlements=1` city names). See `docs/ops/other-humans.md`.

## [2026-11-15] fix | React hydration error #418 on `?mode=` deep links

Reproduced first: in `next dev` and a production build a plain load was already clean (the task's
"every scene" was too broad), but any deep link with `?mode=` threw "Hydration failed" / React
error #418. Cause: `FootstepsViz` read `window.location.search` and the view-mode cookie inside
`useState` initialisers (`renderMode`, `debugModes`, `hoverCard`, `is3DMode`), so the first client
render differed from the static HTML. The "About the data" fold and `TerrainNote` were not at fault
(the fold already applied its stored state after mount). All four now start at the server's values
and take the URL/cookie value in the mount effect; the 3D cookie is written from the toggle handler
instead of an effect (which would have overwritten the cookie before it was read). The verify
scripts (`verify-prehistory-arrivals`, `-dna-evidence`, `-sun-seasons`, `-terrain`) no longer filter
hydration errors. Both `verify-prehistory-arrivals.mjs` and `verify-settlements.mjs` exit 0 against
`next dev` and a production build.

## [2026-11-15] feature | Evidence code reads arrivals.yaml; per-region arrival-date check

`footstep-generator/evidence/regions.py` no longer carries its own 11 coarse boxes: it loads `prehistory/arrivals.yaml` (27
regions) and assigns points by the model's rule (first box holding the point, else the nearest), so p3k14c, AADR, both reports
and `model_vs_evidence.py` share one region list. `tests/test_evidence.py` pins the region set, order, boxes and arrival dates to the
yaml and the assignment to `prehistory_population.assign_regions`. Continent no longer places anything (the `other` bucket is gone;
the AADR export's `rg` ids on disk are from the old boxes until it is rebuilt, and nothing reads them).

New `evidence/arrival_check.py` (+ `tests/test_arrival_check.py`): per region, modelled central/early/late arrival against the earliest
p3k14c date (any material and charcoal) and the earliest direct-dated AADR sapiens sample, flagging evidence older than `early`.
Result in research 0010: AADR never predates the early bound; seven regions are flagged by p3k14c only, mostly non-human or
unattributed old dates and over-wide boxes, with one real model gap (a Panama site at 10.6 ka falls in `pacific_remote` because of the
`central_america`/`south_america` box edges). The raw p3k14c dates were not on the machine, so that half reads research 0009's
`results.json` (same boxes and filter). No change to `arrivals.yaml` values or the model.

## [2026-11-15] chore | Publish ancient-DNA evidence data

The feature already landed in `9294765`. Copied the existing 381,520-byte AADR export
from the implementation workspace into the main checkout's `data/evidence/` and
`footsteps-web/public/evidence/`, then published with
`GRID_ONLY=1 bash /Users/will/projects/deep-footsteps/scripts/deploy-budgie.sh`.
The public `/evidence/aadr_samples.json.gz` matches the built file byte for byte
(SHA-256 `c71555b4b73fd3a1a4c164b1a38cd551c2f7f9d0f80fefbb765af3ee58360e3b`).
No data files are committed. Rebuild from the repository root with:

```bash
poetry run python footstep-generator/evidence/aadr.py fetch
poetry run python footstep-generator/evidence/aadr.py build
mkdir -p footsteps-web/public/evidence
cp data/evidence/aadr_samples.json.gz footsteps-web/public/evidence/
GRID_ONLY=1 bash scripts/deploy-budgie.sh
```

## [2026-11-15] add | Ancient-DNA evidence marks

Behind `?evidence=1`, AADR individuals appear as cyan diamonds beside the blue
radiocarbon circles. Both datasets use the same range fade and spatial bins,
but load independently. DNA hover identifies measured evidence, place, date range,
hominin (including the Neanderthal–Denisovan hybrid), publication and dating/location
caveats. The default view does not request AADR. Data remains gitignored; build and
copy commands are in `footstep-generator/evidence/README.md`.

Verified real-data Europe screenshots at 40,000 BCE and 3,000 BCE, plus modern-human
and Neanderthal hover at 40,000 BCE and the default Units view. Dots was explicitly
excluded by the operator because no local PMTiles are available. Added mark-logic
and tooltip tests and a repeatable browser verification script.

## [2026-11-15] fix | Publish the opt-in food lookup

The row, lazy loader, wording tests, browser verifier, and data sync already landed in
8e5b01a. This follow-up builds the ignored data, copies it into the main checkout,
and publishes it from the job workspace with `GRID_ONLY=1`. Initial public fetch
returned HTTP 404 despite successful sync: Compose omitted the food directory.
Add the read-only `/srv/app/food` mount, matching fauna and habitat, and apply the
Compose file to budgie's web service.

Exact commands from the job checkout (habitat inputs remain in the main checkout):

```bash
FOOTSTEPS_DATA=/Users/will/projects/deep-footsteps/data poetry run python footstep-generator/food/build.py --out data/food
poetry run python footstep-generator/food/export_web.py --input data/food/food.json.gz
mkdir -p /Users/will/projects/deep-footsteps/data/food /Users/will/projects/deep-footsteps/footsteps-web/public/food
cp data/food/food.json.gz /Users/will/projects/deep-footsteps/data/food/food.json.gz
cp footsteps-web/public/food/food.json /Users/will/projects/deep-footsteps/footsteps-web/public/food/food.json
ln -s /Users/will/projects/deep-footsteps/data/tiles data/tiles
GRID_ONLY=1 scripts/deploy-budgie.sh
rsync -az deploy/budgie/docker-compose.yml will@budgie:projects/deep-footsteps/deploy/budgie/
ssh -o BatchMode=yes will@budgie 'cd projects/deep-footsteps/deploy/budgie && docker compose up -d --no-deps web'
```

The tiles symlink is only needed in a fresh job checkout; all outputs stay ignored.
No application source or UI changes are needed for this follow-up.

## [2026-11-15] update | Opt-in food hover row

Added `?food=1` with lazy loading, up to four possible foods, individual confidence
and recalled/checked-summary labels, and biome-only forager foods before HYDE.
Updated the food runbook and agent rules with export and after-merge publishing
commands. The exporter keeps raw claims out of the web payload; deployment preserves
server food files. Availability is used rather than HYDE's sparse early farming
mask, with an explicit warning that this is not a measured diet. Default card
wording and network requests are unchanged (browser evidence).

## [2026-11-15] update | People fade between data years; kind changes already cross-faded

Checked "marks pop when a cell's way of life changes between data years": the continuous-time Units morph (`unitMorph.ts`) already handles it. A kind change gives different mark ids (kind slot is in the id), so the old kind fades out and the new one fades in over the year fraction, the glow/village urban threshold included. Browser frame diffs at world, Europe and zoom 9 (6000 BCE to 1900) show no step at data-year boundaries. Population totals are untouched (1300 CE still 468M).

The one hard switch left was the street-level people layer (zoom 11.5+): it swapped the `fromPeople` set for the `people` set at year fraction 0.5. `peopleForMorph` (`layers/people.ts`) now splits the people into steady, leaving and entering sets (person i never depends on the group's size, so a group that grows keeps the people it had), drawn as three `PeopleLayer`s whose opacity follows the fraction (`hooks/useGridLayer.ts`). Evidence: the job workspace `evidence/` folder (not committed). Separate, pre-existing: in the tilted 3D close-up at zoom 13 no people draw at all (same on eeecb90).

## [2026-11-15] create | Live day/night and seasonal settlement scenarios

Added an off-by-default day/night control with live mean-solar shading across map,
globe and close-up terrain, sharing its instant with a latitude-aware sun clock.
`?seasons=1` enables modelled June/December gathering and herder pasture scenarios
using settlement mobility, conserving cell populations. See
[settlement operations](ops/settlements.md) for limits and the repeatable browser check.

## [2026-11-15] fix | 3D close-up: no inland beaches or speck pools

Ground within 6 m of sea level was painted as beach everywhere, so inland valley floors showed pale sand patches, and
single DEM cells below sea level showed as tiny pools. Now only below-sea patches that reach the tile edge or cover 60+
vertices are open water (`openWater` in `lib/close3d.ts`); sand needs open water within two vertices; inland dips keep
their height, colour and trees.

## [2026-11-15] add | Post-deploy smoke check with automatic rollback

A bad image no longer stays live. After Watchtower rolls out a push, `deploy-budgie.yml` runs `scripts/smoke.sh --quick`
(app HTML, `/api/anthropology` returns an atlas record, one PMTiles archive, one grid/terrain/habitat image; ~15 s).
Pass: both images are tagged `:good` in GHCR. Fail: the `rollback` job moves `:latest` back to the digest pinned before
the deploy (`scripts/image-pins.sh`), Watchtower restores the old containers and never re-pulls the bad tag, the job
confirms `/version.txt` changed and the quick smoke passes, and `notify-medic` pages as before (the run is red). The full
smoke (every year's data) is its own `data` job: a data gap pages medic but does not roll back, because the old image
would not fix it. CI cannot reach budgie, so the rollback is a registry retag rather than an SSH. Rehearsed with
`scripts/rollback-drill.sh` on a local registry (good + bad image, dry run, real rollback, repeat run, missing digest);
the live path itself was not forced against prod. Runbook: README "Rolling back".

## [2026-11-14] update | Close-up 3D on by default

The tilted 3D landscape now shows for everyone from zoom 8 on the flat map; `?close3d=0` keeps it flat. The info
panel says "3D: ground measured, plants imagined" while it is on (the earlier top-centre note collided with the panels).

## [2026-11-14] add | Close-up 3D prototype (?close3d=1)

Zoomed in on the flat map, the camera tilts and the ground becomes a 3D landscape (`lib/close3d.ts`,
`layers/Close3DLayer.ts`): Terrarium relief (×1.6), water flat at the year's sea level, the era image's colour with a
baked hillshade, sand on the shore, rock on steep slopes and snow above a lapse-rate snow line, and low-poly plants by
Krapp biome (dense forest, scattered savanna trees, bare desert). Checked: Kilimanjaro at 8,000 BCE (summit snow,
montane forest on the wet side), Kent at 12,000 BCE (dry Channel), Corsica–Sardinia joined at 18,000 BCE, the Hoggar.
Not yet: people sit at z = 0 (drawn on top), no sky or haze, globe mode unaffected. Behind a flag until it looks right.

## [2026-11-14] update | Push to main deploys the app

Green CI on `main` now builds `ghcr.io/willhs/footsteps-web` (static export baked into Caddy, `deploy/budgie/web/Dockerfile`)
and `ghcr.io/willhs/footsteps-api` (`.github/workflows/deploy-budgie.yml`). Watchtower on budgie pulls them, and the
workflow waits for `/version.txt` to show the commit, smoke-tests prod and pages Medic on failure. Data and PMTiles stay
on budgie (mounted over `/srv/app/<folder>`) and are still published with `scripts/deploy-budgie.sh`, which no longer builds
the app. CI had been red on main since raw sea-level data went missing on the runner; that test now skips without it.

## [2026-11-14] update | People keep real-time pace; local sun time when zoomed in

Bands and camps no longer drift around their spot (`unitMorphVertex.ts`): the old drift moved them ~1.5 km every ~20 s.
Close in (`layers/people.ts`) most people stay put with a small shuffle and about one in four walks a loop of up to ~25 m
at ~1 m/s. From zoom 7 the info panel shows the local sun time at the map centre right now (`lib/sunTime.ts`), since the
close-up view runs on today's clock. Day/night lighting is still a separate idea.

## [2026-11-14] update | Fewer fires when there were fewer people

The far-out firelight used ~150,000 marks every year, so 50,000 BCE (~1 M people, ~7 per fire) looked as full as
1900 (~1.6 B, ~10,000 per fire). `fireBudget` in `layers/FireLayer.ts` now scales the marks by the square root of the
world total (full budget at 1.6 B): ~3,800 marks of ~260 people at 1 M, ~8,000 at 10,000 BCE. The deep past reads thin
and 1900 bunches around Lake Victoria, the highlands and coasts. Units (closer in) were already one mark per band or village.

## [2026-11-14] update | Publish corrected prehistory arrival images

Copied the 90 regenerated images from the arrival-fix worktree into main and deployed
the app, data and dependent anthropology API to budgie. Refreshed those exact image
URLs in Cloudflare; all 90 public image hashes match the regeneration manifest.
Documented the worktree-copy and cache-refresh steps in the
[prehistory operations reference](ops/prehistory-population.md#run). Live browser
arrival assertions passed; its final console gate reports the existing React `#418`
deep-link hydration errors.

## [2026-11-14] add | Sharp past coastlines when zoomed in

`TerrainReliefLayer.ts` redraws land and sea near the coast from the elevation tiles at the year's sea level, from zoom 5.
Ice-age Corsica–Sardinia and Bass Strait now have crisp shores instead of the 20 km image blur. Guards and limits:
[terrain images](ops/terrain-images.md#high-zoom-relief-2026-11-14).

## [2026-11-14] fix | People stay visible close in; time bar scrub you can see; softer way-of-life colours

- Cells under 15 people now hold one whole band/camp/village with probability people ÷ group size (seeded per cell) instead
  of nothing. Firelight fades out over zoom 4.6–5.4, so thin forager land (most land before farming, and nearly every
  modelled pre-HYDE cell, split 36 ways from 0.5°) went blank from zoom ~5.5. `layers/units.ts`.
- Time bar drag: the needle stays under the finger on the bar; sliding up off the bar while dragging gives ¼ then 1/16
  speed, with a label. Replaces the speed-sensitive gain, whose hidden mode felt random. `lib/timeScale.ts`.
- Way-of-life colours back to one warm firelight family (cities stay cyan); kind of mark and the panel carry the way of life.

## [2026-11-14] add | "Imagine their day" grounded in the nearest recorded societies and measured hours

`day_api.py` now puts the 3 nearest D-PLACE societies ("like the !Kung (recorded 1950s)") and measured adult hours (`time_use.yaml`, foraging and
farming only) in the prompt, asks the model to cite them in `grounded_in`, and holds the facts under a token budget. The ranking moved to
`deploy/budgie/api/analogs.py` (re-exported by `ethnography.py`) and `ethnography.json.gz` moved beside it. No work is assigned by sex. Needs
`API_ONLY=1 scripts/deploy-budgie.sh`. See [ethnography](ops/ethnography.md#in-the-day-prompt).

## [2026-11-14] add | Ethnographic "nearest known analog" (D-PLACE)

`footstep-generator/anthropology/ethnography.py`: Ethnographic Atlas + SCCS + Binford + TEOW biome + ecoClimate merged by `xd_id` into 1,404
societies with 25 variables (`ethnography.json.gz`, 0.2 MB, committed), and `nearest_analogs` (3 most similar societies for a place, year and
way of life; score from subsistence, distance, temperature, precipitation, biome). Licence is CC BY-NC, not CC BY as the task said. Extends the
existing atlas (shares its zip reader and way-of-life rule) rather than duplicating it; not wired into the app or API. Method, limits and three
sanity checks: [ethnography](ops/ethnography.md); which constants it grounds: [human-constants](philosophy/human-constants.md#what-d-place-can-ground).

## [2026-11-14] add | Units by way of life (HYDE land use read by the app)

The client now loads `landuse_{year}.png` beside `humans_{year}.webp` and classes each populated 5′ cell
(`footsteps-web/lib/waysOfLife.ts`): people >= 40,000 urban; cropland >= 2% of the cell farmer; grazing >= 10%
herder; else forager, except a cell with >= 600 people is settled (farmer). Kind of group follows: bands (30),
villages (300), new herding camps (60), city glow; colour follows too, in the far-out firelight and the legend.
Share of the world's people by class under that rule (measured from the images, `grid_image.py` encoding):

| year | forager | farmer | herder | urban |
|---|---|---|---|---|
| 10,000 BCE | 98.0% | 2.0% | 0% | 0% |
| 5000 BCE | 90.5% | 9.2% | 0.3% | 0% |
| 1000 BCE | 33.4% | 64.4% | 2.1% | 0.1% |
| 1 CE | 17.7% | 79.8% | 2.3% | 0.2% |
| 1000 CE | 16.3% | 78.8% | 4.8% | 0.1% |
| 1900 CE | 2.0% | 83.0% | 3.0% | 12.0% |

The 2% farmers at 10,000 BCE are 37 cells over the density floor, not cropland (HYDE land use is all zero then).
Thresholds are coarse display choices, not findings; HYDE's cropland is itself a model. The hover card's
`wayOfLife` (0.5° cell, 5% crop) still has its own thresholds and can disagree with a 5′ mark. Years before HYDE
have no land use, so everyone is drawn as a forager.

## [2026-11-14] add | Food over time (crop and livestock domestication and spread)

`footstep-generator/food/`: a cited table of 19 crops and 15 domestic animals (domestication centres, first dates, 529
dated spread claims in 88 named boxes, the Columbian exchange), pooled with HYDE land use and the Krapp biome (from the habitat
tiles) into `data/food/food.json.gz` (35 KB, gitignored): for each 5 degree cell and HYDE era, which domesticates were
present, whether HYDE sees farming, and forager staples by biome. 328 of 529 claims are low-confidence front estimates
and only 19 were confirmed even against a web summary. Not wired into the app. Method and limits: [food](ops/food.md);
findings and how the hover card or a "what's on the plate" view could use it: [research 0008](research/0008-food-over-time/research.md).
## [2026-11-14] add | HYDE people adjusted for the climate then (not wired into the app)

`footstep-generator/hyde_climate_spread.py`: moves HYDE 3.5 people within ten macro-regions by habitable capacity then vs
1950 (reusing the pre-HYDE capacity model, plus the terrain's Green Sahara), keeping each region's total. 10,000-4,000 BCE,
`data/tiles/grid_adjusted/`. Sahara 8% -> 22% of Africa's people from 8,000 BCE; the North Sea floor, Sundaland and the Sahul
shelf gain people. Radiocarbon check: 28-47% of dated African sites are in the Sahara box then. Strength 1.0 is a choice.
Method and limits: [hyde-climate-spread](ops/hyde-climate-spread.md). `terrain_image.sahara_extent` and
`Model.climate_npp/adjust_npp` were factored out for it (no behaviour change).

## [2026-11-14] update | High-zoom terrain relief

Era colours now carry a cached Terrarium hillshade overlay from zoom 5, including
exposed shelves, plus illustrative surface grain. Source credits, colour-mask
limits and the real-GPU verification command are in [terrain images](ops/terrain-images.md).

## [2026-11-14] add | Large-animal ranges over time (fauna dataset)

`footstep-generator/fauna/`: PHYLACINE 1.2.1 present-natural ranges (CC0, not CC BY as the task said) for 329 land
mammals (>= 44 kg plus 14 key smaller ones), a cited extinction/extirpation table, and a land-ice mask, exported as
`data/fauna/fauna.json.gz` (122 KB, gitignored): species per 1 degree cell for each 1 ka step, 100,000 BCE to 1900.
Only 21 of 157 prehistorically extinct species have a species-level date; the rest take a regional window (tagged
`regional`). Not wired into the app. Method and limits: [fauna](ops/fauna.md).

## [2026-11-09] update | Halve first-load bytes

Default view (Units, 1000 BC), cold cache, Chromium, gzip like Caddy
(`footsteps-web/scripts/measure-first-load.mjs`):

| | before | after |
| --- | --- | --- |
| first paint (HTML+JS+CSS+first image) | 3,390,837 B | 1,602,224 B (47%) |
| settled, incl. both neighbour-year prefetches | 9,135,148 B | 3,963,663 B (43%) |
| population image, 1000 BC | 2,855,783 B | 1,145,942 B |
| JS | 473,136 B | 444,761 B |

- Population images are now `humans_{year}.webp`: lossless WebP of a 1023-level
  log scale (was 16-bit PNG). Lossless WebP of the old pixels only reached ~75%
  (year 0: 2.17 MB); the 16-bit low byte was noise, so levels were coarsened
  instead. Every cell is within ±0.76% of HYDE and decoded year totals within
  1.3×10⁻⁴ (worst: 10,000 BCE; most years under 3×10⁻⁵). Populated cells are
  unchanged. Screenshots differ in 0.03% of pixels; Units dot count moved
  2,019,963 → 2,021,566 (+0.08%). Chromium and Firefox decode every checked file
  identically to Pillow (`scripts/verify-webp-decode.mjs`).
- Dots-only code (PMTiles, MVT loader, tile-metrics worker) loads on first use of
  Dots mode (~28 kB gz out of the default bundle).
- Not done: tiling by view and cropping polar rows. Rows 0–128 are already empty and
  compress to nothing (cropped WebP was 0.1% smaller), and Units/morphing needs the
  whole world, so tiles would add requests without saving bytes.
- Caddy now sends a one-day `Cache-Control` for `/grid/`.

## [2026-11-09] update | Blend decoded grid years

Units and Grid now retain the displayed snapshot during loads and blend prepared
years over 300 ms. A Web Worker decodes, seeds and prepares binary rendering
attributes for neighbouring years in advance; the cache
retains five snapshots. An interrupted blend finishes before taking the latest
decoded request, keeping two GPU datasets and continuous brightness. GPU uploads
are staged in hidden chunks before a fade starts. Units draws a single union of
stable unit IDs, interpolating colours/radii on the GPU and keeping persistent
bands at full brightness. See the
[usage and verification instructions](../README.md#verification).

## 2026-11-24 — Featured 3D figure, zoom with tilt, sky draw distance

- `?avatar=3d`: the featured card's figure no longer turns back into the drawing after a zoom (the rebuild reused a canvas whose WebGL context had been shut down; now a fresh canvas, and the same person keeps the same object).
- Close-up: zooming keeps the spot under the cursor put while the map tilts (`views/tiltController.ts`), so you can zoom straight onto a group.
- `?sky=1`: the ground is drawn to 5 camera distances, not 10 (`farMultiplier`): ~20% fewer elevation tiles, 53 → 59 fps panning at zoom 12. Frame rate at Retina size (1728 × 1080 @2x, prod, settled): default 45-60 fps at zoom 10-15 with or without the close-up; `?trees=1` and `?fields=1` are the costly flags (18-19 fps at zoom 12 with the sky); a view still building its tiles runs far slower than a settled one.
- `?trees=1` and `?fields=1` made cheaper. Trees: the distance thinning and household clearings now run on the GPU, so a tile's tree buffers are built once instead of on every camera move (that rebuild was ~3 s of CPU in a 4 s pan). Fields: a tile re-drapes only when its own fields change, and far tiles where a field is about a pixel are not draped. Sky + trees + fields at zoom 12, prod vs new back to back (a game was using the GPU, so both are low): 17-18 vs 26-45 fps, median frame 50 → 17 ms. Screenshots of trees at zoom 14 and fields at 12.5 match prod.
- Close-up zoom glides the group you point at to the middle: on the tilted map a group aimed at near the horizon stayed there, edge-on, however far you zoomed. Zooming in now moves the point halfway to the screen's middle per level, and the point is where the cursor meets the 3D ground, not sea level (which lay ~7 km beyond the group at Rome, zoom 11.5 with sky). Checked in headless Chromium through deck's own viewport: 3 wheel steps (11.5 → 13.4) put the aimed point at (771, 401) against the expected (770, 407), with and without `?sky=1`. Over mountains with sky the camera lift still jumps the view between steps (pre-existing).
- `?sky=1`: the view no longer jumps over mountains. The camera lift was worked out again for every new centre and zoom, which moved the camera; now a view the map moved keeps its lift, and once the map has been still for 0.9 s the view is re-described with its target on the ground in view without moving the camera (`views/liftAnchor.ts`). Checked in headless Chromium through deck's viewport, the Alps at zoom 11.5-13.4: a village aimed at glides (868, 347) → (809, 384) → (771, 408) and stays at (771, 407) after the re-anchor (lift 4.8 → 5.9 km, zoom 13.4 → 14.7); a 200 px drag moves the grabbed point steadily and it stays put on release and re-anchor. Before, the same scroll threw it 50-250 px up and down.
- Features menu in the map controls: every opt-in feature (sky, tilt, trees, fields, shelters, smoke, ground, weather, plants, figures, routine, 3D person, seasons, ice, past water, spread, dated sites, sharper terrain, food, languages, tour, chart) plus other humans as checkboxes, remembered in this browser. A head script writes the choices into the URL before anything reads it, so no feature changed how it reads its flag. Checked in headless Chromium: turning on sky and trees and reloading kept the place and year and showed "trees and light imagined"; a bare URL came back with them; other humans switched off at once and stayed off.
- Bird's-eye by default: the close-up no longer tilts as you zoom in (Will: zooming should feel simple; the glide and lift fixes did not make it feel different). The 3D ground is still drawn, seen from straight above; a right-drag tilts by hand; `?tilt=1` brings the zoom tilt back and `?sky=1` keeps it.
- `?sky=1` haze follows the air the line of sight passes through, not distance alone, so zooming out from 12 to 9 no longer whites the view out (Rome, headless: zoom 9-10 clear with the coast visible, 12-13 as hazy as before).
