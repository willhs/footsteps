# Footsteps of Time

An interactive globe of historical human population. Prioritise clear quantitative
storytelling: pixels should communicate data, not decoration. The current data
covers 10,000 BCE–1900 CE (30 years, measured: HYDE) and 1980–2025 (GHS-POP, `footstep-generator/modern_population.py`, research 0021; 1950–1970 a rough blend); the slider and terrain reach back to 100,000 BCE,
and before HYDE (`HYDE_MIN` in `lib/provenance.ts`) the people are a labelled MODEL (`tierAt` is `'modelled'`,
the counter shows a low–high range). The present is aspirational.
Read [docs/philosophy/vision.md](docs/philosophy/vision.md) first: it is the one
current vision (measured vs modelled vs imagined, and what Footsteps is not).

## Current architecture

- `footsteps-web/`: Next.js 15 static export (`out/`), TypeScript, React, deck.gl,
  Tailwind. No application server in production.
- The people view is chosen by zoom: firelight far out, Units (bands, villages, herding camps,
  city glow) for the cells around the viewport closer in. Each populated cell has a way of life
  (forager / farmer / herder / urban) read from HYDE land use, gated by whether a crop or herd animal had arrived (`lib/domesticatesGate.ts`, from `food/gate.py`) (`footsteps-web/lib/waysOfLife.ts`,
  `docs/ops/grid-images.md`); it sets the kind of group and the colour. Crowded places where crops had arrived read as farming even where HYDE records
  little or no cropland, and islands whose first settlers were farmers (`settled_by_farmers` in `lib/firstSettlement.json`) are never foragers: one
  rule for the map (`classifyCell`) and the person cards' atlas. Units use the settlement model by default (group sizes and layouts from
  ethnographic analogs, ranked spots, households: `docs/ops/settlements.md`; `?settlements=0` gives even groups at random spots). `?mode=units|grid`
  is a debug override. Grid uses the same per-year population images.
- **Defaults (2026-11-28):** Will reviewed the flags. The 15 he kept are on by default and read as off switches (`?name=0`): sky, trees, fields,
  shelters, smoke, ground, weather, other humans, routine, avatar (3D person), ice, pastwater, spread, terrain_tiles, food, langs. Removed (their
  parameters are no longer read): `tilt`, `plants`, `figures`, `seasons`, `evidence`, `tour`, `chart`. Still opt-in: `theirgroup`, `knew`, `lived`,
  `herds`, `explain`, `sheet`, `coast`. `docs/ops/flags.md` lists every flag.
- Close-up 3D: from zoom 8 on the flat map the ground is drawn as a 3D landscape, seen from straight above (bird's-eye at every zoom; it never tilts by itself as you zoom, a right-drag tilts it by hand) (`footsteps-web/components/footsteps/layers/Close3DLayer.ts`,
  `lib/close3d.ts`): Terrarium relief, water at the year's sea level, era-image colour with the colour pyramid's detail; `?close3d=0` keeps it flat.
  On top, each on by default: biome trees (`?trees=0`, `layers/TreeLayer.ts`, imagined); biome surface detail in the ground shader (`?ground=0`: grass,
  canopy, sand ripples, cracked ice, reeds, rock; `components/footsteps/layers/groundDetail.ts`; the note says "surface imagined"); imagined weather in the
  same shader (`?weather=0`, `lib/weather.ts`); light from the local sun clock, haze into a CSS sky backdrop and moving water (`?sky=0`, `lib/sky.ts`,
  `layers/skyLight.ts`; lifts the camera over high ground, `hooks/useGroundLift.ts`); fields, gardens, terraces, corrals, grazed grass and worn paths
  round each group (`?fields=0`; `layers/fields.ts` generates, `layers/fieldsDrape.ts` drapes per elevation tile, `hooks/useLand.ts` reads 5′ HYDE
  cropland, water distance and the food table: extent modelled, layout imagined), and behind `?herds=1` (off until reviewed) domestic herds by herding camps and villages (`layers/herds.ts`:
  which animals from the food table, the rest imagined).
  See `docs/ops/close-up-scene.md`.
  Dots (static PMTiles) was retired on 2026-12-11 (#197); an old `?mode=dots` link falls back to the zoom-chosen view.
- `footsteps-web/lib/firstSettlement.ts`: islands HYDE peoples before their first settlers (Iceland, Faroes, Galápagos, Canaries, Madagascar, Hawaii, Caribbean...) are left empty before a cited year (`gridDataFrom`). Research 0015.
- One corrected world: the map's corrections are named steps run in one fixed order, `CORRECTION_STEPS` in `footsteps-web/components/footsteps/hooks/correctWorld.ts` (unsettled, missing islands, spread, region totals, continental shares, classify, renormalise; `gridDataFrom` calls it; the hover card reads the same gate, `cellGate` in `lib/domesticatesGate.ts`). `footstep-generator/world_corrections.py` runs the same steps in the same order (`correct_world`) from the app's own tables for the anthropology atlas behind the person cards (`build.py people --base https://footsteps.willhs.me` refreshes its counts). `lib/worldCorrections.json` is exported from the TS tables by `lib/worldCorrections.test.ts`, and `lib/worldCorrectionsCheck.json` (`lib/worldCorrectionsCheck.test.ts`) is what the map draws for small synthetic worlds; `tests/test_world_corrections.py` checks the port against both, cell for cell, and that the atlas was built with the current tables.
- `footstep-generator/grid_image.py`: HYDE density → people per cell → one ~1 MB
  lossless WebP per year in `data/tiles/grid/`. Browser decoding is in
  `footsteps-web/components/footsteps/hooks/useGridLayer.ts`.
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
  in `lib/constants.ts`; `gridData.ts` upsamples 0.5° to HYDE's 5′ cells, giving a block's people only to its land sub-cells at the year's sea level). See `docs/ops/prehistory-population.md`.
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
  `time_use.py`). The prompt's facts stay under `PROMPT_TOKEN_BUDGET`. See `docs/ops/ethnography.md`.
  Behind `?theirgroup=1` (off until reviewed; `footsteps-web/lib/theirGroup.ts`, `public/groups.json`) the clicked person's card shows "their group":
  what was recorded for the analog society their group was drawn from, labelled modelled.
