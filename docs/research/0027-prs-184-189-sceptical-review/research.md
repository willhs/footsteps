---
id: research-0027-prs-184-189-sceptical-review
type: research
purpose: "Sceptical review of open PRs #187-189 and merged PRs #184-186, each claim checked against code, data, prod and the PR previews"
date: 2026-12-10
status: done
tags: [review, data-drift, samoa, world-corrections, person-card, ethnography, time-scrub, ice, prod]
related: ["research/0025-overnight-wave-2026-12-05-sceptical-review/research.md", "research/0026-timeline-audit-gaps/research.md", "ops/ethnography.md", "ops/ice-sheets.md"]
---

# Sceptical review of PRs #184-189

**Question.** Do the three merged PRs (#184 data drift, #185 Samoa, #186 one corrected world) and the three open ones (#187 who
they knew / how they lived, #188 smoother year change, #189 human-constants docs) do what they say? What could they break?

**Answer.** Mostly yes. #185 and #189 hold. The other four each have at least one real defect. Seven Steady tasks were filed:

| # | Finding | Severity | Task |
|---|---|---|---|
| 186 | Cached model gap-fills were kept for cells whose way of life changed. Prod serves a farming diet for foragers | important | bc783a65 (S) |
| 186 | Missing islands and deep-past abandonments never reach the cards. Tahiti 1700 gets a 404; Britain 20,000 BCE says "foraging, 0 people" | important | c4513543 (M) |
| 187 | 🙏 shows on cards whose record is "high god absent or not reported" (134 of 425 analogs) | important (open PR) | ff0e7ce9 (S) |
| 187 | Ring search is square in cells, so it is too narrow east-west at high latitude | important (open PR) | ff0e7ce9 |
| 184 | A crash exits 1, which the workflow reads as "behind", so it opens a blank issue | important | 81e43958 (S) |
| 184 | Evidence dataset left out on a false premise. Several generators' imports are unlisted | minor | 81e43958 |
| 188 | Duplicate ice layer ids while an epoch loads; per-frame re-render with no morph scene; ice docs say "after" and "faintly" | minor (open PR) | 853d0310 (S) |
| 186 | Domesticates gate lacks herding in the Sahara, Horn, Russia, Scandinavia and colonial Oceania. #186 now puts this on the cards | data (predates #186) | 3c5debba (M) |
| 185 | Samoa note shows from 1000 BCE while the map is empty until ~500 BCE; the wording overclaims | nit | 0285ef3d (XS) |

Prod served main (`a53dd67`) during the review. Everything below was read-only: GETs against prod (`fill=0`, so no model calls),
the PR previews, and local runs on scratch copies of the PR trees. Nothing was posted to GitHub.

## How it was done

Each PR got one reviewer (a subagent) with a brief to test every claim, followed by my own re-check of each headline finding:
- **Data and API claims** were checked by queries to prod, reading the committed atlas, and running the TS and Python code side by side.
- **UI claims** were checked with Playwright (headless Chromium) on prod and on `pr-187` / `pr-188.footsteps.pages.dev`.
- **Tests** ran on `git archive` copies of the PR heads.

Raw evidence (captured output, ~80 screenshots) is in the job's workspace `evidence/pr18N/`. The key images are copied here.

One reviewer claim was dropped. "The #188 ice preview link lacks `?ice=1`" is wrong: `ice` is on by default (`lib/flagRegistry.js:20`).

## #184: daily data-drift issue (merged)

**Holds:**
- The script reads all 9 datasets as current against prod: exit 0, "0 behind, 0 unreadable, 9 checked".
- Its 3 tests pass.
- The `?drift-check=<ns>` query really misses Cloudflare (`cf-cache-status: MISS`). Without it, an old 28 Nov copy came back once with `age: 287976`.
- `deploy-budgie.sh` uses `rsync -az`, so file times are kept.
- `known_current` pins use `git log X..HEAD`, so a later change still flags.

**Partly holds:**
- The cron is 08:17 NZDT, but GitHub started all 4 runs 6–11 h late (14:14–19:27 NZDT).
- No issue has ever been created or closed: every run was current. The issue path is untested live.

**Defects:**
1. **A crash reads as "behind".** `main()` returns only 0/1/2. The workflow (`data-drift.yml:41-52`) fails only on 2, so any uncaught exception (exit 1) opens or overwrites the issue with an empty body. Reproduced with an unresolvable `known_current` sha: `CalledProcessError`, exit 1, 0-byte body.
2. **"Dated sites are left out since the app no longer reads them" is false.** `GroundingPanel` renders `EvidenceNearby`, which fetches `/evidence/p3k14c_sites.json.gz` (`lib/evidence.ts:39`). Prod's copy is from 13 Nov; its generator changed on 15 and 19 Nov.
3. **Inputs miss imports.** Spread uses `prehistory_population.py`, `arrivals.yaml`, `terrain_image.py`, `grid_image.py` and `climate_series.py`; 1950–2025 uses `grid_image`; food and fauna use `habitat_lookup`. None hides drift today (`git log` since prod's copies is empty), so this is latent.

**Limit worth knowing (not a defect):** "current" means budgie's file times. Cloudflare can still serve an older copy for up to ~8 days if a republish doesn't bump the grid version.

## #185: Samoa raised to the genomic floor (merged)

**Holds:**
- **The number.** Harris et al. 2020 (PNAS 117:9458, doi:10.1073/pnas.1913157117) say Ne was low "between 100 generations ago and ∼30 to 35 generations ago … the largest is only 3,300 to 3,440". With 30-year generations that is about 1000 BCE to 1100 CE, so 3,440 is quoted correctly.
- **The box.** `[-173,-15,-168,-13]` covers Savai'i, Upolu, Tutuila and Manu'a, and leaves out Wallis, Niuatoputapu and Swains.
- **The scaling.** It multiplies only HYDE's populated cells (39 cells holding 16.8 people at 0 CE, ×205 each). `total > 0` guards an empty box.
- **The `gridData.ts` change** is a comment.
- **Tests** pass (19).

**On prod at 500 CE**, forager marks are spread over Savai'i, Upolu and Tutuila, not piled into one cell. A cell on Upolu reads ≈ 69.

![Samoa 500 CE on prod](evidence/samoa-500ce-prod.webp)

**Caveats (inference):**
- Ne from modern Samoans' ancestors may not all have lived on Samoa. The paper's own section suggests a later founding event.
- About 30% of the people land on Tutuila because HYDE's own map puts them there.
- The floor is fine as a cautious lower bound.

**Nits (task 0285ef3d):**
- `correctionsAt` shows "Raised… at least ~3,440" from 999 BCE, but the map has only −1000 and 0 images. At −600 the cell reads ≈ 0 while the note claims thousands.
- The note says "before 1000 CE" though the correction runs to 1300.
- The note says "genomes put at least", which overclaims an Ne inference.

**Outside the PR:** Samoa shows as "Foragers" at every year, even 1400, because HYDE has no cropland there. Samoans were gardeners. Not filed: it is the general HYDE-cropland-on-islands question, not this change.

## #186: one corrected world (merged)

**Holds:**
- **The port is faithful.** I ran the app's real `gridDataFrom` and the Python `corrected_people` on prod images and summed both to 5° cells:
  - at 800 CE the totals are identical, with the largest per-cell difference 9e-6, including a cell only partly inside the Congo box;
  - at 1600 and 1700 the largest difference is 0.5% (Azores, from image-level rounding).
- **Tests.** pytest (47) and the jest export test pass. Samoa (#185) is in the JSON and the atlas: cell −15,−175 at 0 CE went 17 → 3,440.
- **Every example holds, in the atlas and on prod:**
  - Kinshasa 800: 218,904 → 21,036, village → hamlet.
  - Sydney 1700: 9,315 → 26,759.
  - Iceland 800, Madagascar 200 and New Zealand 1200 are uninhabited.
- **The count** is 1,229 changed cell-eras, not 1,228 (440 farming→foraging, not 439).

**Defects:**
1. **Stale cached gap-fills (task bc783a65).**
   - The cache key is `v{atlas_version}:{cell}:{era}` (`day_api.py:469`), and #186 kept `VERSION = 1` (`build.py:57`) on purpose.
   - On prod, cell `5,15` at 3000 BCE now says foraging but serves a cached diet of "cereal grains, meat from sheep and goats" with a hoe and a herding crook. Cell `50,55` at 2000 BCE does the same.
   - Only 2 of the 1,229 changed cell-eras have a fill today. But "Imagine their day" builds its prompt from the cached record, so the wrong diet feeds new days.
2. **Two corrections never reach the cards (task c4513543).**
   - **Missing islands.** The atlas picks its cells from the uncorrected land mask, so Tahiti, the Marquesas, Rapa Nui and the Azores return 404 "No land here" in 1700. The map draws ~35k people on Tahiti.
   - **Deep abandonments.** 366 deep cell-eras now have 0 people but still say foraging (`atlas.py` uses the arrival tables). Example: Britain at 20,000 BCE.
3. **The gate's herding gaps now reach the cards (task 3c5debba).** These predate #186:
   - Mauritania in 1500 reads foragers with 0 grazing.
   - Moscow and New Zealand in 1900 read farming with grazing 0 (the old atlas had 17% for New Zealand).
   - 27 of the 89 "mixed → farming" changes are in 1900.
   - Map and card now agree, but both are wrong.

**Nits:**
- The world-total renormalisation after continental shares is not ported, so deep cells are 4.2% low at 13,000 BCE.
- `built` is not updated by `refresh_people`.
- The atlas still picks a 5° cell's way of life with its own rule, not the map's per-5′ `classifyCell`. So "same way of life as the map" is close, not exact.
- **Risk:** `build.py people --base prod` builds from whatever prod serves, and the digest doesn't cover image versions.

## #187: who they knew, how they lived (open)

**Holds:**
- **Hamilton et al. 2007 Table 1:** level 5 "periodic aggregation", mean 165.32 (n=213); level 6 "population size", mean 839.19 (n=339).
- **Flags** are registered in all four places, and the contract test passes.
- **jest and tsc:** jest passes (4 suites, 637) and tsc is clean.
- **`groups.json`:** same 425 rows; the first 10 columns are identical; 5 columns appended.
- **Flags off:** nothing changes.
- **In the preview:**
  - selecting a Kalahari band member draws two thin, neutral rings and a "Who they knew" block;
  - a Maasai-analog herder card shows 🛡️ and 🔁 rows;
  - herders get no rings;
  - no console errors.

**Defects (task ff0e7ce9):**
1. **🙏 for "absent or not reported".** `HIGH_GOD_WORDS[1] = 'No high god'` still makes the 🙏 chip (`howTheyLived.ts:64`). The EA034 codebook says code 1 is "absent **or not reported**". That is 134 of 425 analogs, 43% of all 🙏 chips; the Copper Inuit card shows 🙏 "No high god". This breaks the PR's own "no record, no icon" rule.
2. **Rings at high latitude.** The search box is ±64 columns, about 296 km east-west at 60°N against about 590 km north-south. Neighbours east or west within `MAX_RING_KM` are missed, so rings come out too big. A synthetic band at 66°N got 468 km rings and missed a group about 376 km east. Arctic bands were not exercised in the browser (no featured person appeared there).
3. **Every way of life counts.** Rings count farmers and herders as well as foragers: a band of 20 next to a farming cell of 5,000 gets 13 km rings. Hamilton's levels are forager levels, so either count foragers only or say so in the card notes.

**Nits:**
- The card says ~170 (`toPrecision(2)`) where the docs say ~165.
- Hamilton's level 5 happens "usually greater than every year", not "some seasons".
- When both radii are equal, draw one ring.
- An isolated band gets no rings and no word why.

**Comments for the PR** (left here as text, per the task):
- `howTheyLived.ts:13`: EA034 code 1 is "absent or not reported". Treat it as no record, or show "No high god reported" without 🙏, and add a test.
- `whoTheyKnew.ts`: scale the column reach by 1/cos(lat), capped at width/2.
- `whoTheyKnew.ts`: count foragers only, or state the choice in `KNEW_NOTES`.
- What to judge #3 ("Recorded for the X" twice): confirmed (screenshot). Moving the row into the Their group block when both flags are on removes the repeat.

![Maasai-analog card with lived=1 and theirgroup=1: "Recorded for the Maasai" twice](evidence/pr187-card-recorded-twice.webp)

**Branch:** 6 commits behind main, merges cleanly.

## #188: smoother change between data years (open)

**Holds:**
- **The gamma premise.** deck.gl 9.1.14 sets `opacity: Math.pow(props.opacity, 1 / 2.2)` (`@deck.gl/core/dist/shaderlib/misc/layer-uniforms.js:17`). That one uniform feeds `BitmapLayer` (Earth images and ice) and `ScatterplotLayer` (`FireLayer`), so nothing is over-corrected.
- **The maths.** With src-alpha/one blending, the two years' fires now sum to a constant, and Earth images mix linearly.
- **The glide.** `useCatchUp` cancels the previous animation frame, so glides don't stack. `?still=1` turns it off.
- **The prefetch cache** is a 4-entry LRU, and failed builds are evicted.
- **The ice dissolve** is a cross-fade of two real epochs, with no in-between margin made up. It is visible on the preview and absent on prod.
- **Tests and types.** jest passes (19 tests in the 4 named suites; 75 on a trial merge with main) and tsc is clean.
- **No console errors.**

![Ice at 14,600 and 14,200 BCE: prod (left) steps, preview (right) shows both epochs' margins mid-dissolve](evidence/pr188-ice-dissolve-prod-vs-preview.webp)

**Partly holds:**
- **The window is ±500 years round each edge**, not "500 years after". Before the edge, the newer margin's outline shows through the older ice.
- **Groups sit on ice drawn at full opacity**, not "faintly". Right after the edge, groups follow the newer epoch while the old ice is still at opacity 1 and fades over 500 years (preview, −14,200).
- **The scrub feel** couldn't be confirmed in headless Chromium. Frame diffs showed no snaps in either build: the largest was 1.28 on the preview and 1.67 on prod, against a ~0.6 noise floor. So this neither confirms nor refutes the PR's real-GPU numbers.
  A rerun on 11 Dec used headed Chromium on the Apple M5 Pro GPU (ANGLE Metal), dragging the timeline handle over the Nile from 1000 to 1650 CE, two runs per build. Frame pacing was the same in both builds. Prod had 6 and 6 frames over 33 ms and the preview 5 and 6, with p99 14–21 ms and no frame over 50 ms in either (verified; `evidence/pr188/scrub-gpu-headed.json`, script `scrub-gpu.cjs`). So #188 does not make scrubbing slower, but pacing cannot show whether the change *looks* smoother. That depends on how the crossfade looks, and only Will's own drag can judge it ([HUMAN], What to judge #1).

**Defects (task 853d0310):**
1. **Duplicate ice layer ids** (read from code, not reproduced). While the nearest epoch loads, `iceShown` falls back to `lastIce`. If `otherIce` is the same epoch, its masks are pushed twice under the same `ice-${id}`. Skip `otherIce` when it equals `iceShown`.
2. **Per-frame re-render with no morph scene** (a jest probe; cost not measured in a browser). With no morph scene (zoomed out, or grid/dots), `useCatchUp(time, 1)` glides every step of more than 0.1 year. One 20-year step ran 64 animation frames (~1 s) of `setState` in `FootstepsViz`. Pass time straight through when there is no scene.
3. **Docs:** `ice-sheets.md` should say ±500 years and full-opacity old ice.

**To consider:**
- `prefetchUnitMorph` builds a whole year on the single grid worker, so a reversal or jump can wait behind it.
- `prefers-reduced-motion` is not honoured (`Avatar3D.tsx` sets the precedent).
- The people prints' time cross-fade (`useGridLayer.ts`) is still gamma-curved. That predates this PR but has the same pulse.

**Branch:** 6 commits behind; conflicts only in `docs/log.md`. `gridData.ts` from #185 doesn't clash.

## #189: human-constants "Shown today" (open)

**Holds.** Each of the 7 updated rows matches the app:
- **Routine:** on by default, and `routine.md` says "modelled and imagined".
- **Ice and past water:** on.
- **Food hover row:** crops, animals and forager staples, on.
- **Fauna:** used in the atlas before 10,000 BCE.
- **Shelters:** "typed from the analog society's house codes", on.
- **Their group:** opt-in.
- **3D person:** "a tool and work loop by role".

All four linked docs exist. One suggestion: if #187 merges, the Religion, War and Markets rows' "No" could become "Opt-in trial: `?lived=1`". No task filed; it depends on #187.

## Verdicts

| PR | Claim | Verdict | Notes |
|---|---|---|---|
| 184 | Prod data older than main gets a daily issue | Holds, one bug | A crash reads as behind; evidence left out wrongly |
| 185 | Samoa raised to 3,440 from 0-1200 CE | Holds | Note timing and wording nits |
| 186 | Person cards read the map's corrected world | Partly | Port exact; stale gap-fills, islands and deep zeros don't reach cards |
| 187 | Rings on click; icon row, no record no icon | Partly | 🙏 for "absent or not reported"; rings too narrow east-west at high latitude |
| 188 | Glide, build-ahead, no gamma pulse, ice dissolve | Holds, small bugs | Duplicate ice ids; re-render with no scene; ±500 not "after" |
| 189 | "Shown today" brought up to date | Holds | Docs only |
