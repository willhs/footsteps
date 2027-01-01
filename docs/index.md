# Footsteps of Time: docs index

> **Agents**: Read this file before starting any significant work.

One line per doc, grouped by section, taken from each doc's `purpose`. Start with the vision, then the ops doc for the area you touch.
New docs: add a line under the right `## Section` (jobs write theirs to `docs/index.d/<job-id>.md`; see `docs/log.d/README.md`).

**Numbering.** Each of `research/`, `tasks/` and `work/tasks/` has its own series, so the same number means different things in different
places (research 0011 is settlement patterns, task 0011 is past water). Two research folders share **0005**: `0005-time-use` and
`0005-world-population-estimates`. They are not renamed because other docs, scripts and the log link to both paths; say the full folder
name when citing either. Task 0005 (`tasks/0005-settlement-patterns`) is a third, unrelated 0005. `work/tasks/0001-0003` are an older,
separate series from `tasks/0001-0003`.

## Start here

- [`philosophy/vision.md`](philosophy/vision.md) — the one current vision for Footsteps of Time (measured vs modelled vs imagined, and what it is not)
- [`log.md`](log.md) — newest-first record of implementation and documentation changes (per-job fragments in `log.d/`)
- [`log.d/README.md`](log.d/README.md) — how to write a per-job log fragment, and why `log.md` and this index are not edited directly
- [`architecture.md`](architecture.md) — what each part of Footsteps is, file by file: the app, the datasets and their generators, the API and deploy
- [`guides/common-mistakes.md`](guides/common-mistakes.md) — mistakes made at least twice, the fast check that catches each, its proof, and what is still unguarded
- [`guides/close-up-layer.md`](guides/close-up-layer.md) — how to add a close-up layer: one good example and the check that fails on each miss
- [`guides/new-dataset.md`](guides/new-dataset.md) — how to add a published dataset: every list it must be in, and the check for each
- [`guides/historical-rule.md`](guides/historical-rule.md) — how to add or change a rule about the past: one owner, one good example, the checks
- [`guides/map-part.md`](guides/map-part.md) — where to add a map layer, a control or panel, a card fact or shared state, without editing `FootstepsViz.tsx`

## Ops: how each part works, is regenerated and is checked

