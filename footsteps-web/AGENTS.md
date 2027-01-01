# Footsteps web frontend

Next.js 15 App Router + React + TypeScript + deck.gl + Tailwind. The app is a
static export (`next.config.js`, `output: 'export'`), served by Caddy on budgie.
Read the root README and `.gent/rules.md` for data acquisition and deployment.

## Rendering and data

Adding a close-up layer, a dataset or a rule about the past: start from its guide in [docs/guides/](../docs/guides/).
`lib/guards/` holds codebase-wide checks for [repeat mistakes](../docs/guides/common-mistakes.md): the close-up label, dry
ground, lazy loading, load caches, proof-script flags, spot rules, styles and file size (25 KB a source file). When one fails, fix the code; its recorded lists only shrink.

Styles are Tailwind utilities on the part's own elements. A style that several parts share, or that utilities cannot say,
goes in a `.css` file beside its owner (`components/ui/panel.css`, `PhoneSheet.css`), imported by `app/globals.css`, which
holds only page defaults and shared colours and sizes (`--ov-*`): use those rather than typing a value again.

- `components/footsteps/FootstepsViz.tsx`: globe composition and mode selection (with `views/MapCamera.tsx`, `hooks/usePageFlags.ts`, `hooks/viewContext.ts`, and the on-screen display: `docs/design/hud.md`, read it before adding a panel, a note or a key).
- The default people view loads `/grid/humans_{year}.webp` through
  `components/footsteps/hooks/useGridLayer.ts` (decoded in a worker, cached per year; only the map imports it, and each job
  has its owner: `hooks/useYearGrid.ts`, `gridLoader.ts` (what is drawn first is never asked of its whole-year worker), `useUnitMorph.ts`, `useStreetScene.ts`, `useGridDots.ts`, `layers/groupsInView.ts`)
  and picks its look from zoom (`hooks/peopleView.ts` `ZOOM`): firelight far out (`layers/FireLayer.ts`),
  cross-fading to Units from 5.6 to 6.4; only a share of the groups is drawn there (`groupsShown`), growing to all of them at zoom 8, so one
  step of zoom never fills thin country; from 7 unit marks are clickable. Units are built only for a
  region around the viewport (`hooks/unitRegion.ts`), so a pan inside it costs nothing.
  Zoom changes uniforms/opacity, never the uploaded marks. `layers/units.ts` builds
  bands, villages, herding camps and city glow; in-cell positions are invented and deterministic. One shader draws a unit
  as a fire far out, its kind's sign (fire, tent, house, town) from about zoom 7, and its households at their real spread once
  the footprint outgrows the sign (`layers/unitMorphVertex.ts`, `MorphScatterplotLayer.ts`); never a flat disc.
  The kind and colour come from each cell's way of life (`lib/waysOfLife.ts`): `gridData.ts` loads
  `/grid/landuse_{year}.png` (HYDE years only) beside the population image and classes each cell
  (`GridData.ways`); `FireLayer.ts` colours the far-out fires the same way, from `LOOKS`.
  `unitMorphVertex.ts` reads a mark's kind from its colour, so `waysOfLife.test.ts` pins the palette.
  Copy `../data/tiles/grid/landuse_*.png` into `public/grid/` for local dev.
- The settlement model places every group in Units (the grid worker builds it; `cellsOnly` reads the cells without it). It ranks spots inside each cell (`layers/siteRanking.ts`, by the ordered rules of `layers/siteRules.ts`; one ranker per worker, cached by cell id; reads `/sites/site_terrain.webp` and
  `/water/water_distance.webp` through `readChannels` in `hooks/gridData.ts`): group *k* sits at spot *k*, off the sea and lakes at the year's sea level. If those images fail to load, groups take invented places.
  `components/footsteps/layers/settlementSites.real.test.ts` is the gated real-data count (docs/ops/site-terrain.md "Measure").
  Also in the model: `layers/households.ts` packs a group's people into households of about 4-5 at street zoom (`peopleForMorph(..., 'households')`), and `lib/regionalGroup.ts`
  gives the hovered place a regional-group hover-card line (the soft tint was removed 2026-11-28) (docs/ops/settlements.md "Households and a regional group").
  Farming groups also follow their analogs' EA030 pattern (`layers/settlementLayout.ts`: scattered, hamlet cluster, villages apart), and `lib/rankSize.ts` + `hooks/useLargestSettlement.ts` add the hover card's
  "largest settlement around here" line (assumed rank-size exponent, labelled imagined; docs/ops/settlements.md "Farm layouts and the largest settlement").
  Towns and named cities (`lib/townPlan.ts`, `docs/ops/settlements.md`) draw one of four seeded street forms around a market square, keep roofs off the lanes, and put a thinned walking crowd along them (`layers/peopleGen.ts`, `lib/routine.ts`).
