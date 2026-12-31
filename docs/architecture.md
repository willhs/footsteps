---
id: architecture
type: reference
purpose: "What each part of Footsteps is, file by file: the app, the datasets and their generators, the API and deploy"
updated: 2026-12-27
---

# Architecture

Read the entry for the area you are touching, then its ops doc in `docs/ops/`. Paths are repository-relative. A new
subsystem gets its entry here, not in the root `AGENTS.md`, which every agent session loads whole.

- `footsteps-web/`: Next.js 15 static export (`out/`), TypeScript, React, deck.gl,
  Tailwind. No application server in production.
- The people view is chosen by zoom: firelight far out, Units (bands, villages, herding camps,
  city glow) for the cells around the viewport closer in. Each populated cell has a way of life
  (forager / farmer / herder / urban) read from HYDE land use, gated by whether a crop or herd animal had arrived (`footsteps-web/lib/waysOfLife.ts`, the one owner of both questions: the marks, fires, card, its picture,
  fields and herds all ask it; `docs/ops/grid-images.md`); it sets the kind of group and the colour. Crowded places where crops had arrived read as farming even where HYDE records
  little or no cropland, and islands whose first settlers were farmers (`settled_by_farmers` in `lib/firstSettlement.json`) are never foragers: one
  rule for the map (`classifyCell`) and the person cards' atlas. Units use the settlement model by default (group sizes and layouts from
  ethnographic analogs, ranked spots, households: `docs/ops/settlements.md`). `?mode=units|grid`
  is a debug override. Grid uses the same per-year population images.
- **Flags:** kept features are on by default and read as off switches (`?name=0`). Opt-in: `theirgroup`, `knew`, `lived`,
  `herds`, `wild`, `follow`, `sound`, `coast`. `docs/ops/flags.md` lists every flag.
