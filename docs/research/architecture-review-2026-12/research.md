---
id: research-architecture-review-2026-12
type: research
purpose: "Five places where one rule is spread over several files, ranked, with the bugs each has caused, a first slice, a proof and a guard; plus the bugs found on the way and what to leave alone"
date: 2026-12-23
created: 2026-12-23
updated: 2026-12-25
tags: [research, architecture, close-up, flags, data-loading, caching]
related: ["architecture.md", "ops/close-up-scene.md", "ops/flags.md"]
---

# Architecture review, December 2026

Vision alignment: Footsteps, the close-up scene.

Question: in the world and close-up code, which rules are spread over several files, and which are worth pulling together? Report only, no code changes.

**Done since:** candidate 2, on 23 December (see [its section](#2-where-a-dataset-lives-and-its-version-strong)); candidate 1 and bug A, on 24 December ([its section](#1-how-people-lived-and-what-had-arrived-strong)); candidate 5 with bugs D and E, on 25 December ([its section](#5-fetch-once-decode-keep-worth-exploring)); candidates 4 and 3 with bugs C and B, on 25 December. All five are done.

Code at `8370138`, which was also what prod ran on 22 December. Line numbers are for that commit. Paths without a folder are under `footsteps-web/` (`lib/`, or `components/footsteps/` for `hooks/`, `layers/` and `overlays/`). Tags: [Direct] seen in code, history or a run; [Inferred] my reading of it.

## Answer

| # | Rule | Strength | First slice | Whole |
| --- | --- | --- | --- | --- |
| 1 | How people lived in a place, and which animals had arrived (**done**) | Strong | XS | M |
| 2 | Where a dataset lives, its version, and how it is checked (**done**) | Strong | S | M |
| 3 | Where something may stand in the close-up | Worth exploring | S | M |
| 4 | What the close-up says it is showing | Worth exploring | S | S |
| 5 | Fetch a file once, decode it, keep it | Worth exploring | S | M |

**Do first:** the ground picture bug under candidate 1. It is on prod now, anyone hovering can see it, and the rule fix is XS. It is a bug fix, not a refactor. Outside steppe it corrects only the caption, because there is no herding painting to show. Then the first slice of candidate 2.

**The three places you asked about:**

- **Rules written twice in TypeScript and Python:** most are now well guarded. The exception is candidate 1.
- **URL flags:** the registry works. What is left is the text around the flags (candidate 4).
- **Close-up data loading:** many small copies, one real memory cost and one missing retry (candidate 5).

World corrections as named steps (Steady 85c11d25, landed as `b72d37f`) is not repeated here. It is the pattern candidate 1 should copy.

**Churn:** 82 commits since 9 December [Direct]. Most touched: `useGridLayer.ts` 13, `SupportingText.tsx` 9, `FootstepsViz.tsx` 9, `people.ts` 7, `useCloseUp.ts` 6. Five each: `smoke.sh`, `flagRegistry.js`, `close3d.ts`, `shelters.ts`, `gridData.ts`, `world_corrections.py`.

## Bugs found

None are fixed here. A was fixed on 24 December; B, C, D and E on 25 December.

| Bug | What happens | How it was shown |
| --- | --- | --- |
| A. Picture disagrees with the card | Hovering herders often shows a foragers' picture, captioned "foraging", above a row that says "Herding" | Seen on prod in Chrome at two places; measured over every HYDE-era year to 1900 |
| B. People stand in lakes | Beside a past lake, huts in the water are left out but their people are still drawn | Real placement code with a made-up lake: 17 of 34 huts left out, 81 of 160 people in the water |
| C. Close-up label names things not drawn | It lists trees before trees start, and fields and herds with settlements off | Trees: seen on prod at zoom 9. Fields and herds: label compared with the rules |
| D. One failed request loses all ground pictures | If `/ground/index.json` fails once, no pictures until the page is reloaded | Loader called twice, first call failing: one request made, both answers null |
| E. Close-up memory grows with every year visited | Each era image is kept as raw pixels for good, 8.4 MB each | Hook run over 41 era images: 41 kept, about 344 MB at the real image size |
| F. Smoke test checks addresses the app does not use | Terrain and habitat are checked without `?v=`, which Cloudflare caches separately; food, animals and dated sites are not checked | Read in `smoke.sh`; prod headers show separate cache entries |

### How to reproduce

**A.** Open `https://footsteps.willhs.me/?year=1000&lat=2.75&lon=45.25&zoom=9` and hover the middle of the map. The picture is `savanna-holocene.webp`, captioned "foraging"; the row says "Herding". Same at `lat=-2.25&lon=37.25`.

**B.** In a Jest test (mock `@mapbox/tiny-sdf`), make a world with a lake over everything west of a village:

```ts
const lake = { key: 'x', levelAt: (x, _y, h) => (x < 14.2 && h < 329 ? 329 : null) };
const world = worldFrom({ seaLevel: 0, lake });
// a village of 200 at (14.2, 13.1), year -7000, ground 300 m
// huts:   sheltersForGroups([village], -7000, dwellingTable)
// people: peopleForMorph([{ ...village, from: 200, to: 200 }], -7000, 'households').steady
// count those where world.wet(lon, lat, 300)
```

**On the real Mega-Chad shore** [Direct]: take `mega_chad.json` and its mask, year -7000, and put a made-up village of 200 about 110 m on the dry side, at 39 points along the shore. All 39 had people in the lake (1,164 of 6,240). A band of 25 placed the same way had none. These are chosen spots, not groups the settlement model placed, so how often it happens on screen is unknown, and I have not seen it in a browser.

**C.** Open the link in A at zoom 9: the label says "trees ... imagined", but trees start at zoom 11 (`treeFeature.ts:14`). For the rest, compare `closeUpRules(...)` with `close3dNote(...)` for `?settlements=0&herds=1`: the rules say no fields and no herds, the label names both. Before 10,000 BCE fields are never drawn (`useLand.ts:98`), yet the default label names them [Direct, from code].

**D.** Make `fetch` throw once, call `loadGroundIndex()`, restore `fetch`, call it again: still null, no second request.

**E.** Render `useCloseUpGround` with a new `era` for each year and count the entries in `pixels` (`useCloseUpGround.ts:19`). Nothing removes them. All 120 terrain years would be about 1 GB [Inferred]; not measured in a real browser.

**F.** `grep -n 'terrain/earth_\|habitat/' scripts/smoke.sh`, then compare `curl -sI` for `/habitat/bp_0.webp` with and without `?v=1`. On 22 December the plain address was a cache MISS while the app's was 253,320 seconds old.

## 1. How people lived, and what had arrived (Strong)

**Done 24 December 2026.** Bug A first, then the whole candidate. `footsteps-web/lib/waysOfLife.ts` answers both questions; `lib/domesticatesGate.ts`, `lifeKind` and the hand-written herd list are gone. The text below describes the code before that.

- **Same output:** compared over every peopled cell and 123 years, with every difference explained: [ways-of-life-comparison.md](ways-of-life-comparison.md).
- **Differs from the plan:** the herd list is its own file, `lib/herdAnimals.json`. `domesticatesGate.json` is hashed into the person cards' atlas, so a new key there would have forced a rebuild.
- **Still open:** some herders' camps get no animals with `?herds=1` (the 5° table), and only steppe has a herding painting.

**Problem.** "Were these people farmers, herders or foragers?" is answered by separate rules with separate limits. "Had herd animals arrived?" is asked of two tables at different scales.

**Evidence** [Direct]:

| Where | Rule | Used for |
| --- | --- | --- |
| `lib/waysOfLife.ts:55` `classifyCell` | Grazing from 0.02, plus head count | Map marks, card row |
| `world_corrections.py` `classify_cells` | Port of the above, compared cell by cell | Generators |
| `lib/habitat.ts:82` `lifeKind`, patched by `lib/hoverCard.ts:129` | Grazing from 0.1, on a coarser 0.5° cell | Ground picture |
| `deploy/budgie/api/atlas.py:107` `way_of_life` | Its own limits, on a 5° cell | Person cards |

| Where | Which animals count as a herd |
| --- | --- |
| `footstep-generator/food/gate.py:34` `HERD_IDS` | Includes reindeer; asked at 1° |
| `lib/food.ts:19` `HERD_ANIMALS` | No reindeer; asked at 5° |

What the split costs, measured by running the Python port over all 30 HYDE years to 1900 and comparing each peopled cell:

- **Ground picture against the map:** 9.0% of peopled cell-years differ. Herders are the worst: the picture shows neither herding nor farming in 41-73% of herder cells between 0 and 1800 CE, and in 86% or more up to 3000 BCE. In 12-17% of farmer cells from 1100 CE it shows herding.
- **Herder camps with no herd animal in the 5° table:** 1.0% of herder cell-years, but 35.5% at 6000 BCE and 19.1% at 3000 BCE. With `?herds=1` those camps get no animals. With the older `food.json` on prod it is 3.4%.
- **Person cards against the map:** 12.7% of peopled 5° cells differ from how most of their people are drawn. Some of this is expected, since one card sums up a large mixed area.
- **The missing reindeer:** changes nothing found today. No 5° cell with reindeer as its only herd animal has a crop in the years checked (1500, 1700, 1900). It is a trap, not a live bug.

**Past bugs.** The same question was fixed one copy at a time:

- `ed505b0`: farmers and herders before crops or herds.
- `63357ab`, `8112268`, `f8aac1e`: herding missing or too early in the 1° gate, each regenerating the atlas too.
- `e5ef28e`: person cards called Tahiti foragers where the map did not.
- `c8b3e8f`: islands settled by farmers read as foragers. It patched the ground picture for farmers only, which is why herders are still wrong.

**Deeper shape.** One answer per place, `way`, decided by `classifyCell`. Everything else turns that answer into words or a picture and never looks at land-use shares. The atlas keeps its own summary, but a test states how far it may differ.

**First slice (XS).** Have `gate.py` write its herd list into `domesticatesGate.json`, which the app already imports, and have `lib/food.ts` read it.

**Prove nothing changed.** The rest of `domesticatesGate.json` is byte-identical. `herdsAround` gives the same answer as before for every 5° cell and era, except the reindeer-only ones, which the test lists.

**Guard.**

- *Jest:* for every `WayOfLife` value and a spread of land-use shares, the picture's era matches the map's class. It catches: a new way of life, or a new limit in `lifeKind`, that the picture does not follow. It fails today for farmers, herders and towns. It checks the era, not which painting is shown.
- *Pytest:* the atlas and `classify_cells` differ on no more than a recorded share of cells. It catches: one set of limits edited alone.
- Both run in CI already (`pnpm test`, `pytest footstep-generator`).

**Bug fix, separate (XS).** `settledLife` should follow `people.way` whenever it is known, and use `lifeKind` only when it is not. This changes what the card shows on purpose, so it should not be mixed with the slice above.

**What that fix does not do** [Direct, `lib/groundScenes.json` and `lib/groundScene.ts:45-58`]: only steppe has a herding painting. In savanna, both places in bug A, a herder cell would still show `savanna-holocene.webp`; the caption would say "herding" and "Nearest picture: warm-period". Showing herders in other landscapes needs new paintings, a separate choice with a generation cost. Farming paintings exist only for savanna, steppe and temperate forest.

## 2. Where a dataset lives and its version (Strong)

**Done 23 December 2026.** The whole candidate, not only the first slice. The table is `footsteps-web/lib/dataFiles.json`; the app reads it through `lib/dataFiles.ts`, and `smoke.sh`, the drift check and `build.py` through `footstep-generator/data_files.py`. The text below describes the code before that.

- **Same output:** every address the app and the head preload script build, for every year, is identical before and after. The drift check prints the same report. The ten `pnpm visual` scenes match the old build to the pixel. `smoke.sh` asks for the same 346 files, and now adds `?v=` for terrain, habitat and language expansions.
- **Guards:** `lib/dataFiles.test.ts` (no address typed into the app) and `footstep-generator/tests/test_data_files.py` (the table, the deploy script and the drift check cover the same folders).
- **Differs from the plan:** no file-type field (the extension says it). One drift-probe test per published folder, not per dataset, so the terrain colour pyramid (`terrain/detail/`) still has no drift probe.
- **Bug F is half fixed:** food, animals and dated sites are still not in `smoke.sh`.

**Problem.** To publish or regenerate a dataset you must know its address, its `?v=`, whether the edge caches it, and which scripts check it. No single place says.

**Evidence** [Direct]:

- **Versions** are in `lib/constants.ts:20,24,50`, `lib/terrainDetail.ts:19`, `lib/adjustedSpread.ts:27`, `lib/fauna.ts:16`, `lib/habitat.ts:21`, and typed straight into `hooks/useFood.ts:17` and `hooks/useLanguageExpansions.ts:12`.
- **Addresses** are built in `hooks/gridData.ts:57,63` and `hooks/useTerrainLayers.ts:62,66`, then again in `lib/firstLoadPreload.ts:72-79`.
- **Other languages read the TypeScript as text:** `smoke.sh` (five versions, with `sed`), `anthropology/build.py:49`, `footsteps-web/scripts/verify-prehistory-arrivals.mjs`.
- **Lists of datasets** are in `deploy-budgie.sh`, `check_data_drift.py`, `smoke.sh` and the Caddyfile. `AGENTS.md` asks people to keep the first three in step by hand. Food, animals and dated sites are published and in the drift check, but not in smoke.
- **Cached for a day with no version:** `/water/water_distance.webp`, `/water/rivers.json` and `/ground/index.json`. A changed file can be served stale. `ground/index.json` is the file that carries the pictures' version.
- The comment at `lib/constants.ts:17-20` still implies the HYDE years have no version. They do.

**Past bugs.** The same mistake, one dataset at a time:

- `9a291c4`: smoke checked the plain address for terrain tiles while the edge held an old 404.
- `97dc388`: same for the adjusted spread.
- `3bcf9fa`: modelled people and food republished under new versions.
- `0366bc8`: same for the HYDE years.
- `5b9b97e`: a list was renamed in `constants.ts`; `smoke.sh` read it by the old name, so main's checks failed and deploys stopped.

Terrain and habitat images are the ones still not done (bug F).

**Deeper shape.** One small JSON table: name, path pattern, version, file type, and whether it is published separately. The app, `smoke.sh`, the drift check and `build.py` all read it.

**First slice (S).** Add the table with terrain and habitat only. Have the app's two address functions and `smoke.sh` read it. That also fixes half of bug F.

**Prove nothing changed.** A test compares every address the app builds, for all years, before and after. `lib/firstLoadPreload.ts` must still produce the same preload list. Then run `scripts/smoke.sh` against prod.

**Guard.**

- *Jest source scan:* no string starting `/grid/`, `/terrain/`, `/habitat/`, `/water/`, `/food/` or `/fauna/` outside the address module. It catches: a new hook with `fetch('/food/food.json?v=3')` typed in.
- *Pytest:* every dataset `deploy-budgie.sh` publishes is in the table and in the drift check. It catches: a new `rsync` line with no check. `test_inputs_cover_generator_imports` in `test_check_data_drift.py` is a similar test to copy.

**Bug fix, separate (XS).** Add food, animals and dated sites to `smoke.sh`.

## 3. Where something may stand (Worth exploring)

**Done 25 December 2026.** Bug B and one rule for households. `stands` (`components/footsteps/layers/households.ts`) is asked for huts, hearths, smoke and people; `lib/guards/dryGround.test.ts` no longer records any failure. The text below describes the code before that.

- **Same output:** the huts and hearths in the close-up tests are unchanged; smoke now also goes when its home is in water.
- **Listed fixes:** people (our own and other kinds of human) are no longer drawn in the sea, past lakes or on ice on the close-up ground, nor with a home that is; a town card's "N drawn" comes down by those left out.
- **Decided:** those left out are not moved ashore, as huts were not. A group's head count on the card stays the modelled one.
- **Not pulled together:** trees, fields, herds and wild herds keep their own checks against the same `WorldAt`: they belong to no household.
- **Still open:** trips and walking loops can cross water; no rule about cliffs for homes or people.

**Problem.** `lib/worldAt.ts` knows where sea, lakes and ice are, and `lib/riverBanks.ts` knows the rivers. But each thing that is drawn has to remember to ask, and they ask different questions.

**Evidence** [Direct]:

| Drawn thing | Sea, lake, ice | River |
| --- | --- | --- |
| Trees (`lib/trees.ts:25`) | yes | yes |
| Fields (`layers/fieldsDrape.ts:123,166,201`) | yes | yes |
| Huts and hearths (`layers/close3d/shelterFeature.ts:34,116`) | yes | yes, earlier (`shelters.ts:98,168`) |
| Herds (`layers/close3d/herdFeature.ts:29`) | yes | yes, earlier (`herds.ts:204`) |
| **People** (`layers/people.ts:299,305,340`) | **no** | yes |

- River checks happen when a household is placed. Sea, lake and ice checks happen later, when a tile is drawn and the ground height is known. People have no such later step, which is why they were missed.
- `ops/close-up-scene.md` lists only "town people are not checked against the sea" as a gap. It is wider: any people, and lakes and ice too.

**Past bugs.**

- `f00b67c` and `892c0be`: groups, then far-out firelight, drawn on past lakes.
- `41a4d97`: huts drawn on past lakes and ice. It added `worldAt`, but people were not moved over.
- `18224df`: things standing in rivers. It touched 22 files.

**Deeper shape.** The household is what is placed, and it is dry or not as a whole. Its hut, hearth, smoke, tags and people all follow.

**First slice (S).** One function that says whether a household stands, used by huts and hearths only. No change on screen.

**Prove nothing changed.** For the scenes the close-up tests already use, the list of huts and hearths is identical before and after. Then `pnpm visual`.

**Guard.** A Jest test that puts a lake, then ice, then sea, then a river over half a village and asserts that nothing from any layer is in it. It loops over a list of standing things, and a second assertion fails if a close-up feature is not in the list. It catches: a new drawn thing that never asks, and people today.

**Bug fix, separate (S).** Leave out the people of a household that does not stand. Decide first what the person count and card should say: today they match what is drawn.

## 4. What the close-up says it shows (Worth exploring)

**Done 25 December 2026.** Bug C and the rule-built label. `closeUpRules` (`lib/closeUp.ts`) says each layer on screen, and `close3dNote` words that answer; `SupportingText` reads no flags. The text below describes the code before that.

- **Same output:** with everything drawn, the label and hover text are identical for every on/off mix of the eight flags the note reads.
- **Listed fixes:** the label no longer names trees below zoom 11, fields below the people's zoom (11.5) or before 10,000 BCE, or fields and herds with `?settlements=0` or `?mode=grid`.
- **Differs from the plan:** no ESLint rule on `flags()` (about a dozen files would need an exception, and the bug was not which file read a flag). The two flag lists stay literal: the compiler keeps them in step, and the flag inventory test finds flags by their literal names. (Changed on 30 December: both lists now come from the flag's registry row, [task 0050](../../tasks/0050-one-place-per-flag/plan.md).)
- **Still open:** the label knows the view, not the place. With `?herds=1` it names herds where no herd animal had arrived.

**Problem.** `closeUpRules` decides what is drawn. The label is built separately from the raw flags, so the two can disagree. The label is how the map keeps its promise to say what is imagined.

**Evidence** [Direct]:

- `overlays/SupportingText.tsx:94-107` reads seven flags itself and never sees zoom, year or `settlements`.
- Adding `?herds=1` (`6eabc8d`, 26 files) meant writing the name in the registry, `ops/flags.md`, `flagChoices.ts`, `flagContract.test.ts`, `closeUp.ts` (a type, an all-off record and a rule), `pageFlags.ts`, `SupportingText.tsx` and `close3dNote.ts`.
- `usePageFlags` takes one snapshot of the flags, yet over a dozen other files still call `flags()` directly, for example `hooks/useCloseUpGround.ts:58` and `hooks/useTerrainLayers.ts:34,36,218,247`.

**Past bugs.**

- `df642bf`: rivers and town streets drawn with no label.
- `a8f4318`, `039a8b9`: after flags became on by default (`72546d4`), proof scripts compared "on" with "on".
- `0b7fda0`: the flag contract test needed a hand-written row for a new flag.

**Deeper shape.** `closeUpRules` returns what is on screen, and the label is built from that answer.

**First slice (S).** Pass the page's flag snapshot into `SupportingText` instead of reading `flags()` there, and derive the all-off record and the close-up part of `readPageFlags` from one list of names. The label text stays the same.

**Prove nothing changed.** For every on/off mix of the seven flags, the label and hover text are identical before and after. `flagContract.test.ts` still passes.

**Guard.** ESLint `no-restricted-imports` on `flags` from `@/lib/flags`, with a short allow-list and a reason for each entry. It catches: a component reading a flag behind the snapshot's back. Plus a Jest test that the label never names a feature whose rule is off, which fails today. `pnpm lint` and `pnpm test` run in CI.

**Bug fix, separate (S).** Build the label from the rules, zoom and year included.

## 5. Fetch once, decode, keep (Worth exploring)

**Done 25 December 2026.** Bugs D and E, then the whole candidate. `footsteps-web/lib/loadOnce.ts` shares, retries and limits; `lib/dataImage.ts` decodes numbers from images. The text below describes the code before that.

- **Same output:** the ten `pnpm visual` scenes match the old build to the pixel (the hover scene moved 20 pixels in some runs; eight more shots, four from each build, were identical). Habitat images decode to the same bytes through the new helper.
- **Retry:** in a real browser, with the first `/ground/index.json` request failed, hovering again asks again and shows the picture. The old build asked once.
- **Memory:** after 40 terrain years in the 3D ground, panning before each, 4 era images are held (34 MB of pixels), down from 42 (352 MB). All array buffers: 1,081 MB, down from 1,358 MB. `node scripts/verify-fetch-cache.mjs` checks both.
- **Bug E was two bugs.** Limiting the cache alone left 22 images held after 20 years with panning: deck.gl keeps the first instance of each long-lived layer, and the ground it was given held its own two images. Every ground now reads one shared pair.
- **Still open, same cause:** old layers also keep each year's population grid through their hover handler (about 250 MB of 681 MB after 20 years with panning, by heap snapshot).
- **Still open, other:** the flat map keeps every terrain image it has shown (decoded bitmaps, about 8 MB a year visited, not counted above), and the habitat lookups have no limit (about 1 MB each). A failed water-distance fetch still leaves that worker's groups unranked until reload (`gridData.ts` `loadSiteRanker`), and a network failure on the first past-water terrain image turns those images off until reload (`useTerrainLayers.ts` `fetchTerrain`).
- **Not moved:** the grid loader and its worker (their own protocol), font and snow-line loads, and the other-humans bands (kept in component state).

**Problem.** "Ask once, share the answer, try again if it failed" is written by hand in about 15 loaders, and they do not all do it. `lib/lazyModule.ts` already does exactly this, but only for code.

**Evidence** [Direct]:

- **Loaders:** `lib/rivers.ts:88`, `lib/dwellings.ts:41`, `lib/settlements.ts:211`, `lib/theirGroup.ts:84`, `hooks/useFood.ts:17`, `hooks/useFauna.ts:14`, `hooks/useNameBook.ts:15`, `hooks/useLand.ts:24`, `hooks/useGroundIndex.ts:16` and others.
- **They differ on failure:** most clear the promise so a later call can retry. `useGroundIndex.ts` keeps the failure (bug D).
- **Decoding numbers from an image** needs the same exact options every time, or the browser may alter the values. They are typed out in `lib/pastWater.ts:72`, `lib/habitatImages.ts:9`, `lib/terrainDetail.ts:153`, `lib/demTiles.ts:56`, `hooks/useLand.ts:26`, `hooks/gridData.ts:76`, `layers/TerrainDetailLayer.ts:122` and `layers/TerrainReliefLayer.ts:241`.
- **Nothing sets a limit:** `useCloseUpGround.ts:19` keeps every image (bug E).

**Past bugs.** `93a7bb2`: the background warm-up asked for one missing year 443 times in two minutes. Only one past bug is why this ranks last.

**Deeper shape.** Two small helpers: `once(load)`, which shares, retries and can take a size limit; and `readDataImage(url)`, which decodes exactly.

**First slice (S).** Add `readDataImage` and move `lib/pastWater.ts` and `lib/habitatImages.ts` to it.

**Prove nothing changed.** `footsteps-web/scripts/verify-webp-decode.mjs` in a real browser, plus both files' existing tests. Jest alone is not enough: it has no real image decoder.

**Guard.** A Jest source scan: `colorSpaceConversion` appears only in the helper and a short allow-list (the terrain layers, which need a cancel signal or pass the options to deck.gl's loader). It catches: a new loader with its own decode options.

**Bug fixes, separate (XS each).** Clear the promise in `useGroundIndex.ts` when it fails. Keep only the last few years in `pixels`.

## Looked at, leave alone

- **World corrections** (`b72d37f`, Steady 85c11d25): shared tables, compared cell by cell. Done well.
- **Close-up features as plug-ins** (`7b1bf0d`), **`lib/worldAt.ts`** (`41a4d97`) and **`lib/provenance.ts`** (`82a1cc1`): each hides a lot behind a small interface.
- **The flag registry** (`9bd8879`): one list, checked against the docs. One naming trap: for an off-switch, `on: '0'` means the value that turns it *off*.
- **Year lists in TypeScript and Python:** repeated, but the terrain, habitat and day API tests compare them with `constants.ts`. I did not find such a test for `modern_population.py:63`; the list there matches its comment.
- **People level encoding, habitat bytes, routine hours, other-human dates:** written twice, tested on both sides.
- **`useGridLayer.ts`** (685 lines, 13 commits): large, but its changes are separate features. Splitting it would move code without making it simpler to use [Inferred].
- **`gridLoader.ts` and its worker:** intricate, with one owner.
- **5′ cell arithmetic**, repeated in about five files: too small to matter.

## What was not checked

- Bugs B, D and E were shown in Jest, not in a browser. E's memory figure is a calculation from the image size.
- How often bug B happens to groups the model places at real lakes, coasts and ice edges.
- The measurements used local HYDE images from 9-10 November and the Python port of the map's rules, not the browser's output. The two prod checks for bug A agree with them.
- `/api` code beyond the atlas rules, and the phone layout.