- [`ops/ages.md`](ops/ages.md) — how the people layer draws ages from modelled life-course profiles by way of life (research 0006)
- [`ops/climate-series.md`](ops/climate-series.md) — sources, method and regeneration of the global sea-level and temperature series
- [`ops/close-up-scene.md`](ops/close-up-scene.md) — how the close-up 3D ground is drawn: surface detail, weather, sky, trees, fields, smoke and firelight
- [`ops/ethnography.md`](ops/ethnography.md) — the D-PLACE ethnographic export and the "nearest known analog" function behind the day prompt
- [`ops/estimate-panel.md`](ops/estimate-panel.md) — the "Sources for this place and year" lines of the "How we know this" panel: what they say, where its words come from, how to add a line
- [`ops/fauna.md`](ops/fauna.md) — the large-animal ranges dataset (PHYLACINE + a cited extinction table), read by the anthropology atlas
- [`ops/first-load.md`](ops/first-load.md) — what a cold first visit costs, how to measure it, and what keeps it down
- [`ops/flags.md`](ops/flags.md) — every URL flag the app reads (default, what it does, reviewed or not) and the flag sweep
- [`ops/food.md`](ops/food.md) — the food-over-time lookup (domestication table, spread fronts, land use, forager staples), shown as a hover-card row
- [`ops/grid-images.md`](ops/grid-images.md) — population and land-use grid image encodings and publication checks
- [`ops/ground-view.md`](ops/ground-view.md) — the hover card's painted ground view: scenes, prompt template, regenerating, labels and limits
- [`ops/grounding-facts.md`](ops/grounding-facts.md) — the "What we know here" panel in Units mode and how its counts are summed
- [`ops/habitat-lookup.md`](ops/habitat-lookup.md) — the hover card's habitat, climate and land-use lookups: sources, encoding, regeneration, limits
- [`ops/hyde-climate-spread.md`](ops/hyde-climate-spread.md) — the climate-adjusted spread of HYDE people (Green Sahara, exposed shelves) on by default (`?spread=0` off)
- [`ops/languages.md`](ops/languages.md) — the Glottolog language baseline (about 1500 CE) and the cited expansions table on the hover card (`?langs=0` off)
- [`ops/other-humans.md`](ops/other-humans.md) — the other-kinds-of-human layer: how it is drawn, where its numbers come from, how sure they are
- [`ops/past-water.md`](ops/past-water.md) — the dated past-water scenarios (Mega-Chad, European LGM, Mesopotamian coast), on by default (`?pastwater=0` off)
- [`ops/previews.md`](ops/previews.md) — per-PR preview links on Cloudflare Pages: the workflow, the data proxy to production, setup
- [`ops/prehistory-population.md`](ops/prehistory-population.md) — the modelled pre-HYDE population (100,000-11,000 BCE): method, sources, choices, limits
- [`ops/routine.md`](ops/routine.md) — how people at street zoom follow a daily routine, its sources, and the URL flags
- [`ops/settlements.md`](ops/settlements.md) — the settlement model (the default Units view): cities, settlement mixes, households, farm layouts
- [`ops/site-terrain.md`](ops/site-terrain.md) — where a group sits inside its cell: the baked terrain image, the ranking rule, how to measure it
- [`ops/smoothness.md`](ops/smoothness.md) — the optional smoothness tests: zooming in and dragging the time bar, what counts as rough, limits, first results
- [`ops/terrain-bench.md`](ops/terrain-bench.md) — the terrain benchmark: how to run it, what each number means, baseline against the goal
- [`ops/terrain-bench/baseline-5943d1f.md`](ops/terrain-bench/baseline-5943d1f.md) — terrain benchmark baseline table at commit 5943d1f
- [`ops/terrain-bench/close-compare.md`](ops/terrain-bench/close-compare.md) — close-up time to detail, before and after task 0009 (headless, interleaved)
- [`ops/terrain-bench/tiles-compare.md`](ops/terrain-bench/tiles-compare.md) — `?terrain_tiles=1` on vs off at commit 5a31a5a
- [`ops/terrain-images.md`](ops/terrain-images.md) — sources, method and regeneration of the per-era Earth terrain images
- [`ops/visual-regression.md`](ops/visual-regression.md) — screenshot regression over ten fixed scenes, this checkout against main: running it, its limits, why CI skips it
- [`ops/water-distance.md`](ops/water-distance.md) — the baked distance-to-fresh-water image that group placement reads
- [`ops/ice-sheets.md`](ops/ice-sheets.md) — PaleoMIST 1.0 dated ice-sheet masks (on by default, `?ice=0` off): source, licence, method, regeneration, checks
- [`ops/avatar.md`](ops/avatar.md) — the 3D person in the card (on by default, `?avatar=0` off): CC0 Quaternius assets and licence, the build script, person → figure, the viewer, how to measure it
- [`ops/mobile.md`](ops/mobile.md) — the site on a phone: what was fixed, what still breaks, touch gestures, timings, how to re-check
- [`ops/first-visit.md`](ops/first-visit.md) — what a stranger opening the link gets: share card, About page and dataset table, opening view and hints
- [`ops/names.md`](ops/names.md) — the imagined-name library (`lib/names.ts`): sound tiers, data asset, rebuild, labels and limits
- [`ops/name-scripts.md`](ops/name-scripts.md) — writing an imagined name in its era's script: the library, its sign tables and lazy Noto subsets, the browser check and limits
- [`ops/close-up-alive.md`](ops/close-up-alive.md) — three close-up prototypes to pick from (follow a day, wild herds, sound): links, what is imagined, checks, ideas not built
- [`ops/core-areas.md`](ops/core-areas.md) — ice age Europe's people gathered into core areas that change with the climate (research 0034)
- [`ops/browser-checks.md`](ops/browser-checks.md) — one command that picks and runs the browser checks a change needs (`pnpm check:browser`), what NOT RUN means, adding a script
- [`ops/shared-links.md`](ops/shared-links.md) — what a shared link carries and how finely, what old and broken links open, Back and Forward, and how it is checked

## Research: question, evidence, verdict (check the status line at the top of each: several recommendations are built)