- Close-up 3D: from zoom 8 on the flat map the ground is drawn as a 3D landscape, seen from straight above (bird's-eye at every zoom; it never tilts by itself as you zoom, a right-drag tilts it by hand) (`footsteps-web/components/footsteps/layers/Close3DLayer.ts`,
  `lib/close3d.ts`): Terrarium relief, water at the year's sea level, era-image colour with the colour pyramid's detail; `?close3d=0` keeps it flat.
  The steps in and back out are one table, `lib/closeUpSteps.ts` ([going in and coming back out](ops/close-up-scene.md#going-in-and-coming-back-out-2026-12-27-task-0039)).
  On top, each on by default: biome trees (`?trees=0`, `layers/TreeLayer.ts`, imagined); biome surface detail in the ground shader (`?ground=0`: grass,
  canopy, sand ripples, cracked ice, reeds, rock; `components/footsteps/layers/groundDetail.ts`; the note says "surface imagined"); imagined weather in the
  same shader (`?weather=0`, `lib/weather.ts`); light from the local sun clock, haze into a CSS sky backdrop and moving water (`?sky=0`, `lib/sky.ts`,
  `layers/skyLight.ts`; lifts the camera over high ground, `hooks/useGroundLift.ts`); fields, gardens, terraces, corrals, grazed grass and worn paths
  round each group (`?fields=0`; `layers/fields.ts` says where land goes, `layers/fieldShapes.ts` its shape, `layers/fieldCrops.ts` what grows
  and every colour, `layers/fieldsDrape.ts` drapes per elevation tile, `hooks/useLand.ts` reads 5′ HYDE
  cropland and the food table: extent modelled, layout imagined), and behind `?herds=1` (off until reviewed) domestic herds by herding camps and villages (`layers/herds.ts`:
  which animals from the food table, the rest imagined).
  See `docs/ops/close-up-scene.md`.
- `footsteps-web/lib/firstSettlement.ts`: islands HYDE peoples before their first settlers (Iceland, Faroes, Galápagos, Canaries, Madagascar, Hawaii, Caribbean...) are left empty before a cited year (`gridDataFrom`). Research 0015.
- One corrected world: the map's corrections are named steps run in one fixed order, `CORRECTION_STEPS` in `footsteps-web/components/footsteps/hooks/correctWorld.ts` (unsettled, missing islands, spread, region totals, continental shares, core areas, classify, renormalise; `gridDataFrom` calls it; `classify` asks `waysIn` in `lib/waysOfLife.ts`). `footstep-generator/world_corrections.py` runs the same steps in the same order (`correct_world`) from the app's own tables for the anthropology atlas behind the person cards (`build.py people --base https://footsteps.willhs.me` refreshes its counts). `lib/worldCorrections.json` is exported from the TS tables by `lib/worldCorrections.test.ts`, and `lib/worldCorrectionsCheck.json` (`lib/worldCorrectionsCheck.test.ts`) is what the map draws for small synthetic worlds, plus every answer of `classifyCell` round its limits and a hash of what had arrived in every 1° cell and year; `tests/test_world_corrections.py` checks the port against both, cell for cell, and that the atlas was built with the current tables.
- `footstep-generator/grid_image.py`: HYDE density → people per cell → one ~1 MB
  lossless WebP per year in `data/tiles/grid/`. Browser decoding is in
  `footsteps-web/components/footsteps/hooks/gridData.ts`.
- Moving the map: `footsteps-web/lib/viewLimits.ts` (how far it may go, what counts as a zoom or a pan) and
  `footsteps-web/lib/keyboardPan.ts` (one frame of the WASD pan) are plain functions; `hooks/useGlobeViewState.ts` keeps the
  view, the key listeners and the frame loop.
- Shared links: `footsteps-web/lib/address.ts` is the only code that reads or writes the page's address: the view a link opens (year, place,
  zoom, hour, globe), how it is written, the saved choices in the page head. `hooks/useSharedAddress.ts` writes the view over the current
  history entry once the map rests. See [shared links](ops/shared-links.md).
- The people on the map (`footsteps-web/components/footsteps/`): `hooks/useGridLayer.ts` puts the looks together and is
  imported only by the map. Each job has its owner: `hooks/useYearGrid.ts` (the year on the page, and what stands in until it
  is in), `hooks/gridLoader.ts` (what is kept, which of two workers is asked, what waits for what), `hooks/gridLane.ts` (asking a
  worker: once, matched to its answer, failed if it dies), `hooks/useUnitMorph.ts` (the unit morph between two data years, and
  building the next pair ahead), `layers/groupsInView.ts` (which groups and towns are in a box; pure),
  `hooks/useStreetScene.ts` (people, dwellings, hearths and village names close in) and `hooks/useGridDots.ts` (Grid
  mode's dots and year cross-fade). `hooks/usePairProgress.ts` says how far between two data years the groups and the fires are
  drawn; `layers/stacking.ts` is the only place a layer's depth is set. The whole path, step by step:
  [task 0031](tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/findings.md).
- `footstep-generator/modern_population.py`: people after 1900, 1980–2025 from GHS-POP and 1950–1970 a rough blend (research 0021).
- `footstep-generator/terrain_image.py`: Krapp2021 biomes + Blue Marble colours + HYDE
  farmland → one ~200 KB Earth image per terrain year in `data/tiles/terrain/`, drawn
  cross-faded in terrain mode by `hooks/useTerrainLayers.ts`. See `docs/ops/terrain-images.md`.
  Close in (zoom 3–8, stretched beyond), `footstep-generator/terrain_tiles.py`'s one year-independent pyramid of the 500 m
  Blue Marble photo (`data/tiles/terrain/detail/`, ~138 MB, alpha = today's land) is recoloured per year on the GPU as
  `photo × era ÷ ref` (`lib/terrainDetail.ts`, `layers/TerrainDetailLayer.ts`; the close-up 3D ground uses the same rule),
  so scrubbing fetches no tiles. The fine texture on past eras is today's ground, labelled imagined. On by default (`?terrain_tiles=0` turns it off; zoom 4 is still ~0.37 s slower to full detail: docs/ops/terrain-bench.md).
- `footstep-generator/prehistory_population.py`: a MODELLED world population (Tallavaara NPP fit, Beyer climate,
  arrival table, scaled to a literature curve, blended into HYDE) → one 0.5° WebP per 1,000 years, 100,000–11,000 BCE,
  in `grid_image.py`'s encoding, plus `totals.json` (also copied to `footsteps-web/public/prehistory_totals.json`, which `lib/time.ts`
  imports for the counter's range). The app reads the WebPs through the same grid pipeline as HYDE's (`MODELLED_YEARS`, `PEOPLE_YEARS`
  in `lib/constants.ts`; `gridData.ts` upsamples 0.5° to HYDE's 5′ cells, giving a block's people only to its land sub-cells at the year's sea level). Its steps are the functions in `STEPS`, and every number declares a `Source` or a `Guess`
  (`provenance.py`, checked by `test_prehistory_sources.py`). `compare_published_totals.py` sets it against published estimates. See `docs/ops/prehistory-population.md`.
- `footstep-generator/habitat_lookup.py`: Krapp biome + Beyer temperature/precipitation per 0.5° cell per 1 ka step, and HYDE land use
  per HYDE year, as small lossless WebPs in `data/tiles/habitat/` (served at `/habitat/`) for the hover card (on by default, `?hover=0` hides it).
  See `docs/ops/habitat-lookup.md`.
- `footstep-generator/ground_images.py`: paints the hover card's imagined ground-view pictures (one 480 × 270 WebP per scene in
  `footsteps-web/lib/groundScenes.json`, via OpenRouter, run under `op-scope`), committed in `footsteps-web/public/ground/` with `index.json`.
  See `docs/ops/ground-view.md`.
- `footstep-generator/fauna/phylacine.py`: PHYLACINE 1.2.1 present-natural ranges + a cited extinction table (`losses.py`) →
  `data/fauna/fauna.json.gz`: large mammals per 1° cell per 1 ka step, 100,000 BCE–1900. A modelled dataset; the anthropology atlas reads it for big game before 10,000 BCE (`anthropology/deep.py`).
  See `docs/ops/fauna.md`.
- `footstep-generator/anthropology/ethnography.py`: D-PLACE (Ethnographic Atlas, SCCS, Binford, TEOW, ecoClimate) → 1,404 societies with 45 variables
  (`deploy/budgie/api/ethnography.json.gz`, committed) and `nearest_analogs` (`deploy/budgie/api/analogs.py`), the 3 most similar societies for a place,
  year and way of life, with a score and a plain "the ethnographic present is not the past" caveat. The day API puts them in the "Imagine their day"
  prompt as "like the X (recorded 1930s)" (`grounding.py`), beside measured adult hours from `anthropology/time_use.yaml` (exported to `time_use.json` by
  `time_use.py`). The prompt's facts stay under `limits.PROMPT_TOKEN_BUDGET`. See `docs/ops/ethnography.md`.
  Behind `?theirgroup=1` (off until reviewed; `footsteps-web/lib/theirGroup.ts`, `public/groups.json`) the clicked person's card shows "their group":
  what was recorded for the analog society their group was drawn from, labelled modelled.
- `footstep-generator/anthropology/languages.py`: Glottolog 5.4 (pinned sha256, CC BY 4.0) → a `languages` block per 5° cell in the atlas (families with language counts, the 3 nearest languages;
  sign, pidgin, creole, artificial, post-1500 transplanted and ancient written languages dropped) and `fields.languages` in the record for eras 1500-1900 only: a recorded baseline for about 1500 CE, never earlier.
  The hover card shows it from 1500 (`lib/languages.ts`, `hooks/useLanguages.ts`, `GET /api/anthropology?...&fill=0` which skips the model). D-PLACE societies carry their `glottocode`. See `docs/ops/languages.md`, research 0007.
  Expansions: `anthropology/languages_expansions.yaml` (cited colonial and deep-time expansions as 5° boxes; `checked`/`unverified` per row) → `languages_expansions.py` →
  `footsteps-web/public/languages/expansions.json` (6.6 KB), read by `lib/languageExpansions.ts` for an expansion line on the hover card (on by default, `?langs=0` off), never before 3050 BCE (5 ka).
- `footsteps-web/lib/names.ts`: imagined names for people and villages from a place, year and stable id (on person tags, villages and cards via `lib/nameBook.ts` and `overlays/MapLabels.tsx`; `?names=0` off), from `public/names/sounds.json` (`anthropology/name_sounds.py`: PHOIBLE, CC BY-SA 3.0, + WALS + Glottolog + `written_languages.yaml`). See `docs/ops/names.md`, research 0031.
- `footsteps-web/lib/scripts.ts` + `lib/scriptFonts.ts`: writes an imagined name in the script of its row; signs from `footstep-generator/script_glyphs.py` (hand-written per script in `glyphs/scripts.py`), one self-hosted Noto subset per script in `public/fonts/scripts/`, fetched only when shown, romanised name when the browser cannot draw it. See `docs/ops/name-scripts.md`.
- `footstep-generator/food/`: a cited table of 19 crops and 16 domestic animals (`food/crops/`, `food/animals/`: centres, first dates, spread fronts), pooled with the habitat
  tiles' HYDE land use and Krapp biome into `data/food/food.json.gz`: which domesticates were around each 5° cell per HYDE era, plus forager
  staples by biome. A modelled dataset (origins checked against DOIs on 2026-11-19; fronts and the rest say why they were not, see `checked` and `unverified`); read by the hover card (on by default, `?food=0` off). See `docs/ops/food.md`, research 0008.
- `footstep-generator/water_distance.py`: Natural Earth 10m rivers, lake centerlines and (non-saline) lakes v5.1.2 (pinned sha256, public domain) → one year-independent
  lossless WebP of great-circle distance to the nearest fresh water per HYDE 5′ cell (8-bit, metres = 2,000 km × (code/255)², code 0 = water in the cell),
  committed at `footsteps-web/public/water/water_distance.webp` (872 KB) with a `water_distance.json` sidecar. A static model input for placing groups
  (research 0012, part 2); read by `siteRanking.ts` (settlement model). Present-day courses; the Green Sahara is not modelled (`--extra-water` is the hook). See `docs/ops/water-distance.md`.
- `footstep-generator/site_terrain.py`: AWS Terrarium zoom-6 tiles + Natural Earth 10m land and lakes v5.1.2 (pinned) → one year-independent lossless WebP on a 2.5′ grid
  (`footsteps-web/public/sites/site_terrain.webp`, 2.4 MB, with a `site_terrain.json` sidecar): depth of each pixel's sea below today's, its sea share, a lake flag and a regional slope class.
  It and the water-distance image are also cut into 30° tiles (`image_tiles.py`), which `lib/tiledRaster.ts` reads for a close view's groups.
  In the settlement model (the Units view), `components/footsteps/layers/siteRanking.ts` ranks 16 candidate spots per 5′ cell, by the ordered rules in `siteRules.ts` (dry land first: flat × near fresh water × near the year's coast × a stable per-spot factor of 1 ± 0.35 that stops the ties lining up in rows, never sea or lake at
  `seaLevelAt(year)`) and `settlementUnits.ts` puts group *k* at spot *k*; cell totals and ids unchanged. Modelled rule, imagined spot.
  `site_check.py` counts groups in the sea against Natural Earth's polygons. See `docs/ops/site-terrain.md`.
- Past lakes and coasts: one data entry per place in `footstep-generator/past_water_places.py` (dates, levels, sources, uncertainty, shape) and one pipeline, `past_water_build.py` → mask, freshwater-distance patch and manifest in
  `footsteps-web/public/pastwater/`. Shapes: a flood from a seed (`past_water.py`; Mega-Chad's 329 m highstand, the Basin of Mexico lakes, plus `past_water_shore.py` for its finer close-up shore), published polygons (`past_water_lgm.py`, Europe at the LGM)
  and a traced figure (`past_water_mesopotamia.py`). **One** geometry and set of epochs is read by `terrain_image.py --pastwater`, the ranker's wet exclusion and distances (`siteRanking.ts`, epoch-keyed cache; groups
  with no dry spot are counted `unresolved`, never forced in or dropped), and the close-up lake plane (`lib/worldAt.ts`, through `lakePlaneFor`). On by default (`?pastwater=0` off); outside its epochs a place says
  nothing: geography unknown, not dry. `past_water_check.py` is the independent placement check. See `docs/ops/past-water.md`.
- `footstep-generator/ice_sheets.py`: PaleoMIST 1.0 ice margins (Gowan et al. 2021, PANGAEA doi:10.1594/PANGAEA.905800, CC BY 4.0; read by HTTP range from the 3.7 GB zip, sha256 pinned in
  `ice_sheets_sources.json`) for Eurasia (DATED-1 most-credible slices), North America and Patagonia → one lossless 2.5′ mask patch per (2.5 ka epoch, region), 0-80 ka, 99 patches, 353 KB,
  with `ice_sheets.json`, in `footsteps-web/public/ice/`. A year shows the NEAREST epoch, never interpolated; only the drawn overlay dissolves between epochs within 500 years of a window edge (`iceHandoverAt`); before 80 ka nothing. On by default (`?ice=0` off; `lib/iceSheets.ts`): a white
  overlay with a blue-grey edge over the terrain, an ice surface in the close-up (`lib/worldAt.ts` `dress`; no surface height), ice patches as extra exclusions in the ranker (`siteRanking.ts`,
  ids 101+ beside past-water epochs; cells all ice are counted `unresolved`), a hover row and a note. `ice.real.test.ts` checks no group on ice 25,000-10,000 BCE. See `docs/ops/ice-sheets.md`.
- `footstep-generator/holocene_shares.py` → `footsteps-web/lib/holoceneShares.json` (+ `lib/holoceneShares.ts`, applied per cell in `gridDataFrom`, on by default):
  one multiplier per continent box per year, 13,000-4,000 BCE. HYDE 3.5's 10,000 BCE continental split is a shrunken modern one (Africa 5%, the just-settled
  Americas 51%), so the blend from the pre-HYDE model drained Africa into the Americas; the table sets each continent's total to the forager model's share,
  fading to HYDE's by 3000 BCE (West Asia keeps HYDE's). Cell pattern inside a continent and the world total are unchanged. Modelled. See research 0016.
- `footstep-generator/hyde_climate_spread.py`: HYDE people moved within continent-scale regions by climate-then vs today (Green Sahara,
  exposed shelves), regional totals kept → `data/tiles/grid_adjusted/` for 10,000–4,000 BCE, served at `/grid/adjusted/`. Read by the grid pipeline
  by default (`?spread=0` off; `lib/adjustedSpread.ts`), labelled "Adjusted spread (modelled on HYDE)".
  See `docs/ops/hyde-climate-spread.md`.
- `footsteps-web/lib/dwellings.ts` + `layers/shelters.ts` + `public/dwellings.json`: close-up shelters, on by default (`?shelters=0` off). One dwelling per household of a group in view
  (and dense roof clusters for towns and cities), drawn by `Close3DLayer` as six low-poly instanced shapes standing on the Terrarium ground height, never on sea, past water or ice (`lib/worldAt.ts`). The TYPE is modelled from the house codes
  (EA079 plan, EA081 walls, EA083 roof) of the analog society the settlement model drew the group from (`Units.society` indexes the 15 KB table; `settlements.py --dwellings` regenerates it), or from two cited
  dug types (mammoth-bone huts, Near East mud-brick); the PLACE is imagined (where its household stands); the hover line says both and "the ethnographic present is not the past". See `docs/ops/settlements.md` "Shelters in the close-up".
- `footsteps-web/lib/demography.ts` + `lib/demography.json` + `lib/farmingOnset.json`: ages of people at street zoom, drawn from MODELLED life-course profiles (forager / early farmer / agrarian) chosen by way of life and regional crop onset, compiled from `footstep-generator/anthropology/demography.yaml` by `demography_asset.py`; the person card says "Modelled age structure; individual speculative". Herding camps keep a labelled generic structure. See `docs/ops/ages.md`, research 0006.
- `footsteps-web/lib/roleFacts.ts`: the one list of what people do close in: each role, what had to reach its place first, and where that date comes from. `layers/peopleGen.ts` swaps a role that is not possible yet for one that is, leaving everyone else as drawn. The narrower animal questions (sheep for a shepherd, a goat to draw, an animal to milk, one to ride or harness) are `lib/livestockGate.json`, written by `footstep-generator/food/gate.py` and read by `waysOfLife.ts` `keptAt`. `lib/routineEras.test.ts` walks every region and year against it. See task 0053's report. The same file dates the materials drawn (`canHave`: wool and felt, goat-hair cloth, linen) and what came by sea to the Americas, the Pacific and Australia (`old-world`, also stitched shoes). `lib/wardrobe/choose.ts`, `lib/dwellings.ts` `shelterSpec` and `lib/footwear.ts` check their own pick against it and draw what people there had instead. `lib/thingEras.test.ts` walks every region and year. What is still undated is listed in task 0054's report.
- `footsteps-web/lib/otherHumans.ts`: other kinds of human (Neanderthals, Denisovans, *H. floresiensis*, *H. luzonensis*): cited end
  dates (in step with `arrivals.yaml` `other_hominins`) and 24 key dated sites, plus guessed bands of ~15 (drawn as
  our own people's fires, lavender) placed by `footstep-generator/other_humans_bands.py` (guessed numbers in `other_humans/bands.yaml` × the pre-HYDE habitat
  model inside hand-drawn ranges → `footsteps-web/public/other_humans/bands.json`, committed), drawn by `hooks/useOtherHumansLayer.ts`
  until each was last seen. On by default ("What to draw"; `?humans=0` off). See `docs/ops/other-humans.md`.
- `footstep-generator/evidence/`: p3k14c radiocarbon dates calibrated, grouped into sites and exported
  (`data/evidence/p3k14c_sites.json.gz`); read by `footsteps-web/lib/evidence.ts` for the details panel's "evidence nearby" list. Copy it to `footsteps-web/public/evidence/`. See its README and research 0003.
  `evidence/aadr.py`: AADR ancient-DNA individuals (date, place, hominin) as a second kind of evidence
  (`data/evidence/aadr_samples.json.gz`). See its README and research 0010.
  `model_vs_evidence.py` compares the modelled pre-HYDE people with the p3k14c sites per region (research 0009: box-order bugs in `arrivals.yaml`, west Europe glacial-maximum shape, proposals).
  `regions.py` loads the same `arrivals.yaml` boxes for p3k14c and AADR (one source of truth); `arrival_check.py` tabulates modelled arrival against the earliest p3k14c and direct AADR dates per region (research 0010).
- `footsteps-web/lib/constants.ts`: authoritative `HYDE_YEARS` (alias `TARGET_YEARS`, the generators' name) and `TERRAIN_YEARS`.
- `footsteps-web/lib/estimate.ts`: how a number or date on screen is rounded, hedged and worded, and what each trust word
  means; `lib/estimatePanel.ts` is the "How we know this" sources list. `lib/guards/rawNumbers.test.ts` fails on a figure
  worded elsewhere. Every place a number is shown: [design/numbers-shown.md](design/numbers-shown.md).
- `deploy/budgie/`: Caddy + Docker Compose, static app and data images,
  bound to `127.0.0.1:5090` on budgie behind the Cloudflare Tunnel.
- Deploy: green CI on `main` builds the web and API images (`.github/workflows/deploy-budgie.yml`, GHCR);
  Watchtower on budgie pulls them, the workflow quick-smokes prod (`scripts/smoke.sh --quick`) and rolls `:latest` back to the
  last `:good` image if that fails (`scripts/image-pins.sh`, README "Rolling back"; `scripts/rollback-drill.sh` rehearses it), then runs the full smoke. `scripts/deploy-budgie.sh` publishes the
  data that is not in git (`GRID_ONLY=1` for data only, `API_ONLY=1` to pull the API now). It needs the home network.
- `deploy/budgie/api/`: "Imagine their day" (`POST /api/day`) and `GET /api/anthropology`, a sourced
  record per 5° cell × era, 100,000 BCE–1900, built by `footstep-generator/anthropology/` (`build.py`, its steps in
  `atlas_build/`: read, check, fill, write; see its README). Before
  10,000 BCE (`deep.py`) it is a modelled record: foragers only, arrival table, Neanderthals and Denisovans, a cited
  technocomplex table (`deep_past.yaml`), Beyer/Krapp climate, fauna ranges. "Imagine their day" works there, labelled more strongly.
  One file per thing that changes, standard library only, at most 25 KB (`tests/test_day_api_modules.py`):
  - Requests: `day_api.py` (HTTP, connection limits, entry point; no content rules, which a test holds),
    `page_requests.py` (what the page may ask, as closed sets and ranges). A GET or POST gets a JSON reply.
  - Answering: `answers.py` (stored, else one shared and capped model call, checked whole, saved, served), `store.py`
    (sqlite), `budget.py` (caps), `openrouter.py` (the model call), `library.py` (the data files, loaded once).
  - Limits and failures: `limits.py` sets every limit (spend, time, threads, size); `shape.py` checks an answer is whole.
    Cases and results: [task 0028's note](tasks/0028-footsteps-the-person-s-day-api/note.md). A corrupt `days.db` gets
    503 until someone moves it aside (which resets the day's counts).
  - What the model is told: `day_prompt.py` (day prompt, its version and cache key), `gapfill.py` (gap-fill prompt, key
    and merge), `grounding.py` with `analogs.py` (recorded societies, measured hours).
  - The atlas: `atlas.py` (load and look up), `atlas_record.py` (record shape, eras, cells, source names; the build
    imports it too), `atlas_measured.py` (10,000 BCE–1900 rules), `atlas_modelled.py` (before).
  `scripts/smoke.sh [--quick] [base-url]`: app and API, then the file signature of every served dataset (grid, terrain and detail, habitat, pastwater, water, sites, ice, other humans, languages, ground, prehistory totals).
  `scripts/check_data_drift.py` (daily, `.github/workflows/data-drift.yml`) keeps a `data-drift` issue open while a dataset on prod is older than
  its generator on `main`; add a dataset there when `deploy-budgie.sh` publishes a new one.
- `footsteps-web/lib/dataFiles.json`: every data file's address and `?v=`, one entry per dataset (what is regenerated together).
  The app builds its addresses through `lib/dataFiles.ts`; `smoke.sh`, the drift check and the atlas build read the same table
  (`footstep-generator/data_files.py`). Bump a version there after republishing. Tests fail on an address typed into the app,
  and on a published folder with no table entry or drift probe.
- `footsteps-web/lib/loadOnce.ts`: how a fetched and decoded file is kept. `once` (one file) and `loads` (by key, optional
  limit) share a load in flight, keep the answer and forget a failure; `recent` is the limit on its own (the close-up keeps
  4 era images as pixels). `lib/dataImage.ts` reads images that carry numbers, byte for byte; a test fails on the decode
  options written anywhere else. `pnpm check:browser --only fetch-cache` checks retry and memory in a real browser ([browser checks](ops/browser-checks.md)).

- `components/footsteps/FootstepsViz.tsx`: the map page. It puts together the canvas, the layers (`mapLayers.ts`, in draw order) and what is
  shown over them (`mapOverlays.tsx`, `mapControls.tsx`), and names none of them (`lib/guards/mapParts.test.ts`). What the page knows each
  render is one `MapState`, in seven named parts under `mapState/`; every layer, control and card is given it
  ([how to add one](guides/map-part.md)).
- `components/footsteps/cardColumn.ts`: which cards the bottom left column shows, decided once from what is clicked, pointed at and in
  frame. `overlays/CardColumn.tsx` draws the answer and is the only file that imports a card (`lib/guards/cardColumn.test.ts`);
  `mapState/useCard.ts` gives it the inputs ([design/hud.md](design/hud.md)).
- "What to draw" (map controls, top right): the features behind flags as switches, seven grouped ones first ([design/hud.md](design/hud.md)), remembered in this browser (`lib/flagChoices.ts`, written into the URL at load by a head script; `docs/ops/flags.md`).