- People have one owner per job, in `components/footsteps/layers/`: `peopleGen.ts` (who stands where), `personCard.ts` (the card's words) and
  `PeopleLayer.ts` (drawing: footprints and the top-down figure). Clothing is `lib/wardrobe/` (docs/ops/avatar.md "The wardrobe").
- Unit marks represent at least 15 people. A cell with fewer people than one group holds one whole group
  (band/camp/village size) with probability people ÷ group size, seeded per cell (`groupsIn` in `layers/settlementUnits.ts`,
  the settlement model too since 2026-12-25): never one group per populated cell, which draws the cell grid as an even carpet. Individual people use the
  nearer year-morph endpoint, skip absent groups, and include an adult per group.
  Portraits wait for the atlas (up to 2.5 seconds), then keep that illustration;
  late atlas responses cannot replace it. Day requests are scoped to the person.
  The portrait's palette (skin, hair, clothing, hair style) lives in `lib/avatar.ts` `portraitLooks`, shared with the 3D figure:
  its random draw order is the SVG's, so do not reorder draws (the `rome-1000bce-person` visual scene catches it).
- The close-up scene is built in one place: rules in `lib/closeUp.ts`, the finished `Close3DLayer` in
  `components/footsteps/hooks/useCloseUp.ts` (ground data in `useCloseUpGround.ts`). Add new close-up props and flag combinations there;
  a new thing on each ground tile is a `TileFeature` in `layers/close3d/features.ts` (the list is the draw order), not a new `Close3DLayer` prop;
  do not clone the layer by id or combine its flags in `FootstepsViz`.
- The 3D person (on by default, `?avatar=0` off; docs/ops/avatar.md): the card shows a rigged CC0 3D person (`overlays/Avatar3D.tsx`; `avatarScene.ts` joins
  `avatarBuild.ts`, `avatarMove.ts` and `avatarStage.ts`; three.js, loaded through `overlays/avatarLazy.ts`, never in the first load) built from `avatarSpec` (body by sex and age, stoop, hair mesh,
  colours). Assets in `public/avatar/` come from `../footstep-generator/avatar/build.mjs` (pinned sha256, vertex colours, no textures).
  `node scripts/avatar-shots.mjs <dir>` shoots three people flag off/on and measures bytes, first frame and fps.
- `?mode=units|grid` is a debug override and shows the mode button.
- A file the app fetches, decodes and keeps goes through `lib/loadOnce.ts` (`once`, `loads`, `recent`): shared, retried after a
  failure, limited if asked. Never catch inside the load (the fallback would be kept). An image that carries numbers is read
  with `lib/dataImage.ts`. `pnpm check:browser --only fetch-cache` checks a failed fetch recovers and close-up memory stays bounded.
- One owner per layer rule, held by ESLint: every image on the map is a `layers/ViewBitmapLayer.ts` (a plain `BitmapLayer` vanishes on the globe), how a layer sits against the ground is a name from `layers/stacking.ts`, and time between two data years is `hooks/usePairProgress.ts`. When a note about the year shows: `lib/datedNotes.ts`.
- A change that must not move a pixel: `node scripts/map-layers.mjs` compares every layer, input and pixel of 20 views between two builds.
- Close-up 3D (default; `?close3d=0` keeps the map flat): from zoom 8 in the flat map, seen from straight above (it never tilts by itself; a right-drag tilts it), `layers/Close3DLayer.ts`
  (elevation tiles one zoom coarser at `MESH_STEP` 2, over both S3 hostnames `DEM_TILE_URLS`; every elevation tile is loaded, decoded and cached by `lib/demTiles.ts`, which also answers `heightAt` for the drawn tiles, far tiles merged by `lib/demLod.ts`, meshed a frame's budget at a time; `docs/ops/close-up-scene.md` "How the ground streams in")
  draws a 3D landscape per Terrarium elevation tile: relief ×1.6, water flat at the year's sea level (sea, past water and ice for a year come from one `WorldAt`, `lib/worldAt.ts`: a point query, a tile mask and one key; ask it rather than combining them; nothing may stand in a drawn river, `lib/riverBanks.ts`, so a new thing placed on the ground asks `world.banks` or takes `banks` too), colour from the era
  image with a baked hillshade, sand, rock and snow, and biome trees (`layers/TreeLayer.ts`, `?trees=0` off; placement invented and
  the screen says so). Biome surface detail in the ground's fragment shader (on by default, `?ground=0` off;
  `layers/groundDetail.ts`, a deck.gl extension reading two numbers per vertex from `lib/close3d.ts` `coverFor`; `docs/ops/close-up-scene.md`). Weather (`?weather=0` off) adds cloud shadows (cover from the place's Beyer rainfall) and gusts in grass and reeds through the same extension (`lib/weather.ts`, uniforms only; `?still=1` freezes it; `scripts/weather-shots.mjs`). All deck.gl packages must resolve to the same build
  (ES modules since task 0014, so they tree-shake; `next.config.js`): a CJS/ESM mix gives two luma.gl shader assemblers and the shaders lose deck.gl's hooks.
  `Close3DLayer` loads on first use (`useLazy`, prefetched after first people): never import it statically. A hidden browser
  pane gets no animation frames, so deck.gl only redraws on input there: force frames when testing headless.
- `pnpm visual` is the screenshot regression: ten fixed scenes (globe, Units, Grid, close-up 3D, empty view, other humans, hover card, a selected person, phone) on real data and GPU, shot on this checkout and on where it left main. **Run it before committing any change that can move pixels** (it builds both; run it in the background); `visual-out/<scene>.diff.png` shows what moved. There are no committed baselines. `?still=1` stops the time-based animation for it (`lib/still.ts`). Not in CI (no GPU, no data). `docs/ops/visual-regression.md`.
- `pnpm smooth` is the optional smoothness suite: it zooms in and drags the time bar over seven fixed journeys and fails on sudden colour changes, dark dips and heavy stutter, with no baselines. Run it after a change to the ground, the sea, tile loading or time transitions. Not in CI. `docs/ops/smoothness.md`.
- First visit ([docs/ops/first-visit.md](../docs/ops/first-visit.md)): the opening view (`OPENING`, `lib/constants.ts`), one-line hints
  (`lib/hints.ts`, `?hints=0`), `/about` (rows in `lib/datasets.ts`; **every `docs/ops/*.md` needs a `datasets:` frontmatter line**,
  tested), the share card (`scripts/share-card.mjs`). Whose a year's counts are, and what kind of claim: `lib/provenance.ts` (`yearSource`, `provenance`; never "HYDE" past 1900).
  `pnpm check:browser --only first-visit` drives it.
- URL flags: [docs/ops/flags.md](../docs/ops/flags.md) lists every query parameter the app reads (default, what it does, its ops doc, reviewed or not), pinned by `lib/flags.test.ts` against the source (add a flag to `scripts/flags-lib.mjs` `FLAGS` and that page, or the test fails).
  `pnpm check:browser --only flags` loads six scenes with no flags, each flag alone, and every opt-in flag together (~25 min) and fails on console or page errors, failed requests that are not known-optional data, or a blank map. Run it after `pnpm build` when you add a flag or touch layer setup.
- Terrain colour close in: `layers/TerrainDetailLayer.ts` draws the 500 m photo pyramid (`/terrain/detail/{z}/{x}/{y}.webp`, z3–8,
  a manifest says which tiles exist) recoloured by the two era images on the GPU (`recolour` in `lib/terrainDetail.ts`, GLSL twin
  `RECOLOUR_GLSL`: change one, change the other); `Close3DLayer` loads the covering tile per ground tile for its vertex colours.
  On by default (`?terrain_tiles=0` off). `node scripts/terrain-detail-shots.mjs out <dir>` takes before/after shots.
- `node scripts/terrain-bench.mjs` is the terrain scoreboard (`--query terrain_tiles=0` compares a flag on one build; time to detail, fps, long tasks, bytes, texel px over fixed camera paths, `--compare old.json new.json`); run it on a quiet machine before and after any terrain change. `docs/ops/terrain-bench.md` has the baseline.
- `node scripts/first-load.mjs` is the cold first-visit scoreboard (`docs/ops/first-load.md`): JS bytes, first globe and first people (User Timing marks from `lib/firstLoadMarks.ts`), long tasks, desktop and fast 4G; `--base URL` for prod, `--flags` checks each opt-in loads its code and the default visit does not.
  Close-up and opt-in code loads through `lib/lazyModule.ts` (`lazy`/`useLazy`) or `next/dynamic` behind its flag; keep new opt-in features out of the first load the same way. The head preloads the opening year's images (`lib/firstLoadPreload.ts`), and the grid worker answers a year's grid before its units (`loadGridData`), so the firelight never waits on the settlement model.
  The first draw waits only for the years that show (`drawnYears`), a far-out view holds the settlement model until then (`holdBuilds`), a zoomed-in link holds what places the groups until its people are in (`holdGroups`), builds the view from site and water tiles (`lib/tiledRaster.ts`) before the whole map from the whole images, and a new prefetch or warm-up goes behind `afterFirstView`. CI holds the first-load JavaScript (`pnpm check:first-load-js`).
- `node scripts/measure-view.mjs <base-url> <out-dir>` screenshots 10,000 BCE/1000/1900
  and measures pan/scrub fps on the real GPU. Like the other
  verify/bench scripts it runs headless (60 rAF/s on the Metal GPU, so it never steals focus); `HEADED=1` shows the browser.
  Do not trust a frame rate from Playwright's default headless shell: on 2026-11-29 it gave a blank page about 24 fps. For fps,
  launch with `channel: 'chromium'` and read a blank page first, as `scripts/phone-check.mjs` does (`docs/ops/mobile.md`).
- The 90 modelled pre-HYDE images (100,000–11,000 BCE, 0.5°) come from `../footstep-generator/prehistory_population.py`
  and load through the same path (`/grid/humans_{year}.webp`); `gridData.ts` decodes each as 6 × 6 cells of HYDE's grid so ids, glow
  and the year morph line up. `lib/provenance.ts` splits people by `yearSource(year)` (model, HYDE, adjusted spread, the 1950–1970 blend, GHS-POP) into a tier, `tierAt(time)`: `'measured'` (HYDE, from 10,000 BCE) or `'modelled'` (`'imagined'` is the third tier, for what is drawn to look plausible); no other file compares a year with HYDE's edges;
  modelled screens say so (time bar, place card title, "How we know this"). 'Imagine their day' and the portrait work for them
  too (the atlas reaches back to 100,000 BCE); the day card then says "Speculative · modelled people" and why (`PersonDay`'s `modelled` prop).
  Copy `../data/tiles/prehistory/humans_*.webp` into `public/grid/` for local dev.
- The WebPs are produced by `../footstep-generator/grid_image.py` from local HYDE 3.5
  grids. Keep the log encoding, `LEVELS` and `MAX_PEOPLE` aligned with `lib/peopleLevels.ts` (`levelToPeople`, `peopleToLevel`).
- `lib/constants.ts` defines the years: 30 HYDE ones (`HYDE_YEARS`, alias `TARGET_YEARS`, 10,000 BCE–1900 CE), and `PEOPLE_YEARS` adds the 90 modelled
  ones before them and the `MODERN_YEARS` after (1950–2025).
- The place card is on by default while hovering (`?hover=0` hides it) (`overlays/PlaceCard.tsx`, facts from `hooks/usePlaceFacts.ts`): people and how they lived, habitat, climate and more under the cursor. A click keeps the same card open.
  With no pointer that can hover (`useHoverPoint`'s `touch`), a tap shows it, or the dwelling or other-human mark tapped, inside the details panel
  (`cardColumn.ts` `tapped`). Anything new that is hover-only needs the same. A `title=` explanation shows on tap by itself (`components/ui/TouchTitles.tsx`; add the `ov-tip` class so touch users see it is there). Small screens, 44 px targets and the sheet layout (on by default, `?sheet=0` off, `components/ui/PhoneSheet.tsx`): `docs/ops/mobile.md`; `pnpm check:browser --only phone-layout` drives them.
  When no one is in view (zoom ≥ 4, flat map, data loaded) the column says so (`lib/emptyView.ts`: people per cell in the view box, other-human bands), checked 400 ms after the view settles.
  Nothing follows the cursor: the left column shows one thing at a time (a hovered other-human site/band, else the place card), above the time bar.
  `cardColumn.ts` decides which card shows and `overlays/CardColumn.tsx` draws it; only that file may import a card (`lib/guards/cardColumn.test.ts`).
  `lib/hoverCard.ts` decides the words, `lib/habitat.ts` reads the lookups (`public/habitat_meta.json` holds the encoding),
  `hooks/useHoverPoint.ts` is the desktop-only, per-frame pointer tracking, and `hooks/useHabitatLookups.ts` fetches the
  `/habitat/*.webp` images lazily. The "animals here" row (`lib/fauna.ts`, `hooks/useFauna.ts`) reads
  `/fauna/species.json` and one 30° block `/fauna/r_{row}_{col}.json` on first hover over it (`../footstep-generator/fauna/export_web.py`;
  copy `../data/tiles/fauna/` into `public/fauna/`). Up to 4 large animals, labelled modelled; none over sea or ice. Copy `../data/tiles/habitat/` into `public/habitat/` for local dev (docs/ops/habitat-lookup.md).
  The food row (on by default, `?food=0` off; `lib/food.ts`, `hooks/useFood.ts`) lazily loads `/food/food.json`; export with `food/export_web.py` (docs/ops/food.md).
  The card's top picture is an imagined, pre-painted scene (`lib/groundScene.ts` picks it from biome, date and way of life;
  `public/ground/` holds the WebPs and `index.json`; only listed scenes show). See docs/ops/ground-view.md.
- Featured person: at street zoom (people at least half faded in, flat map or close-up), the left column shows someone in frame without a click (`overlays/FeaturedPerson.tsx`, picked by `lib/featuredPerson.ts`: kept while well inside the frame, else the one nearest the middle, so zooming in narrows the choice; keyed by place, never by `Person.id`, which counts people in view). It replaces the place hover card there; clicking it opens the full person panel. Portraits are seeded by the person's spot (`Person.gait`), not `id`, so a person keeps their look as the view moves. The panel shows the 3D person (docs/ops/avatar.md).
- Name tags (Marauder's Map): from zoom ~16.6 (full at 17.4), flat map only, each of up to 150 people nearest the view centre
  gets a tag "script name · role, age" ("𒀭𒈾 Anna · potter, 34") beside their newest footprint. Imagined, like the people (the person card says so).
  Village names show from zoom 9.5 ([docs/ops/names.md](../docs/ops/names.md) "On the map").
  The tag follows the walker because `lib/gait.ts` is a TS port of the footprint shader's `gait` GLSL in `layers/PeopleLayer.ts`:
  **change one, change the other** (`lib/gait.test.ts` pins values). The one thing they do not share is the hash `h`: GPU `sin` of a
  big number differs between cards, so `gaitSeed` computes it in TS (`Person.gait`) and the shader reads it as an attribute.
  `layers/personTags.ts` picks the tags (pure; skips overlaps in screen space, prefers people tagged last time, drops tags that a
  tilted view draws smaller than `MIN_TAG_SCALE`) and `layers/mapLabels.ts` the village names; `overlays/MapLabels.tsx` draws both
  as HTML over the canvas (the browser must shape Arabic and Indic names; deck.gl's `TextLayer` cannot) and re-runs every 200 ms
  while people are tagged. Everyone drawn at the nearer data year can be tagged. `?tags=0`
  turns them off (compare frame rates; measured ~140 fps both ways at zoom 17.5, flat and 3D, in a 1500 CE village on an M-series Mac).
- Daily routine (on by default, `?routine=0` off; `lib/routine.ts`, docs/ops/routine.md): each person at street zoom is asleep, at the hearth,
  playing (children 5-12) or away on a trip (gathering, hunting, fishing, fields, herding, water and wood, visiting another camp) by the *local sun time*
  (`lib/sunTime.ts`; today's date and clock, the slider's year has none). A `DayPlan` per person per sun-clock hour (`planOf`, seeded by the spot hash `Person.gait`, not the id)
  reaches the footprint shader as two vec4 attributes (`routineProps` in `layers/PeopleLayer.ts`) and the shader runs `stateAt` itself per print (asleep = still, paired feet; out/back = straight road at 1.2 m/s; there = small loop
  at the destination). **`stateAt`/`routineGaitAt` (TS) and the `gait` GLSL are one piece of maths: change both** (`lib/gait.test.ts`, `lib/routine.test.ts` pin values).
  Name tags follow people along their trips (`chooseTags` `routine`), the person card adds "Now: gathering, about 2 km from camp. Imagined: …" (`describePerson(p, ms)` in `layers/personCard.ts`).
  Pattern modelled from time-use studies (hours in `lib/routine.ts` must equal `time_use.yaml`; a test reads `time_use.json`), this person's day imagined; sources and what is assumed are in docs/ops/routine.md.
  The time-of-day dial in the map controls (`components/ui/TimeOfDayDial.tsx`, `lib/timeOfDay.ts`) replaced the Day/night switch: it sets one sun for the whole Earth from the local hour it is turned to at the view's centre, so panning and zooming never move the night side (default 10:30; `?hour=22` opens at 10 pm), and the light, night shading, firelight and routine follow.
  `?utc=6.5` starts the sun clock at 06:30 UTC and `?warp=60` speeds it up (`lib/solarClock.ts`; also moves the night shading) until the dial is turned, for checking day and night.
  Our own and other kinds of human both use it; totals, ids and positions per group are untouched. A unit whose cell holds fewer than 15 people is still one whole group: at street zoom it is drawn as a typical group of its kind (band 30, camp 60, village 300; `nominalPeople` in `layers/peopleGen.ts`), members and dwellings alike, so it does not vanish when its fire hands over (fixed 2026-11-24).
- `components/ui/TimeBar.tsx`: time navigation, one fixed log-of-years-ago track. Its scale, key steps,
  typed-year parsing and speed-based fine drag live in `lib/timeScale.ts` (tested); the readout above it is
  `TimeReadout.tsx`. `?bar=old` still shows the previous two-strip `TimeNavigator.tsx` for comparison:
  delete it once the new bar is accepted. Derive year assumptions from constants rather than hardcoding counts in tests.

## Commands

Run inside `footsteps-web/`:

```bash
pnpm install
pnpm dev                 # port 4444
pnpm lint
pnpm exec tsc --noEmit
pnpm test --runInBand    # no `--`: it becomes a jest pattern, "No tests found"
pnpm build               # writes out/
pnpm e2e                 # Playwright; see playwright.config.ts
pnpm check:browser       # the browser checks this branch's changes need; --list only prints them
```

**Browser checks** ([docs/ops/browser-checks.md](../docs/ops/browser-checks.md)): run `pnpm check:browser --build` after changing
what the app draws or loads. It picks from `scripts/checks/` by the changed paths and names the picture and measurement
scripts (`scripts/*.mjs`) to run by hand. NOT RUN is not a pass: say which. Every script is listed in `scripts/registry.mjs`;
add new ones there.

For local data, copy `../data/tiles/grid/humans_*.webp` into `public/grid/`.
Missing files prevent population rendering. Serve `out/` with a static server for
production checks; `pnpm start` is not the static-export serving workflow.

## Change guidance

A new control, card, panel or moving thing follows `docs/design/hud.md` "Keyboard and screen reader": names (lint checks),
`components/ui/Dismissable.tsx` for what opens, `lib/motion.ts` (not `lib/still.ts`) for motion that only decorates.

Keep view/layer/hook logic in its existing feature modules. Memoize expensive
population transforms and layer construction. Do not add runtime server routes
for data already served as static assets. The images encode numeric values: preserve
their pixels (lossless only). Verify mode switching, slider scrubbing, population totals,
and zoom behaviour in the browser when changing rendering or data loading.

Pushing to `main` deploys the app: green CI builds `deploy/budgie/web/Dockerfile` (same-origin data URLs)
and Watchtower on budgie pulls it (README "Deployment"). `scripts/deploy-budgie.sh` publishes the data,
which is not in git.
`scripts/smoke.sh [base-url]` checks HTML and data signatures, not rendered pixels.

## Hearth smoke and firelight

- On by default, `?smoke=0` off (`lib/hearths.ts`, `layers/SmokeLayer.ts`, `hooks/useSmokeLayer.ts`): one hearth per household in view (same places as the dwellings, from `useGridLayer`'s `hearths`), a GPU-animated smoke plume and, by the local sun clock, a flickering pool of light. Top-level (not inside a Close3D tile); in the close-up the hearths, like the people, stand on the drawn ground (`drawnGroundZ` in `lib/demTiles.ts`, which with the year's `WorldAt`, `lib/worldAt.ts`, also drops hearths over sea, past water or ice). `scripts/smoke-shots.mjs` takes the proof shots. See `docs/ops/close-up-scene.md`.