- [`research/0001-deep-prehistory-sources/research.md`](research/0001-deep-prehistory-sources/research.md) — defensible human-presence sources for 100,000-10,000 BCE and an uncertainty treatment
- [`research/0002-pre-hyde-population-model/research.md`](research/0002-pre-hyde-population-model/research.md) — how to make a labelled, modelled estimate of people, 100,000-10,000 BCE
- [`research/0002-pre-hyde-population-model/timmermann2016/comparison.md`](research/0002-pre-hyde-population-model/timmermann2016/comparison.md) — independent check of the model against Timmermann & Friedrich 2016
- [`research/0003-p3k14c-earliest-dates-by-region/research.md`](research/0003-p3k14c-earliest-dates-by-region/research.md) — what the p3k14c radiocarbon compilation says about when people reached each region
- [`research/0004-ground-view/research.md`](research/0004-ground-view/research.md) — how the hover card can show what a spot looked like on the ground (built: `ops/ground-view.md`)
- [`research/0005-time-use/research.md`](research/0005-time-use/research.md) — time-use studies by way of life, feeding the day API, and a day-clock concept (one of two 0005 research folders)
- [`research/0005-world-population-estimates/research.md`](research/0005-world-population-estimates/research.md) — sourced historical world-population estimates and an honest counter range (the other 0005 research folder)
- [`research/0006-life-course/research.md`](research/0006-life-course/research.md) — honest demographic priors and age sampling (built in `4ae7ab2`)
- [`research/0007-languages-over-time/research.md`](research/0007-languages-over-time/research.md) — what language family can honestly be shown per cell and era (built in `9331154`, `0d4d440`)
- [`research/0008-food-over-time/research.md`](research/0008-food-over-time/research.md) — a cited table of crop and livestock domestication centres and spread fronts (built: `ops/food.md`)
- [`research/0009-model-vs-evidence/research.md`](research/0009-model-vs-evidence/research.md) — the modelled pre-HYDE population against radiocarbon evidence, with proposals P1-P10 (all built but P7 and P10)
- [`research/0010-aadr-ancient-dna-samples-by-region/research.md`](research/0010-aadr-ancient-dna-samples-by-region/research.md) — what the AADR ancient-DNA table says about when people reached each region
- [`research/0011-settlement-patterns/research.md`](research/0011-settlement-patterns/research.md) — sources, decisions and limits for the settlement experiment (built, now the default Units view)
- [`research/0012-group-structure/research.md`](research/0012-group-structure/research.md) — where groups sit in a cell, nested levels, farmer hierarchy, polities (tasks 1-4 built)
- [`research/0013-arrivals-deep-past-source-check/research.md`](research/0013-arrivals-deep-past-source-check/research.md) — the 2026-11-19 source check of the memory-only entries in `arrivals.yaml` and `deep_past.yaml`
- [`research/0014-past-terrain/research.md`](research/0014-past-terrain/research.md) — open past terrain, sea-level and inland-water sources; ranks 1, 3, 4 built
- [`research/0015-world-model-audit/research.md`](research/0015-world-model-audit/research.md) — where the map's model of the world is obviously wrong, checked on the served data, and what was fixed
- [`research/0016-holocene-hand-over/research.md`](research/0016-holocene-hand-over/research.md) — continent shares 100,000 BCE-1900, and the correction to the early-Holocene split at the hand-over to HYDE
- [`research/0017-australia-philippines/research.md`](research/0017-australia-philippines/research.md) — Australia's HYDE total before contact and the empty pre-HYDE Philippines, checked against the sources
- [`research/hosting/hosting-claude.md`](research/hosting/hosting-claude.md) — superseded 2025-08 note on cheap hosting paths
- [`research/hosting/hosting-codex.md`](research/hosting/hosting-codex.md) — superseded 2025-08 note on near-zero-cost hosting (GitHub Pages + R2)
- [`research/interpolation/gpu-interpolation-guide.md`](research/interpolation/gpu-interpolation-guide.md) — a guide to GPU interpolation of population between years (not built)
- [`research/revitalisation/state-of-the-project.md`](research/revitalisation/state-of-the-project.md) — superseded: the original outage investigation and revitalisation plan
- [`research/0018-strategic-overview-2026-11/research.md`](research/0018-strategic-overview-2026-11/research.md) — ranked memo (2026-11-28): what Footsteps is now, five next directions with a first task each, three debts, what to stop
- [`research/0019-farming-fronts-and-the-congo/research.md`](research/0019-farming-fronts-and-the-congo/research.md) — South America, Pacific, Europe farming front and Bantu checks against OpenAlex-found papers; New Zealand from 1300, Congo rainforest collapse 400-1000 CE
- [`research/0021-modern-population-source/research.md`](research/0021-modern-population-source/research.md) — open gridded population for 1950-2025: GHS-POP from 1980, a rough blend for 1950-1970 (built)
- [0020 Close-up wave sceptical review](research/0020-close-up-wave-sceptical-review/research.md): each close-up feature of 20-24 Nov on prod, on vs off, scored; fields vanish at the Nile with trees on; shot scripts fixed
- [`research/0022-landings-2026-11-29-sceptical-review/research.md`](research/0022-landings-2026-11-29-sceptical-review/research.md) — sceptical review of the 29 Nov landings: phone check and close-up refactor sound; stale Cloudflare 1950-2025 maps, inflated 1901-1974 cities, Delft/Rotterdam, EA031 wording, ice counter
- [`research/0023-dwellings-village-zoom/research.md`](research/0023-dwellings-village-zoom/research.md) — dwellings unreadable at village zoom, mostly because people marks cover them; `?dwellings=big,roofs,yard` options with shots, awaiting Will's pick
- [`research/0024-later-landings-2026-11-29-sceptical-review/research.md`](research/0024-later-landings-2026-11-29-sceptical-review/research.md) — the later 29 Nov fixes (first load, Nile fields, globe, Naples, dwellings, spread, notes) hold up; `pnpm visual` baselines are stale, the spread note waits on the whole map, and one night check was lost
- [`research/0025-overnight-wave-2026-12-05-sceptical-review/research.md`](research/0025-overnight-wave-2026-12-05-sceptical-review/research.md) — the 5 Dec overnight wave and the 7 commits after it all hold up on main and prod; one gap: EA012 code 4 wording
- [`research/0026-timeline-audit-gaps/research.md`](research/0026-timeline-audit-gaps/research.md) — the audit's last open gaps: Samoa raised to a genomic floor 0-1300 CE (Harris 2020); Greenland 800, Siberia 1800 and Australia 1000-1500 checked, no change
- [`research/0028-siberia-greenland-australia-sourced/research.md`](research/0028-siberia-greenland-australia-sourced/research.md) — 0026's unread sources read: Siberia lowered ~3x to the Russian counts 1600-1900, Norse Greenland raised to Lynnerup's ~2,000 peak, Greenland 800 and Australia unchanged
- [`research/0029-sceptical-review-10-dec/research.md`](research/0029-sceptical-review-10-dec/research.md) — sceptical review of 9-10 Dec landings: Samoa note gap and stale day-card cache fixed; island way of life, Caucasus herding box, gap-fill key and screenquote shared flag filed
- [`research/0027-prs-184-189-sceptical-review/research.md`](research/0027-prs-184-189-sceptical-review/research.md) — PRs #184-189 checked: #185 and #189 hold; stale gap-fills and dropped corrections on the cards (#186), 🙏 for "absent or not reported" (#187), crash reads as behind (#184), small #188 bugs; 7 tasks filed
- [`research/0031-imagined-names-and-scripts/research.md`](research/0031-imagined-names-and-scripts/research.md) — imagined names from a plausible sound system, spelled in a script in use there then: four sound tiers (PHOIBLE, WALS, Glottolog), a 68-row sourced script table, 31 spelling rules, font subsets 1-45 KB per script; prototype with 20 samples; no writing means romanised only (Will to decide)
- [`research/0030-sceptical-review-11-12-dec/research.md`](research/0030-sceptical-review-11-12-dec/research.md) — sceptical review of the 11-12 Dec landings: atlas ways of life and the gap-fill key hold on a full replay; fire hours, farmer-settled islands and Kola herding filed
- [`research/architecture-review-2026-12/research.md`](research/architecture-review-2026-12/research.md) — architecture review of the world and close-up code: five rules spread over several files, ranked, with first slices and guards; six bugs found (the ground picture shows foragers where the map draws herders)
- [`research/architecture-review-2026-12/ways-of-life-comparison.md`](research/architecture-review-2026-12/ways-of-life-comparison.md) — old against new answers over 123 years when one module took over how people lived and what had arrived; every difference explained
- [`research/0032-map-layers-architecture-review/research.md`](research/0032-map-layers-architecture-review/research.md) — architecture review of the three biggest web map files: three candidates with caller and commit evidence; the grid hook split by owner is built, the left column's cards and `fields.ts` are not
- [`research/0033-open-faster-phone/research.md`](research/0033-open-faster-phone/research.md) — before and after for opening the site on a phone-like connection: what held up the first draw, three fixes (built), and what is left
- [`research/0034-ice-age-clustering/research.md`](research/0034-ice-age-clustering/research.md) — why ice age people look evenly spread, what predicts where dated sites lie, and gathering bands into core areas that change over time (Europe built)
- [`research/0035-step-change/research.md`](research/0035-step-change/research.md) — where a step change could come from: be dealt a random life, the cheap test of it, two runners-up, and what a month of small steps bought
- [`research/cloud-pilot-faster-tests.md`](research/cloud-pilot-faster-tests.md) — three causes of slow tests fixed (food gate, day API shutdown, `Math` in jest), with before and after timings
- [`research/cloud-architecture-1.md`](research/cloud-architecture-1.md) — which card the bottom left column shows, decided in one module instead of all over `FootstepsViz.tsx`: what was tangled, what changed, how it was shown to look the same, what was not checked

