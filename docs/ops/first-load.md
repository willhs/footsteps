---
id: first-load
datasets: [hyde]
type: reference
purpose: "What a cold first visit costs (JS bytes, first globe, first people, long tasks), how to measure it, and what keeps it down"
updated: 2026-12-25
---

# First load

How long a first-time visitor waits, on an empty cache, before the globe and then the people are on screen.
Task 0014 (`docs/tasks/0014-first-load-time-to-first-people/`).

## Measure

```bash
cd footsteps-web
pnpm build
node scripts/first-load.mjs                                   # out/ served like prod (gzip, cache headers) + real data; desktop and fast4g, 3 runs
node scripts/first-load.mjs --compare ../old-out --profiles phone --runs 7 --h2 --upstream https://footsteps.willhs.me
                                                              # old and new, run by run in turn: the before/after to trust
node scripts/first-load.mjs --profiles phone --until groups --query 'year=-1000&lat=41.9&lon=12.5&zoom=10'   # a deep link
pnpm check:first-load-js                                      # the CI budget on the JavaScript every visit downloads
node scripts/first-load.mjs --base https://footsteps.willhs.me
node scripts/first-load.mjs --flags                           # each opt-in loads its code; none is in the default first load
node scripts/measure-warmup.mjs --seconds 30                  # prod: bytes, worker time and frames after first people
node scripts/measure-fps.mjs --json fps.json                  # prod: headed fps, close-up, each feature off in turn
```

Each run is a new browser context (empty HTTP cache, no service worker) on the real GPU, headless.

- **first globe**: User Timing mark `footsteps:first-globe`, set in the first deck.gl frame drawn after the Earth layers
  are handed to deck (`lib/firstLoadMarks.ts`, `FootstepsViz` `onAfterRender`).
- **first people**: mark `footsteps:first-people`, the first frame after the year's people layers (firelight, grid or
  units) are handed to deck. Both are visible in DevTools' Performance panel too.
- **people images in**: when both opening years' people images had downloaded (the only "people" number for a build
  without the marks: `--no-marks`).