- `footstep-generator/anthropology/languages.py`: Glottolog 5.4 (pinned sha256, CC BY 4.0) → a `languages` block per 5° cell in the atlas (families with language counts, the 3 nearest languages;
  sign, pidgin, creole, artificial, post-1500 transplanted and ancient written languages dropped) and `fields.languages` in the record for eras 1500-1900 only: a recorded baseline for about 1500 CE, never earlier.
  The hover card shows it from 1500 (`lib/languages.ts`, `hooks/useLanguages.ts`, `GET /api/anthropology?...&fill=0` which skips the model). D-PLACE societies carry their `glottocode`. See `docs/ops/languages.md`, research 0007.
  Steps 2-3: `anthropology/languages_expansions.yaml` (cited colonial and deep-time expansions as 5° boxes; `checked`/`unverified` per row) → `languages_expansions.py` →
  `footsteps-web/public/languages/expansions.json` (6.6 KB), read by `lib/languageExpansions.ts` for an expansion line on the hover card (on by default, `?langs=0` off), never before 3050 BCE (5 ka).
- `footsteps-web/lib/names.ts`: imagined names for people and villages from a place, year and stable id (on person tags, villages and cards via `lib/nameBook.ts` and `overlays/MapLabels.tsx`; `?names=0` off), from `public/names/sounds.json` (`anthropology/name_sounds.py`: PHOIBLE, CC BY-SA 3.0, + WALS + Glottolog + `written_languages.yaml`). See `docs/ops/names.md`, research 0031.
- `footsteps-web/lib/scripts.ts` + `lib/scriptFonts.ts`: writes an imagined name in the script of its row; signs from `footstep-generator/script_glyphs.py`, one self-hosted Noto subset per script in `public/fonts/scripts/`, fetched only when shown, romanised name when the browser cannot draw it. See `docs/ops/name-scripts.md`.
- `footstep-generator/food/`: a cited table of 19 crops and 16 domestic animals (centres, first dates, spread fronts), pooled with the habitat
  tiles' HYDE land use and Krapp biome into `data/food/food.json.gz`: which domesticates were around each 5° cell per HYDE era, plus forager
  staples by biome. A modelled dataset (origins checked against DOIs on 2026-11-19; fronts and the rest say why they were not, see `checked` and `unverified`); read by the hover card (on by default, `?food=0` off). See `docs/ops/food.md`, research 0008.
- `footstep-generator/water_distance.py`: Natural Earth 10m rivers, lake centerlines and (non-saline) lakes v5.1.2 (pinned sha256, public domain) → one year-independent
  lossless WebP of great-circle distance to the nearest fresh water per HYDE 5′ cell (8-bit, metres = 2,000 km × (code/255)², code 0 = water in the cell),
  committed at `footsteps-web/public/water/water_distance.webp` (872 KB) with a `water_distance.json` sidecar. A static model input for placing groups
  (research 0012, part 2); read by `siteRanking.ts` (settlement model, on by default). Present-day courses; the Green Sahara is not modelled (`--extra-water` is the hook). See `docs/ops/water-distance.md`.