## Tasks: spec (`task.md`) and plan (`plan.md`) per piece of work

- [`tasks/0001-people-view-by-zoom/task.md`](tasks/0001-people-view-by-zoom/task.md) ([plan](tasks/0001-people-view-by-zoom/plan.md)) — choose the people view by zoom and make 1900 smooth
- [`tasks/0002-terrain-per-era-earth-images/task.md`](tasks/0002-terrain-per-era-earth-images/task.md) ([plan](tasks/0002-terrain-per-era-earth-images/plan.md)) — per-era Earth images under the people layer
- [`tasks/0003-anthropology-database/task.md`](tasks/0003-anthropology-database/task.md) ([plan](tasks/0003-anthropology-database/plan.md)) — a sourced anthropology record per 5-degree cell and era, served by the day API
- [`tasks/0004-simpler-elegant-time-bar/task.md`](tasks/0004-simpler-elegant-time-bar/task.md) ([plan](tasks/0004-simpler-elegant-time-bar/plan.md)) — one quiet, non-linear time bar
- [`tasks/0005-settlement-patterns/task.md`](tasks/0005-settlement-patterns/task.md) ([plan](tasks/0005-settlement-patterns/plan.md)) — compare modelled settlement patterns against the old Units view
- [`tasks/0006-terrain-tiled-colour-pyramid/task.md`](tasks/0006-terrain-tiled-colour-pyramid/task.md) ([plan](tasks/0006-terrain-tiled-colour-pyramid/plan.md)) — a tiled zoom pyramid for the terrain colour
- [`tasks/0007-adjusted-hyde-spread-flag/task.md`](tasks/0007-adjusted-hyde-spread-flag/task.md) ([plan](tasks/0007-adjusted-hyde-spread-flag/plan.md)) — show the climate-adjusted HYDE spread behind `?spread=1`
- [`tasks/0008-languages-cited-expansions/task.md`](tasks/0008-languages-cited-expansions/task.md) ([plan](tasks/0008-languages-cited-expansions/plan.md)) — cited language expansions as a hover line behind `?langs=deep`
- [`tasks/0009-terrain-close-up-time-to-detail/task.md`](tasks/0009-terrain-close-up-time-to-detail/task.md) ([plan](tasks/0009-terrain-close-up-time-to-detail/plan.md)) — halve the close-up 3D time to detail
- [`tasks/0010-guided-tour/task.md`](tasks/0010-guided-tour/task.md) ([plan](tasks/0010-guided-tour/plan.md)) — a nine-stop guided tour (the tour was removed on 2026-11-28)
- [`tasks/0011-past-water-lgm-europe-mesopotamia/task.md`](tasks/0011-past-water-lgm-europe-mesopotamia/task.md) ([plan](tasks/0011-past-water-lgm-europe-mesopotamia/plan.md)) — European LGM and Mesopotamian past-water scenarios behind `?pastwater=1`
- [`tasks/0012-pre-hyde-research-0009-rest/task.md`](tasks/0012-pre-hyde-research-0009-rest/task.md) ([plan](tasks/0012-pre-hyde-research-0009-rest/plan.md)) — research 0009 P5, P6, P8 and the rest of P9 in the pre-HYDE model
- [`work/tasks/0001-time-slider-mobile-labels.md`](work/tasks/0001-time-slider-mobile-labels.md) — done (2025-09): stop the TimeSlider's labels overlapping on small screens
- [`work/tasks/0002-static-export.md`](work/tasks/0002-static-export.md) — done (2025-09): serve footsteps-web as a static Next.js export
- [`work/tasks/0003-anthrome-overlay.md`](work/tasks/0003-anthrome-overlay.md) — paused (2025-09): prototype anthrome overlay tiles and a UI toggle
- [`tasks/0013-ice-sheets-dated-extent/task.md`](tasks/0013-ice-sheets-dated-extent/task.md) ([plan](tasks/0013-ice-sheets-dated-extent/plan.md)) — ice sheets at their dated extent behind `?ice=1`, on the Earth image and the close-up
- [`tasks/0014-first-load-time-to-first-people/task.md`](tasks/0014-first-load-time-to-first-people/task.md) ([plan](tasks/0014-first-load-time-to-first-people/plan.md)) — cut the time to first people on a cold visit
- [`tasks/0017-biome-tree-impostors/task.md`](tasks/0017-biome-tree-impostors/task.md) — opt-in shaded tree impostors, placement and performance acceptance
- [`tasks/0017-biome-tree-impostors/plan.md`](tasks/0017-biome-tree-impostors/plan.md) — implementation, alternatives and verification
- [`tasks/0015-close-up-light-sky-water/task.md`](tasks/0015-close-up-light-sky-water/task.md) ([plan](tasks/0015-close-up-light-sky-water/plan.md)) — close-up light from the sun clock, haze into a sky and moving water behind `?sky=1`
- [`tasks/0016-fields-gardens-paths-around-settlements/task.md`](tasks/0016-fields-gardens-paths-around-settlements/task.md) ([plan](tasks/0016-fields-gardens-paths-around-settlements/plan.md)) — fields, gardens, corrals and worn paths round settlements in the close-up behind `?fields=1`
- [`tasks/0018-3d-animated-person-part-1/task.md`](tasks/0018-3d-animated-person-part-1/task.md) ([plan](tasks/0018-3d-animated-person-part-1/plan.md)) — 3D animated person, part 1: a rigged CC0 human in the person card behind `?avatar=3d`
- [`tasks/0019-3d-animated-person-part-2-wardrobe-work/task.md`](tasks/0019-3d-animated-person-part-2-wardrobe-work/task.md) ([plan](tasks/0019-3d-animated-person-part-2-wardrobe-work/plan.md)) — 3D animated person, part 2: wardrobe by era, region, climate and way of life from a cited table, tools and work loops by role, behind `?avatar=3d`
- [`tasks/0020-modern-population-maps/task.md`](tasks/0020-modern-population-maps/task.md) ([plan](tasks/0020-modern-population-maps/plan.md)) — real maps of people for 1950-2025
- [`tasks/0021-cited-timeline-audit-gaps/task.md`](tasks/0021-cited-timeline-audit-gaps/task.md) ([plan](tasks/0021-cited-timeline-audit-gaps/plan.md)) — cited rows for the timeline-audit gaps: dated region targets, Siberia and Norse Greenland
- [`tasks/0022-close-up-tests-sleep-cycle/task.md`](tasks/0022-close-up-tests-sleep-cycle/task.md) ([plan](tasks/0022-close-up-tests-sleep-cycle/plan.md)) — sleep-cycle tests for the Dec 20 close-up changes: herds in the draw order and by zoom, index fragments in the docs check, dead `evidenceAt` removed
- [`tasks/0023-close-up-alive-prototypes/task.md`](tasks/0023-close-up-alive-prototypes/task.md) ([plan](tasks/0023-close-up-alive-prototypes/plan.md)) — three small ways to make the close-up feel alive, each behind its own flag
- [`tasks/0024-one-owner-ways-of-life/task.md`](tasks/0024-one-owner-ways-of-life/task.md) ([plan](tasks/0024-one-owner-ways-of-life/plan.md)) — one module for how people lived and which animals had arrived (review candidate 1)
- [`tasks/0025-stop-repeat-map-layer-bugs/task.md`](tasks/0025-stop-repeat-map-layer-bugs/task.md) ([plan](tasks/0025-stop-repeat-map-layer-bugs/plan.md)) — the map layers: one owner per repeated rule, a check per repeated mistake
- [`tasks/0026-footsteps-type-check-the-food-and/task.md`](tasks/0026-footsteps-type-check-the-food-and/task.md) — mypy over the food and anthropology Python, run by pytest
- [`tasks/0037-footsteps-tests-for-lib-geo-ts/task.md`](tasks/0037-footsteps-tests-for-lib-geo-ts/task.md) — tests for `lib/geo.ts`, the shared distances and grid cells
- [`tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md`](tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md) ([spec](tasks/0029-footsteps-lib-routine-ts-one-owner/task.md)) — one owner per rule of what people do at each hour, and where the app still disagrees with itself, for Will
- [`tasks/0027-footsteps-fields-ts-31-kb-split/task.md`](tasks/0027-footsteps-fields-ts-31-kb-split/task.md) ([note](tasks/0027-footsteps-fields-ts-31-kb-split/note.md)) — fields.ts split so each field rule has one owner
- [`tasks/0028-footsteps-the-person-s-day-api/note.md`](tasks/0028-footsteps-the-person-s-day-api/note.md) ([spec](tasks/0028-footsteps-the-person-s-day-api/task.md)) — the person's-day API under a failing model or store: each case and its result, the limits, what is unproven
- [`tasks/0042-footsteps-prehistory-population-sourced-steps/findings.md`](tasks/0042-footsteps-prehistory-population-sourced-steps/findings.md) ([spec](tasks/0042-footsteps-prehistory-population-sourced-steps/task.md), [plan](tasks/0042-footsteps-prehistory-population-sourced-steps/plan.md)) — the population before 10,000 BCE: where it falls outside the published estimates we cite, and how much of it is guesswork
- [`tasks/0039-footsteps-close3d-ts-one-clear-set/plan.md`](tasks/0039-footsteps-close3d-ts-one-clear-set/plan.md) ([spec](tasks/0039-footsteps-close3d-ts-one-clear-set/task.md)) — one table of steps from the flat map to the 3D close-up and back, and what was measured going in and out ten times
- [`tasks/0043-footsteps-avatarspec-ts-one-named-step/task.md`](tasks/0043-footsteps-avatarspec-ts-one-named-step/task.md) — split `avatarSpec()` into named steps with the order of its random draws in one place, no figure changed
- [`tasks/0033-footsteps-script-glyphs-py-and-anthropology/task.md`](tasks/0033-footsteps-script-glyphs-py-and-anthropology/task.md) ([findings](tasks/0033-footsteps-script-glyphs-py-and-anthropology/findings.md)) — the sign-table and atlas builds split into read, check, fill and write, and what the new claims check found in the hand-written fact files
- [`tasks/0045-footsteps-moving-the-map-useglobeviewstate-its/task.md`](tasks/0045-footsteps-moving-the-map-useglobeviewstate-its/task.md) — the map's limits and the WASD pan as plain functions with tests, behaviour unchanged
- [`tasks/0046-footsteps-settlementunits-ts-placing-groups-on/task.md`](tasks/0046-footsteps-settlementunits-ts-placing-groups-on/task.md) — `buildSettlementUnits` split into named steps, each with its own test, and the map unchanged to the last number
- [`tasks/0040-footsteps-the-time-bar-and-time/plan.md`](tasks/0040-footsteps-the-time-bar-and-time/plan.md) ([spec](tasks/0040-footsteps-the-time-bar-and-time/task.md)) — one idea of time for the two time bars: where they disagreed and what was chosen
- [`tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/findings.md`](tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/findings.md) ([spec](tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/task.md), [plan](tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/plan.md)) — the people grid's path from a change of year to a change of picture, who decides each step, and the bugs that came back
- [`tasks/0034-footsteps-list-every-flag-delete-the/audit.md`](tasks/0034-footsteps-list-every-flag-delete-the/audit.md) ([spec](tasks/0034-footsteps-list-every-flag-delete-the/task.md)) — every URL flag: what was decided, how much code it carries, and the questions waiting for Will
- [`tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md`](tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md) ([spec](tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/task.md)) — why 119 edits went through `FootstepsViz.tsx`, the lists and state parts that replaced it, and two past features redone
- [`tasks/0048-footsteps-22-verify-scripts-become-one/task.md`](tasks/0048-footsteps-22-verify-scripts-become-one/task.md) ([report](tasks/0048-footsteps-22-verify-scripts-become-one/report.md)) — the browser scripts become one command; every script gone through, with time and lines before and after
- [`tasks/0049-footsteps-routine-ts-one-table-of/task.md`](tasks/0049-footsteps-routine-ts-one-table-of/task.md) ([report](tasks/0049-footsteps-routine-ts-one-table-of/report.md)) — the daily routine as one table of facts, walked for every era; herders without herds and potters before pottery fixed, doubts for Will
- [`tasks/0050-one-place-per-flag/plan.md`](tasks/0050-one-place-per-flag/plan.md) ([spec](tasks/0050-one-place-per-flag/task.md)) — which part of the code makes every change hardest, measured from 30 days of history; URL flags become one row each, with a past feature redone
- [`tasks/0051-footsteps-claims-check-py-24-kb/task.md`](tasks/0051-footsteps-claims-check-py-24-kb/task.md) ([findings](tasks/0051-footsteps-claims-check-py-24-kb/findings.md)) — the claims check split into one module and test file per check, listed in one table, and how old against new was compared
- [`tasks/0053-footsteps-nobody-does-a-job-before/task.md`](tasks/0053-footsteps-nobody-does-a-job-before/task.md) ([report](tasks/0053-footsteps-nobody-does-a-job-before/report.md)) — nobody does a job before it existed: the one dated list of roles, who changed, and what is still unsourced
- [`tasks/0054-footsteps-buildings-crops-clothes-and-tools/task.md`](tasks/0054-footsteps-buildings-crops-clothes-and-tools/task.md) ([report](tasks/0054-footsteps-buildings-crops-clothes-and-tools/report.md)) — things in the close-up never appear before they existed there: wool, felt, goat-hair, linen and stitched shoes now dated; pottery, tile, cotton and metal still unsourced
- [`tasks/0055-footsteps-a-shared-link-always-opens/task.md`](tasks/0055-footsteps-a-shared-link-always-opens/task.md) ([report](tasks/0055-footsteps-a-shared-link-always-opens/report.md)) — a shared link always opens the same view: the address follows the map, broken and old links open something sensible

## Design

- [`design-system.md`](design-system.md) — practical UI rules that match the design philosophy (last revised 2025-09)
- [`design/icons.md`](design/icons.md) — the shared icon system: every icon goes through `<Icon name>` (emoji now, line SVGs later), with the concept inventory and proposed style
- [`design/explorations/index.md`](design/explorations/index.md) — ten design explorations for the constants of human life, with a feasibility verdict each
- [`philosophy/design-philosophy.md`](philosophy/design-philosophy.md) — Will's design philosophy: the experience wanted and the design system that follows
- [`philosophy/human-constants.md`](philosophy/human-constants.md) — the constants of human life Footsteps could show, beyond where and how many
- [`philosophy/one-pager.md`](philosophy/one-pager.md) — historical: the original one-page pitch, superseded by the vision
- [`design/hud.md`](design/hud.md) — what each part of the on-screen display is for, and the rules for adding to it
- [`design/numbers-shown.md`](design/numbers-shown.md) — every number and date on screen, its source, how sure it says it is, the one rule that words it, and wording for Will to judge
