---
id: research-cloud-pilot-faster-tests
type: research
purpose: "Before and after timings for the slowest jest and Python tests, the four causes fixed, the proof the tests still fail when they should, and what a cloud machine lacked"
date: 2026-12-26
created: 2026-12-26
updated: 2026-12-26
tags: [research, tests, performance]
related: ["ops/food.md", "ops/grid-images.md"]
---

# Cloud pilot: faster tests

| Suite | Before | After |
|---|---:|---:|
| jest, wall time | 37.4 s | 22.7 s |
| jest, sum over files | 104.5 s | 59.5 s |
| pytest, wall time | 155.9 s | 59.5 s |
| pytest, sum over files | 149.5 s | 55.5 s |

One run each, on a 4-core cloud container, with both suites side by side (jest on 3 workers, pytest on 1 process) before and after.
Expect some noise, above all in the small files. Both runs held the same tests with the same results: jest 2280 passed and
30 skipped, pytest 887 passed and 27 skipped. No test was removed or skipped, and no assertion changed.

## What was wasted, and the fix

1. **Slow `Math` in jest.** Test files run in a vm, where each lookup of a global is slow, and the map's per-cell loops call `Math.*`
   millions of times. `sandboxInjectedGlobals: ['Math']` in `footsteps-web/jest.config.js` hands them the same object as a local.
   No app or test file changed.
2. **The food gate asked every taxon about every cell.** `food/gate.py` now lists the taxa with a claim box touching each 1° cell and
   asks only those. This is generator code, not the app; its output is byte-identical to the build before. It is still the slowest
   Python test (about 10 s), because the point lookup itself was left alone.
3. **An oversized fixture.** `test_terrain_tiles.py::test_build_small` built 256 px tiles; it now builds 64 px ones, 1/16 of the pixels.
   Which tiles exist, which is what it asserts, does not depend on their size.
4. **Half-second server shutdowns.** `shutdown()` waits for the next 0.5 s poll, once per HTTP test. Three test files now start their server
   through `tests/background_server.py`, which polls every 0.01 s.

### Slowest jest files

| File | Before (s) | After (s) |
|---|---:|---:|
| `lib/names.test.ts` | 20.40 | 2.41 |
| `components/footsteps/hooks/correctWorld.test.ts` | 12.47 | 3.73 |
| `lib/worldCorrectionsCheck.test.ts` | 8.56 | 2.87 |
| `lib/farmerIslands.test.ts` | 7.62 | 2.79 |
| `components/footsteps/layers/peopleGen.test.ts` | 5.42 | 4.89 |
| `components/footsteps/hooks/gridData.test.ts` | 4.65 | 0.85 |
| `lib/worldCorrections.test.ts` | 3.50 | 3.68 |
| `lib/regionTotals.test.ts` | 2.82 | 0.94 |
| `lib/gait.test.ts` | 2.07 | 2.36 |
| `lib/scripts.test.ts` | 1.93 | 1.20 |

### Slowest Python files

| File | Before (s) | After (s) |
|---|---:|---:|
| `test_food_gate.py` | 49.67 | 10.91 |
| `test_day_api_requests.py` | 28.98 | 1.66 |
| `test_terrain_tiles.py` | 25.35 | 1.55 |
| `test_anthropology.py` | 10.74 | 7.27 |
| `test_prehistory_population.py` | 8.37 | 8.38 |
| `test_world_corrections.py` | 5.96 | 6.01 |
| `test_anthropology_deep.py` | 4.99 | 3.69 |
| `test_water_distance.py` | 2.38 | 2.41 |

## Do the tests still fail when they should?

Each breakage was made once, seen to fail, and undone (Python ones in throwaway copies of the repo).

- **HTTP tests:** 19 breakages of the day API (range, choice and body checks, socket timeout, thread limit, caps, cache keys, saved
  gap-fills, `fill=0`, the record in the prompt...). Every test function that uses a server failed under at least one.
- **Food gate:** an index that misses box edges, an index that loses a taxon, and a changed arrival rule all failed.
- **Pyramid build:** ocean tiles kept, a transposed manifest, parents always written, shifted columns and a hard-coded 256 all failed.
- **jest:** the `Math` setting reaches every file, so it was checked on a sample, not on all 178. Eight breakages (famous names allowed, no
  farmer islands, two correction steps swapped, sea level ignored, Australia's target moved, Australia left at HYDE, a wide lane sway, a
  stale town count) made these fail: `names`, `farmerIslands`, `correctWorld`, `worldCorrectionsCheck`, `worldCorrections`, `gridData`,
  `regionTotals`, `gait` and `peopleGen`. `scripts`, the tenth slowest, was not tried.