- `footstep-generator/site_terrain.py`: AWS Terrarium zoom-6 tiles + Natural Earth 10m land and lakes v5.1.2 (pinned) → one year-independent lossless WebP on a 2.5′ grid
  (`footsteps-web/public/sites/site_terrain.webp`, 2.4 MB, with a `site_terrain.json` sidecar): depth of each pixel's sea below today's, its sea share, a lake flag and a regional slope class.
  In the settlement model (the default Units view; `?settlements=0` turns it off), `components/footsteps/layers/siteRanking.ts` ranks 16 candidate spots per 5′ cell (flat × near fresh water × near the year's coast × a stable per-spot factor of 1 ± 0.35 that stops the ties lining up in rows, never sea or lake at
  `seaLevelAt(year)`) and `settlementUnits.ts` puts group *k* at spot *k*; cell totals and ids unchanged, `?sites=0` keeps the old positions. Modelled rule, imagined spot.
  `site_check.py` counts groups in the sea against Natural Earth's polygons. See `docs/ops/site-terrain.md`.
- `footstep-generator/past_water.py`: a dated, basin-connected Lake Mega-Chad highstand (329 m, calendar BP 11.5–5 ka = app years -9550…-3050; Terrarium DEM flood-filled from Lake Chad, ~359,000 km²) → a 646 B lake mask,
  an 8 KB freshwater-distance patch and a manifest in `footsteps-web/public/pastwater/`; **one** geometry and epoch read by `terrain_image.py --pastwater`, the ranker's wet exclusion and distances (`siteRanking.ts`, epoch-keyed cache; groups
  with no dry spot are counted `unresolved`, never forced in or dropped), and the close-up lake plane (`lib/worldAt.ts`, through `lakePlaneFor`). On by default (`?pastwater=0` off); outside the window the
  scenario is inactive: geography unknown, not dry. `past_water_check.py` is the independent placement check. See `docs/ops/past-water.md`.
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
- `footsteps-web/lib/otherHumans.ts`: other kinds of human (Neanderthals, Denisovans, *H. floresiensis*, *H. luzonensis*): cited end
  dates (in step with `arrivals.yaml` `other_hominins`) and 24 key dated sites, plus guessed bands of ~15 (drawn as
  our own people's fires, lavender) placed by `footstep-generator/other_humans_bands.py` (guessed numbers in `other_humans/bands.yaml` × the pre-HYDE habitat
  model inside hand-drawn ranges → `footsteps-web/public/other_humans/bands.json`, committed), drawn by `hooks/useOtherHumansLayer.ts`
  until each was last seen. On by default (Features menu; `?humans=0` off). See `docs/ops/other-humans.md`.
- `footstep-generator/evidence/`: p3k14c radiocarbon dates calibrated, grouped into sites and exported
  (`data/evidence/p3k14c_sites.json.gz`); read by `footsteps-web/lib/evidence.ts` for the details panel's "evidence nearby" list (the `?evidence=1` map marks were removed 2026-11-28). Copy it to `footsteps-web/public/evidence/`. See its README and research 0003.
  `evidence/aadr.py`: AADR ancient-DNA individuals (date, place, hominin) as a second kind of evidence
  (`data/evidence/aadr_samples.json.gz`). See its README and research 0010.
  `model_vs_evidence.py` compares the modelled pre-HYDE people with the p3k14c sites per region (research 0009: box-order bugs in `arrivals.yaml`, west Europe glacial-maximum shape, proposals).
  `regions.py` loads the same `arrivals.yaml` boxes for p3k14c and AADR (one source of truth); `arrival_check.py` tabulates modelled arrival against the earliest p3k14c and direct AADR dates per region (research 0010).
