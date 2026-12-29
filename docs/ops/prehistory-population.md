---
id: prehistory-population
datasets: [tallavaara, krapp, beyer, natural-earth, hyde]
type: reference
purpose: "Method, sources, choices and limits of the modelled pre-HYDE population (100,000-11,000 BCE)"
updated: 2026-12-27
---

# Modelled population before HYDE

`footstep-generator/prehistory_population.py` writes `data/tiles/prehistory/humans_{year}.webp`
for every 1,000 years from 100,000 to 11,000 BCE (90 images, ~1.7 MB in all) and
`totals.json` (low / central / high people per year). **This is a model, not data.** It
says where a forager population of a published size would sit if density followed plant
productivity, and nothing it draws has been seen in the ground. Any screen that shows
it must say "modelled". Design and sources: [research 0002](../research/0002-pre-hyde-population-model/research.md).

**In the app.** The images use `grid_image.py`'s encoding (`LEVELS`, `MAX_PEOPLE`) at 720 × 360 (0.5°)
instead of 4320 × 2160. They are published into the same `/grid/` directory as HYDE's (`scripts/deploy-budgie.sh`
rsyncs `data/tiles/prehistory/`; `scripts/smoke.sh` checks all 90), and `gridData.ts` decodes each as 6 × 6 cells of HYDE's
5′ grid, so cell ids, the glow texture and the year morph work across 10,000 BCE. **A block's people go only to its land sub-cells at that year's sea level**
(next paragraph), equally among them.
**Land sub-cells.** The model works at 0.5°, so it cannot know a block's coast. `hooks/landSubcells.ts` asks the baked site terrain
(`public/sites/site_terrain.webp`, [site terrain](site-terrain.md)) which of a block's 36 sub-cells are land at `seaLevelAt(year)`: a sub-cell counts when
under half of its 2 × 2 terrain pixels are sea (a pixel's sea counts only while `depth > drop`, as in `siteRanking.ts`). The block's people are then split equally
over those sub-cells, as exact floats (the old equal share re-rounded each part to an encoding level, so block totals drifted by a few percent). If no sub-cell is
mostly land, the ones with any land take them; a block that is **all sea** at that level keeps its people on every sub-cell, where the model put them
(`GridData.seaBlocks` counts them: 1 block at 21,000 BCE, 4 at 40,000, 8 at 12,000). The terrain image (2.4 MB) is fetched for every modelled year
and shared with the group ranker; if it fails to load people are shared equally as before. The encoding constants are untouched, so no image
was regenerated or republished. The mask is app-side: `prehistory_population.py` and its totals are unchanged.
Measured on the shipped images (`landSubcells.real.test.ts`; people on sub-cells that are wholly sea at that year's level):

| Year | Sea level | People before → after | Cells before → after | World total before → after |
|---|---|---|---|---|
| 21,000 BCE | −129 m | 70,606 → 302 | 1,175,040 → 1,156,314 (12,831 → 36 wholly-sea cells) | 3,703,509 → 3,702,465 |
| 40,000 BCE | −76 m | 36,613 → 153 | 1,032,732 → 1,013,415 | 1,667,877 → 1,666,395 |
| 12,000 BCE | −76 m | 75,849 → 411 | 1,982,772 → 1,920,164 | 4,528,813 → 4,525,923 |

What is left is the all-sea blocks (302 people at 21,000 BCE). The small world-total change (0.03 %) is the old rounding going away: each block's total is now
exactly its image's, and the image's own totals are unchanged. Exposed shelves gain their people (Doggerland 4,133 → 4,135, Sunda 314,317 → 314,324 at 21,000 BCE;
Beringia 476 → 336 because its blocks are partly sea).
`totals.json` is also written to `footsteps-web/public/prehistory_totals.json` (a full default run only) and bundled:
`lib/time.ts` (`PEOPLE_TOTALS`, `populationRangeAt`) turns it into the counter's range, e.g. "~1.9–7.4 million, modelled".
Where it shows "modelled": counter and its note (top left), the timeline header chip and the pale people bars with a
"modelled | HYDE, measured" boundary, "How we know this" (with a link to the model), and the place card (read per 0.5° block).
"Imagine their day" and the portrait work for these years too: the anthropology atlas has a modelled record per 5° cell × 1,000-year era
(`footstep-generator/anthropology/deep.py`, see its README), and the day card is labelled "Speculative · modelled people".
A band is drawn only where a block holds about 540+ people (15 per HYDE cell), so before ~12,000 BCE clickable people are rare (e.g. around Lake Victoria and Sri Lanka at 20,000 BCE).

## Run

```bash
# inputs (all gitignored under data/raw/): Beyer 2020 (see climate-series.md), Krapp 2021,
# HYDE 3.5 (see grid-images.md, terrain-images.md), and:
mkdir -p data/raw/naturalearth data/raw/tallavaara2018
for f in ne_10m_rivers_lake_centerlines ne_10m_lakes; do curl -L -o data/raw/naturalearth/$f.geojson \
  https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/$f.geojson; done
poetry run python footstep-generator/prehistory_population.py --verify          # all 90 years, ~4 min
poetry run python footstep-generator/prehistory_population.py -40000 -20000     # some years
poetry run python footstep-generator/prehistory_population.py --dates early     # other arrival column
poetry run pytest footstep-generator/tests/test_prehistory_population.py -q     # real-data tests skip if inputs are absent
```

`--dates early|late` swaps the arrival column of `arrivals.yaml` (`central` by default); the
documented alternatives (`alt`) are not wired to a switch.

When regeneration runs in a worktree, copy its entire `data/tiles/prehistory/` directory
into the main checkout before deploying from main. Compare SHA-256 hashes against the
regeneration manifest; merging code does not copy these gitignored images.
`GRID_ONLY=1 scripts/deploy-budgie.sh` publishes the population images (the app and API deploy themselves from `main`). The one-day image cache would otherwise serve the old population even after the origin
files are replaced, so the app asks for these images as `/grid/humans_{year}.webp?v=N` (`modelledGrids` in
`footsteps-web/lib/dataFiles.json`, one version per dataset; years from 10,000 BCE have their own, `hydeGrids`). **After
regenerating and publishing, bump `modelledGrids`' version**, then compare the public response bytes of the versioned URLs
with the regenerated files (`curl .../grid/humans_-40000.webp?v=N | cmp - data/tiles/prehistory/humans_-40000.webp`).
The bare URLs stay cached at the edge until they expire (a day) or are purged in Cloudflare
(Caching → Configuration → Custom Purge → URL, at most 30 per request); only an old tab or a script still asks for them.
`scripts/smoke.sh` asks with the same version.
Run `scripts/smoke.sh https://footsteps.willhs.me`. Arrival dates in the images are pinned by
`footstep-generator/tests/test_prehistory_population.py`, and that a browser decodes them by `pnpm check:browser --only webp-decode`.

**Published 2026-12-06 (Steady d357b4fd).** Prod's images dated from 28 Nov 21:47 NZDT, before the Philippines row (`91eb9cf`,
23:44): 48 of 90 years differed from a build of main (every step 58,000-11,000 BCE). Rebuilt from main (`prehistory_population.py --verify`,
~11 min; `holocene_shares.py --check`, `anthropology/deep.py` and `evidence/model_vs_evidence.py` re-run: `holoceneShares.json`, the atlas,
`prehistory_totals.json` and research 0009's results were already current, no diff), then the 90 images were copied with the `rsync` line of
`deploy-budgie.sh`'s `sync_grid` (the script itself also resends the HYDE grid, which this job did not rebuild), and `MODELLED_GRID_VERSION`
went 1 → 2. Public bytes under `?v=2`: all 90 identical to the build; Philippines box (116.9-127 E, 7.5-21 N, cell centres) at
40,000 BCE 1,339 people in 14 cells → 26,514 in 139. The bare `/grid/humans_{-58000..-11000}.webp` URLs were still cached at the edge
(`cf-cache-status: HIT`, age ~1 h of a 1-day max-age) and will expire by themselves; purge is Steady 70d2801a. `scripts/smoke.sh`
against prod: 346 ok, no warnings or failures.

The arrival corrections from commit `66b5c2d` were published on 2026-11-14: all 90
regenerated images were copied into main, deployed to budgie, and their Cloudflare URLs
purged. Public response SHA-256 hashes match the original regeneration manifest for
every modelled year. The dependent anthropology atlas was deployed with the API.
Live browser decoding confirmed empty Jerusalem/Lhasa/Kyushu checkpoints at 100,000
and 50,000 BCE and populated checkpoints at 30,000 and 28,000 BCE. The browser script
captured Grid, Units and Dots views, then exited nonzero because its development-only
hydration-warning filter does not recognise production React error `#418` (the existing
deep-link hydration issue noted in research 0009). Fixed 15 Nov 2026: the hydration error is gone
and the script no longer filters any error, so it exits 0 against `next dev` and a production build.

Rerun 2026-11-19 for Hokkaido 38 -> 30 ka and Ryukyu 38 -> 36 ka (`7e31399`): 11 images changed (36,000 to 26,000 BCE), `totals.json` did not; published to budgie the same day (regenerated in a later job's workspace; all 90 images matched the manifest; rsync with `--checksum` sent exactly those 11; no Cloudflare purge was possible from the job, so reload with the cache disabled if an old Hokkaido band shows)
(hashes and the publish steps are in [research 0013](../research/0013-arrivals-deep-past-source-check/research.md#rerun-2026-11-19)). A fresh checkout's `data/raw/` has no `naturalearth/`:
download it first (commands above). Regeneration is deterministic: unchanged years came out byte-identical.

Rerun 2026-11-21 for research 0009 P3: `southeast_asia_mainland` capped at 22°N, new `south_china` row (22-28°N, 92-112°E) at 42 ka / ramp 8: 36 of 90 images changed (68,000 to 33,000 BCE),
`totals.json` did not, Kunming, Guilin and Yuchanyan are empty until 40,000 BCE (was 68,000). Numbers and hashes in
[research 0009](../research/0009-model-vs-evidence/research.md#after-p3-southern-china-split-from-mainland-southeast-asia-2026-11-21). Publishing the 36 images to budgie is a separate step (`GRID_ONLY=1 scripts/deploy-budgie.sh`).

Rerun 2026-11-21 for research 0009 P5, P6, P8 and the rest of P9 (task 0012): west Europe at half density 26-20 ka (`density_multiplier`; its
26-20 / 36-30 ka ratio 1.49 → 0.78), ramps steppe and central Asia 4 → 2 ka and east Asia 4 → 8 ka, the counter's range widened by the
share of people with no evidence behind their regional weight (`weight_evidence: none`, `unevidenced_share` in `totals.json`: 40% at 20 ka,
range 2.3–8.0 M → 1.8–11.2 M), and Madagascar, the Caribbean and Arctic Canada kept out of the HYDE blend until arrival (`hyde_after_arrival`).
28 of 90 images changed; central totals unchanged. Numbers and hashes in
[research 0009](../research/0009-model-vs-evidence/research.md#after-p5-p6-p8-and-p9-2026-11-21); published to budgie from the same job.

## Method

**Every number has a basis.** In the code each constant is declared with a `Source` or a `Guess` (`footstep-generator/provenance.py`);
`arrivals.yaml` carries the same in `field_basis`, `<field>_basis`, `basis` and `source`. `test_prehistory_sources.py` fails when a number has
neither. How the results compare with published estimates: [findings](../tasks/0042-footsteps-prehistory-population-sourced-steps/findings.md).

Each step below is the function named in brackets (`STEPS` lists them in order; `Model.step` runs them). For each slider year (BP = 1950 − year), on the 0.5° grid of Krapp and Beyer (row 0 = 90°N):

1. **Climate.** Beyer et al. 2020 annual mean temperature and annual precipitation, linearly
   interpolated between its 1–2 ka steps. Cells Beyer has no data for (shelf, south of 60°S)
   borrow their neighbours' values.
2. **NPP** (`climate_npp`, with step 1). The Miami model (Lieth 1975) from those two: the lesser of
   `3000 / (1 + exp(1.315 − 0.119 T))` and `3000 (1 − exp(−0.000664 P))`, g/m²/yr.
   It knows nothing of CO₂ or seasonality (a glacial CO₂ penalty would lower NPP everywhere).
   Beyer's own `npp` layer is not used.
3. **Density** (`forager_density`). Tallavaara, Eronen & Luoto 2018 (PNAS 115:1232), NPP-only fit from their
   published script (Zenodo 1167852, `Tallavaara_Data_analyses.pdf` section 4.1, CC BY 4.0):
   `ln(people / 100 km²) = −0.13527 + 0.0028623 · NPP` up to NPP 1,371.7, then slope −0.000212.
   n = 299 ethnographic groups, R² = 0.45. It is the fit's median; the scale step removes the
   level, so only the shape (where is it denser) survives.
4. **Habitat** (`habitat_multiplier`; the sizes are guesses, `habitat_rules` in `arrivals.yaml`):
   - cold: coldest-month mean temperature from Beyer's monthly layers, 0 below −35 °C, 1 above −20 °C;
   - aridity: NPP 0 below 100, linear to 1 at 300;
   - coast ×1.5 (land cell touching sea; the 20 km rule is applied to the whole 0.5° cell);
   - river ×1.3 and lake ×1.3 (cell holds a Natural Earth 10m river or lake; present-day courses stand in for the past);
   - ecotone ×1.2 (the 3×3 neighbourhood has a second Krapp biome);
   - multipliers stack (at most ×3).
5. **Ice and sea** (`potential_and_climate`, which also multiplies steps 2-5 into people per cell). Krapp's land, sea and ice (`terrain_image.biome`), interpolated between
   1 ka steps, so the masks match the terrain images. Habitable area = land − ice; shelf
   exposed at low sea level counts as land.
6. **Who was there** (`presence`). Each cell belongs to the first `arrivals.yaml` region whose box holds its
   centre, else the nearest box. Density ramps 0 → 1 over `ramp_ka` after the region's central arrival
   date (`ramp_ka` 0 is a step). The mask is blurred by 1.5 cells so box edges are not rulers,
   then zeroed in cells whose region has not arrived. Smoothing must not create an early arrival.
   Specific boxes precede their continental boxes: Levant/north Arabia and south Arabia before Africa,
   southern Iberia/Sicily before Africa, Tibet before South/East Asia, and the Japanese island boxes
   before East Asia. Primorye/Sakhalin explicitly use continental East Asian dates; Honduras/Nicaragua
   use North America's dates. Siberia's central onset is 40 ka BP with an 8 ka ramp (research 0009 P4).
   A row's optional `density_multiplier` ([[ka BP, m], ...], linear) scales its occupancy before the blur: west Europe falls
   to ×0.27 at 23 ka (research 0009 P5, deepened by 0016), so the glacial maximum shows the contraction the dated sites show.
7. **Scale** (`world_range`, then `scale_to_world`). One multiplier per step so the world total equals the central curve below (so what P5 removes from
   west Europe goes to every other region).
8. **Hand-over** (`hand_over`). `weight = clip((year + 14000) / 4000, 0, 1)`; each cell is
   `(1 − weight) · model + weight · HYDE`, with HYDE's 10,000 BCE people summed 6 × 6 to 0.5°.
   At 12,000 BCE it is half and half; at 10,000 BCE it is HYDE itself. The low and high totals
   blend toward HYDE's total the same way, so the range closes at the join. The window starts at
   14,000 BCE (the central Americas arrival), so HYDE's Americas never reach the map before people do.
   Rows with `hyde_after_arrival` (Madagascar, the Caribbean, Arctic Canada) take no HYDE people before their arrival;
   those people go pro rata to the rest of HYDE's grid, so the total is unchanged (research 0009 P9).
   It is 4,000 years because the model and HYDE disagree about *where* (below): a 2,000-year
   blend moved 73% and 66% of the world's people between 1,000-year images (12→11 ka, 11→10 ka),
   against 11–22% elsewhere. At 4,000 years the steps are 48, 52, 36 and 33%: smoother, but the
   geography still visibly shifts (people thin out of Africa and thicken in the Americas) because the two
   disagree. `test_real_handover_moves_people_no_faster_than_the_years_around_it` holds the maximum under 60%.
   Measured by L1 distance between consecutive images, normalised by the larger total.

Images show the **central** curve; low and high exist only in `totals.json`.

## World-total curve

Millions of people; log-interpolated in age and held flat beyond the ends (`WORLD_CURVE`).

| Age (ka BP) | Low | Central | High | Basis |
|---|---|---|---|---|
| 11.95 (10,000 BCE) | 4.0 | **4.6** | 6.0 | HYDE 3.5 (central); ~12 ka literature range 4–6 M |
| 21 (LGM) | 2.1 | 4.0 | 8.3 | Old World: carnivore densities (low), forager densities (high), Gautney & Holliday 2015 (secondhand); central is a choice |
| 30 | 1.4 | 2.8 | 5.0 | choice |
| 40 | 1.0 | 1.8 | 3.0 | research 0002 synthesis (Biraben 1.5 M unverified) |
| 70 | 0.3 | 0.55 | 1.0 | research 0002 synthesis |
| 100 | 0.10 | 0.20 | 0.40 | 130 ka census 0.1–0.3 M from genetics (Sjödin 2012, secondhand), rising |

The columns come from different studies. Low and high are **not** one family of curves, and the high
column dips at 12 ka (6.0 M) below its LGM value (8.3 M). They are what the counter shows as a range, not a
confidence interval. Every figure marked secondhand or synthesis needs its paper checked before it is shown as sourced.

**Widened for weights no evidence tests** (research 0009 P8, a presentation choice): `unevidenced_share` is the share of the
model's people in rows marked `weight_evidence: none` (South, mainland south of 22°N and island Southeast Asia, Sahul, Japan,
Tibet; 0 before 70 ka BP, 40% at 20 ka, at most 45%). Those people could be half or double (`UNEVIDENCED_FACTOR` 2), so
`totals.json` low = curve low × (1 − share / 2) and high = curve high × (1 + share), then blended toward HYDE. Central is the curve.

## What the first run says

- Central totals: 0.20 M (100,000 BCE), 0.51 M (70,000), 1.67 M (40,000), 3.85 M (20,000), 4.58 M (11,000).
  The model holds ~14% of the people the Tallavaara fit would put on every ice-free cell once
  everyone has arrived, so the scale step never asks for more than the fit allows.
- Africa alone until the first exit; mainland Southeast Asia south of 22°N at 70 ka (southern China, 22-28°N, at 42 ka since 2026-11-21); Sahul at 50 ka; the Americas from 16 ka (all central dates; since 2026-11-28 a thin x0.05 scatter in North America from 23 ka, research 0016).
- At the last glacial maximum northern Europe is empty and the southern refugia (Iberia, Italy, the Balkans) hold people; this comes
  from the cold rule, not from the `refugia` list, which is documentation only.
- Where it disagrees with HYDE (the pure model at 12,000 BCE, before the blend was lengthened to 14,000 BCE, against HYDE's 10,000 BCE grid):
  the same total (4.46 M vs 4.59 M) but different places: Africa 33% vs 8%, the Americas 20% vs 51%,
  northern Asia 0.4% vs 4%. Across the hand-over people therefore fade out of Africa and
  into the Americas on the map. The total is smooth; the geography is not. Either HYDE or this
  model is wrong about early-Holocene Africa and America, and nothing here settles which.

**Continental shares across the hand-over (2026-11-28).** The app now rescales each continent's total for 13,000-4,000 BCE
(`lib/holoceneShares.ts`, table built by `footstep-generator/holocene_shares.py`, research 0016), so the disagreement above no longer reaches the map:
continents follow the pure model's shares through the blend and fade to HYDE's by 3000 BCE; within a continent the blend is unchanged.
Re-run `holocene_shares.py` whenever these images or HYDE's are regenerated.

## Known limits and choices

- **Rules not applied as written.** (1) `ramp`'s neighbour-front rule is dropped: at 0.5° a step-by-step front moves
  ~55 km per 1,000 years, far slower than the table's own dates. Arrival date plus ramp stage the spread instead.
  (2) The `refugia` boxes are not a mechanism (above). (3) River and lake cells use present-day courses.
- **Region boxes are coarse rectangles.** Mainland Southeast Asia (central 70 ka, "low confidence, two bones")
  shows as a rectangle with people before South Asia or the Levant. The 46 ka alternative would close
  the gap; switching it is a decision for Will. `madagascar_indian_ocean` and `caribbean` were added to the
  table because the Africa and North America boxes would otherwise populate those islands from the start.
- **Other hominins** (Neanderthals, Denisovans) are not drawn and not counted.
- **Canada north of 56°N** belongs to the Arctic region (4.5 ka) and stays empty until HYDE's own 10,000 BCE image (kept out of the blend since 2026-11-21).
- **NPP fit transfer.** Trained on recent foragers at present-day CO₂. No CO₂ term, no biodiversity or pathogen term.
- **Not compared yet** with Timmermann & Friedrich 2016 (CC BY-NC); research 0002 step 7.
- Sea-level uncertainty (±5 m) and Krapp's 0.5° land mask make coasts soft; exposed shelf is only as good as Krapp's mask.

Arrival-mask clamping does not alter the HYDE hand-over; `hyde_after_arrival` does, for Madagascar, the Caribbean and
Arctic Canada only. The catch-all `pacific_remote` (which holds the Philippines) still takes HYDE's people from 14,000 BCE.
The central curve is unchanged by every region change; the low/high range moves with `unevidenced_share`. A full run
rewrites both copies of `totals.json`. The default interval has **90** images; 10,000 BCE is the separate measured HYDE image.

## Sources

| Input | Where | Licence |
|---|---|---|
| Beyer, Krapp & Manica 2020, `LateQuaternary_Environment.nc`, 1,333,236,636 bytes, md5 `d23abb7ce8671433ea36a2cae814ebab`, sha256 `7312280854bab9e95f8721c80050c0889b29ad3087a00bd264e7500d33d19857` | `data/raw/beyer2020/` | CC BY 4.0 |
| Tallavaara et al. 2018, Zenodo 1167852 (record `1069786` redirects to it): `Data_analyses.pdf` md5 `84e487576cf03b9668311267e8ae1a1d`, `Dataset_4.xls` md5 `8ccd7d54d6bda8902ea8f4b91f6e3696`; coefficients transcribed into `TALLAVAARA` | `data/raw/tallavaara2018/` | CC BY 4.0 |
| Krapp et al. 2021 biomes (land, sea, ice) | `data/raw/krapp2021/` | CC BY 4.0 |
| HYDE 3.5, `popd_10000BC.asc` | `data/raw/hyde-3.5/` | HYDE 3.5 |
| Natural Earth 10m rivers and lakes v5.1.2: rivers sha256 `bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a`, lakes sha256 `2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9` | `data/raw/naturalearth/` | public domain |

## Tests

`footstep-generator/tests/test_prehistory_sources.py`: every number in the code and in `arrivals.yaml` has a source or is marked a guess.

`footstep-generator/tests/test_prehistory_population.py`: the curve and its HYDE anchor, the NPP and density
functions against their published forms, arrival ramps, region assignment, a synthetic world (each step's total equals
the curve, only Africa at 100 ka, convergence on HYDE), the image round trip, and with real inputs (skipped when absent):
the 11,000 BCE grid is within 5% of HYDE's total and nearer to HYDE than 12,000 BCE, and no one lives on ice or sea.