**One breakage was not caught:** a gate that reads only each cell's centre, not its five points, passes `test_food_gate.py`. The new
gate gives the same output as the old one, so this gap should predate the change, but that was not confirmed on the old code.

## What was missing here

- **Data:** no `data/` folder (HYDE, Beyer, Krapp, Natural Earth, Glottolog, AADR, PHYLACINE, p3k14c, CRC806, Spratt, Terrarium tiles, population
  images). 26 of the 27 skipped Python tests need it; the other needs full git history (this clone is shallow). The 30 skipped jest
  tests are the `*.real.test.ts` files, which need real data and an environment variable.
- **Tools:** `/usr/bin/time` and `rsync` (worked around with the shell's `time` and `tar`).
- **Python version:** Poetry chose 3.13; CI uses 3.11. Node was 22; CI uses 20.
- **Network:** the home-network planning servers (Manager, Steady, Horizon) were unreachable. Not needed for this work.

## Time taken

About 75 minutes from start to write-up, of which about 60 were one command waiting without running. The work itself took about 15.

## Every file

<details><summary>jest</summary>

| File | Before (s) | After (s) |
|---|---:|---:|
| `lib/names.test.ts` | 20.40 | 2.41 |
| `components/footsteps/hooks/correctWorld.test.ts` | 12.47 | 3.73 |
| `lib/worldCorrectionsCheck.test.ts` | 8.56 | 2.87 |
| `lib/farmerIslands.test.ts` | 7.62 | 2.79 |
| `components/footsteps/layers/peopleGen.test.ts` | 5.42 | 4.89 |
| `components/footsteps/hooks/gridData.test.ts` | 4.65 | 0.85 |
| `lib/worldCorrections.test.ts` | 3.50 | 3.68 |
| `lib/regionTotals.test.ts` | 2.82 | 0.94 |
| `lib/gait.test.ts` | 2.07 | 2.36 |
| `lib/scripts.test.ts` | 1.93 | 1.20 |
| `lib/soundTextures.test.ts` | 1.92 | 1.06 |
| `lib/guards/firstLoad.test.ts` | 1.66 | 1.97 |
| `lib/routine.test.ts` | 1.42 | 1.82 |
| `components/footsteps/layers/peopleAges.test.ts` | 1.38 | 0.64 |
| `lib/missingIslands.test.ts` | 1.32 | 0.43 |
| `lib/guards/layerRules.test.ts` | 1.26 | 1.33 |
| `lib/firstSettlement.test.ts` | 1.24 | 1.19 |
| `lib/townPlan.test.ts` | 1.17 | 1.34 |
| `lib/followDay.test.ts` | 0.95 | 0.82 |
| `lib/trees.test.ts` | 0.92 | 1.00 |
| `lib/close3d.test.ts` | 0.86 | 0.45 |
| `components/footsteps/layers/fields.test.ts` | 0.84 | 0.48 |
| `lib/inView.test.ts` | 0.81 | 0.79 |
| `components/footsteps/layers/shelters.test.ts` | 0.76 | 0.79 |
| `lib/dataFiles.test.ts` | 0.74 | 0.72 |
| `components/footsteps/hooks/viewUnits.test.ts` | 0.60 | 0.40 |
| `lib/riverPlacement.test.ts` | 0.56 | 0.67 |
| `lib/guards/loaders.test.ts` | 0.55 | 0.80 |
| `lib/guards/dryGround.test.ts` | 0.53 | 0.58 |
| `components/footsteps/hooks/useTerrainLayers.test.ts` | 0.40 | 0.58 |
| `components/footsteps/layers/siteRanking.test.ts` | 0.36 | 0.17 |
| `lib/coreAreas.test.ts` | 0.34 | 0.28 |
| `lib/guards/proofScripts.test.ts` | 0.34 | 0.51 |
| `lib/visualRegression.test.ts` | 0.32 | 0.45 |
| `components/footsteps/hooks/useGridLayer.test.ts` | 0.31 | 0.32 |
| `components/footsteps/hooks/usePresenceLayers.test.ts` | 0.28 | 0.24 |
| `components/footsteps/hooks/useCloseUpGround.test.ts` | 0.27 | 0.28 |
| `lib/guards/firstView.test.ts` | 0.25 | 0.27 |
| `lib/wildHerds.test.ts` | 0.25 | 0.21 |
| `components/footsteps/layers/closeUpShelters.test.ts` | 0.24 | 0.32 |
| `components/ui/PhoneSheet.test.tsx` | 0.23 | 0.14 |
| `components/ui/MapControls.test.tsx` | 0.23 | 0.22 |
| `lib/rivers.test.ts` | 0.22 | 0.19 |
| `lib/flagContract.test.ts` | 0.22 | 0.29 |
| `lib/snowLine.test.ts` | 0.21 | 0.19 |
| `lib/otherHumans.test.ts` | 0.21 | 0.21 |
| `lib/dwellings.test.ts` | 0.20 | 0.17 |
| `lib/firstCities.test.ts` | 0.20 | 0.14 |
| `lib/avatarWork.test.ts` | 0.19 | 0.24 |
| `components/footsteps/layers/closeUpDepth.test.ts` | 0.18 | 0.17 |
| `components/footsteps/layers/personTags.test.ts` | 0.18 | 0.14 |
| `components/footsteps/hooks/useAnthropology.test.ts` | 0.18 | 0.15 |
| `components/footsteps/hooks/peopleView.test.ts` | 0.18 | 0.30 |
| `lib/holoceneShares.test.ts` | 0.17 | 0.10 |
| `components/ui/WhatToDraw.test.tsx` | 0.17 | 0.25 |
| `lib/flags.test.ts` | 0.17 | 0.14 |
| `lib/firstLoadBudget.test.ts` | 0.16 | 0.17 |
| `lib/timeScale.test.ts` | 0.16 | 0.14 |
| `lib/hearths.test.ts` | 0.15 | 0.19 |
| `components/footsteps/hooks/useGridLayer.dry.test.ts` | 0.15 | 0.14 |
| `components/footsteps/overlays/PersonDay.test.tsx` | 0.14 | 0.17 |
| `lib/flagSnapshot.test.ts` | 0.14 | 0.15 |
| `lib/time.test.ts` | 0.14 | 0.07 |
| `lib/icons.test.tsx` | 0.14 | 0.17 |
| `lib/avatar.test.ts` | 0.13 | 0.13 |
| `lib/nameBook.test.ts` | 0.13 | 0.13 |
| `lib/firstLoadPreload.test.ts` | 0.12 | 0.12 |
| `components/footsteps/layers/close3d/riverFeature.test.ts` | 0.12 | 0.06 |
| `lib/iceSheets.test.ts` | 0.12 | 0.10 |
| `components/footsteps/hooks/gridWorker.test.ts` | 0.12 | 0.14 |
| `lib/wardrobe.test.ts` | 0.12 | 0.10 |
| `lib/groundController.test.ts` | 0.12 | 0.09 |
| `components/footsteps/hooks/viewContext.test.ts` | 0.12 | 0.09 |
| `lib/pageFlags.test.ts` | 0.11 | 0.17 |
| `components/footsteps/hooks/gridLoader.test.ts` | 0.11 | 0.08 |
| `lib/guards/closeUpNote.test.tsx` | 0.11 | 0.10 |
| `components/footsteps/layers/herds.test.ts` | 0.11 | 0.08 |
| `components/footsteps/FirstHints.test.tsx` | 0.11 | 0.16 |
| `lib/settlements.test.ts` | 0.11 | 0.13 |
| `lib/terrainBench.test.ts` | 0.10 | 0.08 |
| `lib/pastWater.test.ts` | 0.10 | 0.07 |
| `lib/biomeNotes.test.ts` | 0.10 | 0.08 |
| `components/footsteps/hooks/useYearCrossfade.test.ts` | 0.10 | 0.11 |
| `lib/weather.test.ts` | 0.10 | 0.06 |
| `components/footsteps/overlays/Portrait.test.tsx` | 0.10 | 0.14 |
| `components/ui/TimeReadout.test.tsx` | 0.10 | 0.09 |
| `lib/estimate.test.ts` | 0.10 | 0.05 |
| `lib/whoTheyKnew.test.ts` | 0.10 | 0.11 |
| `lib/languageExpansions.test.ts` | 0.10 | 0.11 |
| `components/footsteps/hooks/useHoverPoint.test.ts` | 0.10 | 0.12 |
| `lib/flagQuery.test.ts` | 0.10 | 0.05 |
| `lib/sunShadow.test.ts` | 0.09 | 0.14 |
| `lib/theirGroup.test.ts` | 0.09 | 0.19 |
| `lib/sky.test.ts` | 0.09 | 0.10 |
| `components/footsteps/hooks/unitMorph.test.ts` | 0.09 | 0.04 |
| `components/footsteps/layers/groupsInView.test.ts` | 0.09 | 0.08 |
| `lib/closeUp.test.ts` | 0.09 | 0.06 |
| `components/footsteps/layers/units.test.ts` | 0.09 | 0.09 |
| `components/ui/TouchTitles.test.tsx` | 0.09 | 0.13 |
| `lib/groundScene.test.ts` | 0.09 | 0.05 |
| `lib/terrainDetail.test.ts` | 0.08 | 0.05 |
| `lib/guards/gridHook.test.ts` | 0.08 | 0.08 |
| `components/footsteps/layers/grounding.test.ts` | 0.08 | 0.09 |
| `lib/regionalGroup.test.ts` | 0.08 | 0.05 |
| `lib/climate.test.ts` | 0.08 | 0.08 |
| `lib/dataImage.test.ts` | 0.08 | 0.04 |
| `lib/tiledRaster.test.ts` | 0.08 | 0.08 |
| `lib/hoverCard.test.ts` | 0.08 | 0.05 |
| `lib/scriptFonts.test.ts` | 0.08 | 0.08 |
| `lib/waysOfLife.test.ts` | 0.08 | 0.08 |
| `lib/arrivals.test.ts` | 0.08 | 0.09 |
| `components/ui/TimeBar.test.tsx` | 0.08 | 0.06 |
| `lib/evidence.test.ts` | 0.08 | 0.03 |
| `lib/dwellingLook.test.ts` | 0.08 | 0.08 |
| `components/footsteps/layers/close3d/tileFeature.test.ts` | 0.07 | 0.04 |
| `lib/food.test.ts` | 0.07 | 0.09 |
| `lib/solarClock.test.ts` | 0.07 | 0.09 |
| `lib/groundCover.test.ts` | 0.07 | 0.04 |
| `lib/still.test.ts` | 0.07 | 0.04 |
| `lib/touchCamera.test.ts` | 0.07 | 0.08 |
| `lib/demTiles.test.ts` | 0.07 | 0.04 |
| `lib/greenSahara.test.ts` | 0.07 | 0.08 |
| `components/footsteps/layers/siteRegularity.test.ts` | 0.07 | 0.06 |
| `lib/emptyView.test.ts` | 0.07 | 0.11 |
| `lib/provenance.test.ts` | 0.07 | 0.12 |
| `lib/frameRate.test.ts` | 0.07 | 0.03 |
| `lib/habitat.test.ts` | 0.07 | 0.22 |
| `lib/featuredPerson.test.ts` | 0.07 | 0.08 |
| `components/footsteps/hooks/useGroundIndex.test.ts` | 0.07 | 0.04 |
| `lib/loadOnce.test.ts` | 0.07 | 0.12 |
| `components/footsteps/overlays/portraitAtlas.test.ts` | 0.07 | 0.10 |
| `components/footsteps/hooks/useStreetScene.test.ts` | 0.07 | 0.09 |
| `components/footsteps/hooks/gridChunks.test.ts` | 0.07 | 0.06 |
| `lib/phoneSheet.test.ts` | 0.07 | 0.10 |
| `lib/rankSize.test.ts` | 0.07 | 0.06 |
| `lib/lazyModule.test.ts` | 0.07 | 0.12 |
| `components/footsteps/hooks/usePairProgress.test.ts` | 0.06 | 0.10 |
| `lib/sunTime.test.ts` | 0.06 | 0.04 |
| `lib/mapCamera.test.ts` | 0.06 | 0.04 |
| `lib/worldAt.test.ts` | 0.06 | 0.11 |
| `lib/datedNotes.test.ts` | 0.06 | 0.07 |
| `lib/firstLoadMarks.test.ts` | 0.06 | 0.05 |
| `components/footsteps/hooks/useCatchUp.test.ts` | 0.06 | 0.11 |
| `components/footsteps/layers/shaderInjections.test.ts` | 0.05 | 0.10 |
| `components/footsteps/layers/settlementLayout.test.ts` | 0.05 | 0.05 |
| `lib/howTheyLived.test.ts` | 0.05 | 0.06 |
| `components/footsteps/layers/ViewBitmapLayer.test.ts` | 0.05 | 0.10 |
| `lib/initialView.test.ts` | 0.05 | 0.10 |
| `components/footsteps/layers/patternOrigin.test.ts` | 0.05 | 0.09 |
| `lib/guards/fileSize.test.ts` | 0.04 | 0.04 |
| `lib/timeOfDay.test.ts` | 0.04 | 0.10 |
| `components/footsteps/selection.test.ts` | 0.04 | 0.05 |
| `components/footsteps/layers/households.test.ts` | 0.04 | 0.09 |
| `lib/datasets.test.ts` | 0.04 | 0.10 |
| `components/footsteps/hooks/useUnitMorph.test.ts` | 0.04 | 0.05 |
| `lib/adjustedSpread.test.ts` | 0.04 | 0.05 |
| `lib/soundscape.test.ts` | 0.04 | 0.09 |
| `components/footsteps/layers/FireLayer.test.ts` | 0.04 | 0.10 |
| `lib/campSiting.test.ts` | 0.04 | 0.04 |
| `lib/flagChoices.test.ts` | 0.04 | 0.05 |
| `lib/footwear.test.ts` | 0.04 | 0.08 |
| `components/footsteps/hooks/unitRegion.test.ts` | 0.04 | 0.08 |
| `lib/riverBanks.test.ts` | 0.03 | 0.04 |
| `lib/close3dNote.test.ts` | 0.03 | 0.08 |
| `lib/linearOpacity.test.ts` | 0.03 | 0.04 |
| `lib/howWeKnow.test.ts` | 0.03 | 0.04 |
| `lib/demLod.test.ts` | 0.03 | 0.07 |
| `lib/fauna.test.ts` | 0.03 | 0.04 |
| `lib/rng.test.ts` | 0.03 | 0.08 |
| `components/footsteps/layers/pastWater.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/layers/settlementSites.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/layers/ice.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/layers/settlementRegularity.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/hooks/viewTiles.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/hooks/adjustedSpread.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/hooks/landSubcells.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/hooks/viewUnits.real.test.ts` | 0.00 | 0.00 |
| `components/footsteps/layers/herds.real.test.ts` | 0.00 | 0.00 |

</details>

<details><summary>pytest</summary>

| File | Before (s) | After (s) |
|---|---:|---:|
| `test_food_gate.py` | 49.67 | 10.91 |
| `test_day_api_requests.py` | 28.98 | 1.66 |
| `test_terrain_tiles.py` | 25.35 | 1.55 |
| `test_anthropology.py` | 10.74 | 7.27 |
| `test_prehistory_population.py` | 8.37 | 8.38 |
| `test_world_corrections.py` | 5.96 | 6.01 |
| `test_anthropology_deep.py` | 4.99 | 3.69 |
| `test_water_distance.py` | 2.38 | 2.41 |
| `test_ice_sheets.py` | 1.97 | 2.05 |
| `test_script_glyphs.py` | 1.54 | 1.37 |
| `test_terrain_image.py` | 1.28 | 1.30 |
| `test_image_tiles.py` | 1.12 | 1.12 |
| `test_other_humans_bands.py` | 0.90 | 0.94 |
| `test_site_terrain.py` | 0.89 | 0.92 |
| `test_past_water.py` | 0.76 | 0.79 |
| `test_food.py` | 0.75 | 0.79 |
| `test_day_grounding.py` | 0.58 | 0.80 |
| `test_aadr.py` | 0.51 | 0.57 |
| `test_settlements.py` | 0.50 | 0.51 |
| `test_hyde_climate_spread.py` | 0.39 | 0.39 |
| `test_past_water_scenarios.py` | 0.37 | 0.37 |
| `test_modern_cities.py` | 0.28 | 0.30 |
| `test_model_vs_evidence.py` | 0.28 | 0.28 |
| `test_evidence.py` | 0.26 | 0.37 |
| `test_ethnography.py` | 0.17 | 0.17 |
| `test_check_data_drift.py` | 0.10 | 0.11 |
| `test_day_api_modules.py` | 0.08 | 0.13 |
| `test_habitat_lookup.py` | 0.07 | 0.07 |
| `test_core_areas.py` | 0.05 | 0.06 |
| `test_docs_links.py` | 0.04 | 0.03 |
| `test_ground_images.py` | 0.03 | 0.03 |
| `test_rivers_asset.py` | 0.03 | 0.02 |
| `test_fauna.py` | 0.03 | 0.06 |
| `test_grid_image.py` | 0.02 | 0.02 |
| `test_languages_expansions.py` | 0.01 | 0.01 |
| `test_holocene_shares.py` | 0.01 | 0.01 |
| `test_arrival_check.py` | 0.01 | 0.01 |
| `test_modern_population.py` | 0.01 | 0.01 |
| `test_name_sounds.py` | 0.01 | 0.01 |
| `test_food_tables.py` | 0.00 | 0.00 |
| `test_data_files.py` | 0.00 | 0.00 |
| `test_deploy_wiring.py` | 0.00 | 0.00 |
| `test_languages.py` | 0.00 | 0.00 |
| `test_climate_series.py` | 0.00 | 0.00 |
| `test_demography_asset.py` | 0.00 | 0.00 |
| `test_prehistory_arrivals.py` | 0.00 | 0.00 |
| `test_time_use_sources.py` | 0.00 | 0.00 |

</details>