- `footsteps-web/lib/constants.ts`: authoritative `HYDE_YEARS` (alias `TARGET_YEARS`, the generators' name) and `TERRAIN_YEARS`.
- `deploy/budgie/`: Caddy + Docker Compose, static app and data images,
  bound to `127.0.0.1:5090` on budgie behind the Cloudflare Tunnel.
- Deploy: green CI on `main` builds the web and API images (`.github/workflows/deploy-budgie.yml`, GHCR);
  Watchtower on budgie pulls them, the workflow quick-smokes prod (`scripts/smoke.sh --quick`) and rolls `:latest` back to the
  last `:good` image if that fails (`scripts/image-pins.sh`, README "Rolling back"; `scripts/rollback-drill.sh` rehearses it), then runs the full smoke. `scripts/deploy-budgie.sh` publishes the
  data that is not in git (`GRID_ONLY=1` for data only, `API_ONLY=1` to pull the API now). It needs the home network.
- `deploy/budgie/api/`: day API (`day_api.py`) and `GET /api/anthropology` (`atlas.py`), a sourced
  record per 5° cell × era, 100,000 BCE–1900, built by `footstep-generator/anthropology/` (see its README). Before
  10,000 BCE (`deep.py`) it is a modelled record: foragers only, arrival table, Neanderthals and Denisovans, a cited
  technocomplex table (`deep_past.yaml`), Beyer/Krapp climate, fauna ranges. "Imagine their day" works there, labelled more strongly.
  `scripts/smoke.sh [--quick] [base-url]`: app and API, then the file signature of every served dataset (grid, terrain and detail, habitat, pastwater, water, sites, ice, other humans, languages, ground, prehistory totals).
  `scripts/check_data_drift.py` (daily, `.github/workflows/data-drift.yml`) keeps a `data-drift` issue open while a dataset on prod is older than
  its generator on `main`; add a dataset there when `deploy-budgie.sh` publishes a new one.

- Features menu (map controls, top right): the features behind flags as checkboxes, remembered in this browser (`lib/flagChoices.ts`, written into the URL at load by a head script; `docs/ops/flags.md`).

## Data and development

Read [README.md](README.md) for setup and deployment commands (paths in this
file are repository-relative unless stated otherwise).

Raw HYDE 3.5 is stored on the NAS at `/volume2/deep-footsteps`; copy/extract the
population grids to `data/raw/hyde-3.5/` locally. Direct download has encountered
an Anubis bot check. Do not assume this archive is present in a fresh checkout.
`grid_image.py` expects `popd_10000BC.asc`, `popd_0AD.asc`, etc.

From the repository root:

```bash
poetry install
poetry run python footstep-generator/grid_image.py -10000 0 1900
pnpm --dir footsteps-web install
mkdir -p footsteps-web/public/grid
cp data/tiles/grid/humans_*.webp footsteps-web/public/grid/
pnpm --dir footsteps-web dev
```

Development runs on port 4444. Generate all `TARGET_YEARS` for full coverage. Poetry is dependency-only; invoke Python scripts by path. Do not commit raw data,
generated population files, or static build output.

## Verification

Run checks appropriate to changed files before committing:
- Documentation/configuration: `git diff --check`; validate TOML/config syntax.
- Frontend: `pnpm --dir footsteps-web lint`,
  `pnpm --dir footsteps-web exec tsc --noEmit`,
  `pnpm --dir footsteps-web test` (jest).
- Static-export changes: `pnpm --dir footsteps-web build`.
- Python processing: `poetry run pytest footstep-generator/tests/ -q`.
- Deployment/data changes: `scripts/smoke.sh [base-url]` against the intended server.
  Server health alone does not prove population data is present or the globe renders.

For visual changes, use browser checks with real data across Units and Grid.
PRs touching `footsteps-web/` get a preview at `https://pr-<number>.footsteps.pages.dev` (`docs/ops/previews.md`). A PR with design or UX
choices for Will to judge puts that link (with a starting view) and a short "What to judge" note in its description (`.github/pull_request_template.md`).
Keep WebP encoding/decoding constants (`LEVELS`, `MAX_PEOPLE`) in sync. Units positions within cells are
invented, stable representations, not measured settlement locations.

## Ways of working

- **Code style:** no magic numbers (named constants, each with its source), clear names, generous spacing.
- **Feature flags** are a short staging step toward a full, default-on feature, not a permanent opt-in (`docs/ops/flags.md`).
- **Merging:** clear bug and data fixes merge once CI is green. Design and UX PRs wait for Will, with the preview link and a
  "What to judge" note (see Verification).
- **Direction:** realism up close, short text with icons, no uncertainty drawn by default, and the open questions are in
  `docs/philosophy/vision.md`.

## Documentation and configuration

`AGENTS.md` links to this file (`.gent/rules.md`); edit this source and retain a
repository-relative symlink. Use `gent list` to inspect agent configuration; avoid
syncing unrelated machine-wide configuration during project work.
See `footsteps-web/AGENTS.md` for frontend specifics. Treat old research as dated
evidence; use README and deployed scripts for the current operating model.

## Secrets

There is no `.env`. The OpenRouter key lives in 1Password: vault `proj-deep-footsteps`,
item `OPENROUTER_API_KEY`, field `credential` (`op://proj-deep-footsteps/OPENROUTER_API_KEY/credential`).
It is used by the day/anthropology API container on budgie (`deploy/budgie/api`).

- Budgie: `scripts/push-api-secrets.sh` renders `deploy/budgie/api.env.tpl` with `op inject`
  straight into `deploy/budgie/api.env` on budgie (git-ignored, mode 600) and recreates the
  `api` container. Run it from Will's terminal; the key never lands on the Mac's disk.
- Local: `op-scope deep-footsteps -- <cmd>` or `op run --env-file .env.tpl -- <cmd>`.
- Manager jobs: dispatch with `secrets=true` (read-only service account
  `manager-agent-deep-footsteps`, ADR 0036).
- Never write the resolved key to a file in the repo, echo it, or pass it as an argument.