- **JS wire / parsed**: transfer size and decoded size of the scripts that arrived before first people (main thread;
  the grid worker's own script is not counted).
- **long tasks**: main-thread tasks over 50 ms before first people; blocking = the sum of each beyond 50 ms.
- Profiles: `desktop` unthrottled; `fast4g` = 9 Mbps down, 1.5 Mbps up, 150 ms RTT and 4× CPU slowdown; `phone` = `fast4g` at
  390 × 844 (3×, touch, 4 GB). The CPU slowdown does not reach web workers.
- **requests before**: requests that went over the network and started before first people. **longest block**: the longest
  main-thread task before it.
- `--h2` serves over HTTP/2, as prod does (with it, local times are within 0.25 s of prod's; HTTP/1.1's six connections
  are not what a visitor gets). `--upstream` takes what the checkout lacks (the colour pyramid) from that site, once.
- **whole-map count**: when the map first has the whole map's groups (`data-marks`). Blank if the page closed first: add
  `--settle 15`.
- **total bytes** is read when the network first goes quiet, which differs between builds. To compare what a page loads in
  all, add `--settle 45` and compare the request lists in `--json`.

## What the first draw waits for (2026-12-25)

Numbers, method and what is left: [research 0033](../research/0033-open-faster-phone/research.md). Phone profile, default
view: first people 7.26 s → 3.01 s; a zoomed deep link's first groups 13.64 s → 6.9 s, and its first people 8.2 s → 4.4 s.

Rules that keep it so:

- **Wait only for the years that show** (`drawnYears`, `lib/time.ts`): one at a data year, two between. The head preload, the
  opening warm-up, the firelight and the Earth images follow it.
- **A link that opens on the groups has its people first** (`holdGroups`, `hooks/gridLoader.ts`): nothing that places groups
  (the other year of the morph, the settlement model's files, the site and water images) is asked for until the preloads
  are in. A new request for the groups goes through `post` there.
- **A view far out holds the whole-year builds** (`holdBuilds`, `hooks/gridLoader.ts`), and so the settlement model's 3.8 MB,
  until the first people. Anything that wants groups releases them.
- **A view close in reads tiles, not world images** (`lib/tiledRaster.ts`, [site terrain "Tiles"](site-terrain.md#tiles)): the
  site terrain and water distance under the view, about 120 KB against 3.3 MB. On a link that opens on the groups the
  whole-year builds, which need the whole images, wait until the view is built.
- **What is not on screen waits for the first view** (`afterFirstView`, `lib/firstLoadMarks.ts`: the first people, or for a
  link that opens on the groups, the groups and the panel's whole-map count; 15 s at most). A new prefetch or warm-up goes
  behind it.
- **JavaScript budget**: CI fails when the scripts `out/index.html` names pass 495 KiB gzipped
  (`scripts/first-load-budget.mjs`; 485.2 KiB on 2026-12-25).
- `--flags` loads each lazily loaded feature (`SWEEP` in `scripts/first-load-markers.mjs`: close-up 3D, shelters, the 3D person, sharper terrain,
  trees, smoke, three.js, `?bar=old`) and looks for a string from its own chunk; the default visit must not carry it
  before first people. Sharper terrain needs the pyramid, which is only on prod: copy its `manifest.png?v=2` and
  `ref.webp` into a folder and pass `--serve-extra /terrain/detail=DIR`, or take them from prod with
  `--upstream https://footsteps.willhs.me`.
- `BUNDLE_REPORT=file.json pnpm build` writes every client chunk's modules and sizes (`next.config.js`), to see what a
  chunk carries.

## Before and after (task 0014)

Default visit (globe, 1000 BCE), local static export with real data, same MacBook, 5 cold runs, medians,
2026-11-22. Before = main `675a6b3` plus the marks only.

| profile | build | JS wire | JS parsed | first globe | first people | long tasks (max, blocking) | bytes to first people |
|---|---|---|---|---|---|---|---|
| desktop | before | 689 KiB | 2,447 KiB | 0.36 s | **4.74 s** | 4 (129 ms, 119 ms) | 10,251 KiB |
| desktop | after | 437 KiB | 1,443 KiB | 0.37 s | **0.74 s** | 3 (85 ms, 56 ms) | 8,115 KiB |
| fast4g | before | 689 KiB | 2,447 KiB | 3.21 s | **13.70 s** | 8 (261 ms, 457 ms) | 8,370 KiB |
| fast4g | after | 437 KiB | 1,443 KiB | 3.58 s | **5.57 s** | 4 (103 ms, 80 ms) | 4,840 KiB |

Initial scripts: 14 files, 2.59 MB raw / 728 KB gzip → 11 files, 1.56 MB / 471 KB. Next's "First Load JS" for `/`:
683 kB → 427 kB. Desktop first-people runs varied 3.8–5.2 s before (machine load), 0.6–1.3 s after.

Prod before (`675a6b3`, no marks, 3 runs, 2026-11-22): JS 707 KiB wire / 2,447 KiB parsed; people images in 0.47 s desktop,
5.84 s fast4g. Prod after: run `node scripts/first-load.mjs --base https://footsteps.willhs.me` once this has deployed.

Raw runs, the request lists and the bundle reports are in the job's evidence folder (not in git).

## What changed

1. **The firelight no longer waits for the settlement model.** Before, the grid worker replied to a year only after
   building its world settlement units, which first fetch and decode `site_terrain.webp` (2.4 MB), `water_distance.webp`
   (0.9 MB) and `settlements.json`: the people image was in at 0.2 s but nothing was drawn until 3.8–5 s. The worker now
   posts the decoded grid first (`{ year, data }`, a copy) and the full snapshot after; `loadGridData` (gridLoader.ts)
   resolves on the first, and the far-out firelight (`usePresenceLayers`) uses it. Units, morphs and everything zoomed in
   still wait for the full snapshot, as before.
2. **deck.gl and luma.gl tree-shake.** `next.config.js` aliased `@deck.gl/core`, `/layers`, `/react` and `/mesh-layers` to
   their CommonJS builds, which ship whole; `mesh-layers` alone brought the glTF, Draco, KTX loaders and apache-arrow
   (~1.2 MB unminified). All deck.gl packages now resolve to their ES module builds. The alias's worry (two luma.gl shader
   assemblers) only applies to a mix of CJS and ESM; pnpm has one deck.gl 9.1.14 and one luma.gl 9.1.9, and `pnpm visual`
   matches main in all ten scenes, including both close-up 3D ones.
3. **Close-up and opt-in code loads on use.** `lib/lazyModule.ts` (`lazy`, `useLazy`): `Close3DLayer` (prefetched on idle
   after first people, so a zoom-in does not wait; a deep link straight to the close-up shows the flat era images for the
   moment the code takes, as it does while the ground decodes) and `TerrainDetailLayer`. `next/dynamic` behind its flag:
   the old time bar (`?bar=old`).
4. **The opening year's images start with the HTML.** An inline head script (`lib/firstLoadPreload.ts`, the app's own
   `bracketIn` inlined as source) adds `<link rel=preload as=fetch>` for the two Earth images (high priority) and the two
   people images and land-use maps around the opening year (`?year=` or 1000 BCE). With the adjusted spread on (the default),
   the years it covers are preloaded from `/grid/adjusted/`; with past water on (the default), the Earth images of the years
   it repaints are not preloaded. The worker's fetches then come from the HTTP cache (~200 B
   revalidations, no second download). `app/page.tsx` starts the worker on those years when the script runs, before React mounts.

Nothing drawn changed: `pnpm visual` gives the same per-scene pixel counts as on main (the non-zero ones are the sun-clock
text and the pre-HYDE population text, stale against the baselines on main too).

## Re-measured 2026-11-29: a decoder regression, fixed

Default visit on this MacBook, local static exports with real data, builds alternated so each saw the same machine,
7 cold runs each, medians. 1-minute load 12.6-15.4 on 18 cores (as quiet as it got that afternoon).

| first people | task 0014 (`ce7913e`) | main (`e616d42`) | main + fix |
|---|---|---|---|
| desktop | 1.28 s | **4.38 s** | **1.76 s** |
| fast4g | 5.89 s | **8.70 s** | **6.18 s** |

- Prod before the fix (`0b7fda0`): 6.14 s desktop (3 runs).
- **The 0.74 s above does not reproduce**: the same task 0014 build took 1.28-1.42 s that day. Compare builds side by
  side (`--app`, alternating), not against a number from another day or machine load.
- **Cause** (`ed505b0`, 28 Nov): the grid decoder asked `unsettledAt` (island first settlement, ~25 box tests) of every
  populated cell, ~1.3 million a year. Decoding the two years the first view waits for went from 0.32 s of CPU to 3.0 s
  (Node, cold). The one grid worker decodes them one after the other and the firelight needs both.
- **Fix:** `unsettledCells` (`lib/firstSettlement.ts`) walks only the cells inside the active boxes and hands the decoder
  a mask: 0.60 s of CPU, byte-identical cells.
- **Rule:** the decoder's loop is on the way to first people. A rule for a region walks the region's cells, as
  `unsettledCells` and `regionScales` do; it does not ask every cell.

Still slower than task 0014:

- Desktop first people, ~0.5 s: ~0.2 s goes with every newer default-on look off (`pastwater=0&ice=0&...`: 1.54 s). The
  rest was not split further; the newer per-cell data rules (crop and herd gate, city dates, region totals) add ~0.3 s
  of decoder CPU, and the JS before first people grew from 437 to 493 KiB.
- **Fast 4G first globe: 6.48 s against 3.96 s** (4.36 s with the looks off). Past water is on by default and the head
  script does not preload its Earth years (`lib/firstLoadPreload.ts`), so the opening view's globe waits for the scripts.
- At an exact data year (the default, 1000 BCE) the firelight still waits for the other year of the bracket, which it
  draws at opacity 0.

## Default view after the 28 Nov flip (measured 2026-11-29)

15 features have been on by default since 72546d4. This section is the whole default view, on this MacBook (M5 Pro, 18
cores) with code at e4a3762. Raw results are in job e605d216's evidence folder (not in git).

### First load

5 cold runs each, medians, headless, 1-minute load 8.7-9.3 (the machine was in use, GPU included).

| profile | build | JS wire | JS parsed | first globe | first people | long tasks (max, blocking) | bytes to first people |
|---|---|---|---|---|---|---|---|
| desktop | local, 22 Nov | 437 KiB | 1,443 KiB | 0.37 s | 0.74 s | 3 (85 ms, 56 ms) | 8,115 KiB |
| desktop | local | 493 KiB | 1,618 KiB | 1.16 s | 2.38 s | 7 (269 ms, 777 ms) | 8,591 KiB |
| desktop | prod | 516 KiB | 1,624 KiB | 1.65 s | 2.89 s | 9 (316 ms, 770 ms) | 8,997 KiB |
| fast4g | local, 22 Nov | 437 KiB | 1,443 KiB | 3.58 s | 5.57 s | 4 (103 ms, 80 ms) | 4,840 KiB |
| fast4g | local | 493 KiB | 1,618 KiB | 5.45 s | 6.87 s | 13 (520 ms, 1,955 ms) | 5,316 KiB |
| fast4g | prod | 516 KiB | 1,624 KiB | 5.22 s | 9.16 s | 17 (526 ms, 2,192 ms) | 8,997 KiB |

- **Bytes and JS size are firm; times are not.** An earlier run the same day at a higher load gave prod 1.85 s desktop and
  8.44 s fast4g. For first people, the alternated before/after above (1.28 → 1.76 s desktop, 5.89 → 6.18 s fast4g) is the
  comparison to trust.
- Local and prod differ because this checkout has no terrain-detail pyramid or some past-water frames; prod has them all.
- **Loads on use (checked against a bundle report):** `Close3DLayer`, three.js and the 3D person are prefetched after first
  people; `TreeLayer` and `SmokeLayer` are not fetched on a globe visit.
- **Fixed (Steady 9a091705):** the `TerrainDetailLayer` chunk, manifest and reference photo (~285 KiB) now load when the zoom first
  reaches 2.5 (`DETAIL_MIN_ZOOM - 0.5`) or the close-up opens (`useTerrainLayers(time, close3d, zoom)`), not at zoom 1.5. Not yet re-measured on prod.
  `first-load.mjs --flags` now also checks trees, smoke and three.js (the sweep is the default-on set).
- **`layers/fields.ts` now splits** (30 KiB source): `useLand` loads it with `import()` once the fields flag is on and groups are in view; `WATER_CELL_DEG`
  moved to `hooks/gridData.ts`. Local build: the page chunk 380 -> 378 kB, `fields` now in its own chunk (shared with shelters code).
- **The correction tables no longer load with the page** (2026-12-25): the page took `landUseUrl` and `WATER_CELL_DEG` from `hooks/gridData.ts`,
  which brought the whole grid pipeline with it. They are now in `hooks/landUseGrid.ts`, and the "How we estimate" panel loads when opened
  (`overlays/howWeKnowLazy.ts`). First-load JavaScript with the core areas added: 501 -> 476 KiB gzipped.
- **Still does not split:** `layers/shelters.ts`, `lib/sky.ts` and `lib/avatar.ts`: the
   globe's hooks (`useStreetScene`, `lib/hearths.ts`, `Portrait`) import functions from them, so moving them out means
  splitting those modules first. Open follow-up.

### After first people

`node scripts/measure-warmup.mjs` (new): the default view on prod, left alone. `hooks/usePresenceLayers.ts` warms other
years, and each one also builds the whole settlement model. 30 s from first people, 3 runs, medians, headless, load ~0.55
per core. `phone` = 390 × 844, Fast 4G, 4× CPU, 4 GB reported.

| | desktop | phone |
|---|---|---|
| first people | 1.42 s | 8.07 s |
| bytes before first people | 8.8 MiB | 6.4 MiB |
| bytes in the 30 s after | **30.6 MiB** | **16.8 MiB** |
| of which people images | 18.3 MiB (16) | 9.0 MiB (8) |
| grid worker busy | **28.1 s** | 17.6 s |
| main thread busy | 2.6 s | 6.7 s |
| long tasks (total, longest) | 15 (1.1 s, 198 ms) | 9 (2.3 s, 526 ms) |

**The whole warm-up and its frame rate**, 30 Nov, 2 runs each, medians, headless full Chromium (a blank page read 90 and 78
fps), under load (1.0-2.2 per core):

| | desktop (150 s) | phone (120 s) |
|---|---|---|
| further years fetched | 28 | 10 |
| last one in | 110-149 s | 42-47 s |
| bytes after first people | **67 MiB** | 21 MiB |
| grid worker busy | 109-145 s | 27-33 s |
| frames per second, first 30 s / last 30 s | 94 / 85 | 104 / 110 |
| longest task | 0.40-0.66 s | 0.50-0.60 s |

- Left alone, the warm-up does not clearly lower the frame rate (desktop's last 30 s read 51 and 119, the first run still
  warming). It costs bytes, a busy core and a few stalls. Frames while panning during it were not measured.
- CPU throttling does not reach web workers, so a real phone's worker takes longer.
- Playwright's default headless shell cannot measure frames here (`docs/ops/mobile.md`); use `channel: 'chromium'`.
- **Fixed (Steady f105d2df): the warm-up asks for the grid alone and for fewer years.** `marksFor(year, true)` calls
  `loadGridOnly` (`gridLoader.ts`): a `{ id, year, gridOnly }` request that the grid worker answers from `readYearGrid` with
  settlements off, so no catalogue, habitat or site images are read, no units are built and nothing is kept in the worker or
  the five-year snapshot cache. A year already held, or being fetched for the screen, is reused instead. The warm-up window is
  the 6 years nearest the current time (`WARM_YEARS`, counting the pair on screen), followed as the slider moves; it was every
  year (30, or 12 on a small device). Expected on a default visit: about 4 further years, ~4-5 MiB, almost no worker time (was
  28 years, 67 MiB, 109-145 s of worker). **Not yet re-measured**: run `node scripts/measure-warmup.mjs --seconds 120` after
  deploy and fill in a row here. The cost is that scrubbing far and fast now waits for a year's image where it used to find
  it warm; the pair on screen still starts its full request, so zooming in is no slower.
- **A year that would not load was asked for without end (fixed here).** On 29 Nov the edge held a 404 for
  `humans_1950.webp` (Steady 70d2801a; it had cleared by 30 Nov). Once the warm-up reached it, a default visit to prod sent
  443 requests for it in 120 s (and about as many for its land-use map), kept on while the tab was open, and never warmed
  the years after it. With the fix and the same 404: 1 request, all 30 years (`usePresenceLayers.test.ts`).

### Frame rate: measured under load (about 10 concurrent jobs)

**These readings do not settle the 50 fps panning target, or say which feature is costly.** Re-measure on a quiet machine:
Steady 381529e6.

`node scripts/measure-fps.mjs` (new): headed Chrome on prod, 1440 × 900 at 2× (Retina), 29 Nov 20:33-22:32. Per load:
`still` = 3 s untouched, `pan` = a 4 s drag over new ground, `again` = the same drag once more. Load is the 1-minute load
average per core (1 = every core busy); Will was also using the machine. No page errors.

All defaults on:

| scene | zoom | still | pan | again | load/core |
|---|---|---|---|---|---|
| Rome 1000 BCE | 10 | 24.5 | 6.7 | 13.7 | 2.3 |
| Memphis 3000 BCE | 10 | 28.3 | 9.9 | 11.8 | 2.2 |
| Amazon 1000 CE | 10 | 16.2 | 6.0 | 3.3 | 2.4 |
| Alps 1000 CE | 10 | 6.1 | 4.9 | 4.4 | 1.1 |
| Rome | 13 | 1.3 | 0.7 | 0.7 | 0.9 |
| Memphis | 13 | 7.6 | 8.2 | 4.8 | 2.2 |
| Amazon | 13 | 1.3 | 4.2 | 1.0 | 3.5 |
| Alps | 13 | 7.1 | 2.9 | 0.7 | 2.5 |
| Rome | 15 | 8.4 | 2.6 | 0.3 | 2.6 |
| Memphis | 15 | 0.3 | 2.8 | 15.8 | 1.8 |
| Amazon | 15 | 19.7 | 12.6 | 21.0 | 1.9 |
| Alps | 15 | 1.2 | 0.7 | 3.5 | 1.5 |

Each feature off in turn, Rome at zoom 13, one load each (the run stopped before its closing default and before Memphis):

| off | still | pan | again | | off | still | pan | again |
|---|---|---|---|---|---|---|---|---|
| nothing | 13.4 | 10.2 | 2.3 | | `routine` | 0.6 | 5.0 | 1.2 |
| `sky` | 4.2 | 2.7 | 0.2 | | `avatar` | 0.6 | 3.4 | 0.1 |
| `trees` | 0.1 | 2.7 | 0.8 | | `ice` | 9.4 | 1.6 | 0.4 |
| `fields` | 12.4 | 2.7 | 2.1 | | `pastwater` | 0.2 | 0.1 | 0.2 |
| `shelters` | 0.7 | 0.2 | 2.5 | | `terrain_tiles` | 0.2 | 0.1 | 3.0 |
| `smoke` | 8.8 | 3.8 | 1.5 | | all of the above | 34.9 | 6.3 | 6.0 |
| `ground` | 0.8 | 2.4 | 0.5 | | `close3d` | 4.4 | 2.2 | 1.4 |
| `weather` | 0.3 | 0.4 | 0.2 | | | | | |

- Every default pan was under 50 fps (0.7-12.6). That is what a visitor would get on a Mac this busy, not what the app does
  on an idle one.
- **The noise is far bigger than any feature.** The same default view (Rome, zoom 13) panned at 0.7 fps in one run and 10.2
  in the other, and turning a feature off often read slower than leaving it on. Load average did not predict it.
- The zoom 10 loads waited out the 90 s cap because the tool looked for the wrong layer there (fixed afterwards); their frame
  rates are real readings.
- One later load of the default Rome zoom 13, headless full Chromium, 30 Nov at 1.2 per core: still 57, pan 25, again 47.

### Flag sweep on prod data

`verify-flags.mjs --strict --base https://footsteps.willhs.me`: 198 loads, 190 passed. `pastwater`, `spread` and
`terrain_tiles` ran with their real data (no 404 from any of them). The 8 failures: 7 at globe 1900 on the cached 1950 404
(3 of them also 502s while prod redeployed mid-run) and 1 failed Cloudflare beacon socket. Rerun after the deploy: the
beacon load and 3 of the 7 passed; 4 failed on the 1950 404 only (plus one 502 from the anthropology API that did not
repeat). Once the cached 404 had cleared (30 Nov, prod at c4b9b1d) all 7 globe loads passed. No app error or blank map.

### Visual baselines

History: `pnpm visual` no longer keeps baselines ([visual-regression.md](visual-regression.md)).

Re-baselined on 29 Nov by e9b8a96; then 10 of 11 scenes differed again (0.6-9.7%) because fd11f8c and 9428799 changed the
past-water and ice notes and the group count. Outside the left column of panels, 0-10 pixels differ (61 in the person
scene). Re-baselined; 11 of 11 pass.

Looks wrong (seen on prod with the full default view, or in the baselines):

- Nile, zoom 9: desert sand ripples read as kilometre-wide corrugation. Steady 68ff39da.
- Britain, 50,000 BCE, zoom 7: a blocky blur. Steady ddf97c05.
- Alps, zoom 13: faint straight seams in the snow (cause not found in code: snow line and edge normals are already tile-independent; needs a live render); the "Band of 1" card is fixed (groupPeople is the size as drawn). (A flat
  grey half-screen seen there under load was only tiles still arriving.) Steady 729bc308.
- `pnpm visual` leaves `spread` and `terrain_tiles` off, so its Doggerland scene says nobody is there while prod's default shows
  foragers.

### Prod data against main

| data | state |
|---|---|
| `grid/adjusted/` (7 images) | byte-identical to a build of main |
| terrain, terrain/detail, pastwater, habitat, grid | published and the right file type (full `scripts/smoke.sh`: 346 ok, no warnings); not compared with a build |
| modelled people, 100,000-11,000 BCE | was stale (48 of 90 years differed; at 40,000 BCE the Philippines box had 1,339 people on prod, 26,514 on main). **Republished 2026-12-06** (Steady d357b4fd): all 90 public files under `/grid/humans_{year}.webp?v=2` are byte-identical to a build of main. [prehistory-population.md](prehistory-population.md) |
| `food/food.json` | was stale (31 of 1,370 cells differed). **Republished 2026-12-06**: `/food/food.json?v=2` equals a build of main. [food.md](food.md) |

The two stale ones are republished under new `?v=` URLs (`MODELLED_GRID_VERSION`, `useFood.ts`), so no Cloudflare purge was needed for visitors on the new code.

## Biggest remaining costs

- **A zoomed deep link is limited by bandwidth**: the older year's people and land use (1.5 MB) and `settlements.json`
  0.6 MB (gzipped) must arrive before the groups.
- **JS**: React + Next runtime, deck.gl, luma.gl, and `wgsl_reflect` (35 KiB on the wire; luma.gl's WebGPU shader
  reflection, unused on WebGL; a stub alias could drop it, untested).
- **Long tasks**: ~150 ms on the phone profile (~220 ms for a deep link), during script evaluation and deck.gl start-up.
