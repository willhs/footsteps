---
id: research-0030-sceptical-review-11-12-dec
type: research
purpose: "Sceptical review of what landed on deep-footsteps main 11-12 Dec 2026 (atlas ways of life, gap-fill cache key, How they lived, Dots retired, close-up fires and drags, docs): one verdict per commit, each tested with a probe on real data"
date: 2026-12-12
tags: [research, review, atlas, day-api, close-up, ethnography]
related: ["research/0029-sceptical-review-10-dec/research.md", "research/0027-prs-184-189-sceptical-review/research.md", "ops/food.md", "ops/ethnography.md"]
---

# Sceptical review of 11-12 Dec 2026

Scope: `git log origin/main --since="2026-12-11 00:00 +1300"`, including five commits that landed during the review (#198, 8112268,
ab34830, 5b89f41 and #188; the window closes at e937e1b), and the two close-up PRs merged late on 10 Dec (#191, #196), which neither 0027 nor 0029 covered. #192 (second grid worker) was merged at 23:52 on 10 Dec
and is not covered here either.
For each commit the review states its claim, then tries to break it with a probe on real data: the committed atlas against the one
before it, the prod API, the committed tables, or the shipped code with real inputs. The probe scripts are in `/tmp/rv6452/` on the
review machine. The ones that matter are described inline, so each can be rerun from the repo.

Kinds: **real bug** means proven wrong by a failing test or probe. **Gap** means the claim holds narrowly but something next to it is missing.
**Nit** means small. **False alarm** means a suspicion the probe cleared.

## Verdicts

| Commit | Claim | Probe | Verdict | Action |
|---|---|---|---|---|
| e5ef28e atlas ways of life | The atlas reads crowded cells as farming, as the map's `classifyCell` does. Tahiti, the Marquesas, Rapa Nui and the Azores stop reading as foragers. Crops and herds reach the Azores. | I replayed every HYDE cell-era (27,300) in the atlas before and after, each with its own `atlas.py`. **295 changed way of life, all of them to farming**: 292 from foraging and 3 from fishing. Among them are the claimed islands, the Nile valley (25,30, from -3000; it read *foraging* before), Japan from 500 CE, Kerala, and Madeira and the Azores from 1500. Prod serves the new atlas: `/api/anthropology?lat=-17.5&lon=-149.5&year=1700&fill=0` gives farming, and so do the Azores and Marquesas URLs. The port matches `gridData.ts:352-359` (crop gate, `SETTLED_MIN_CELL`=600; `PASTORAL_MAX_CELL`=150 < 600, so a crowded cell with crops is always farmers). | **Holds.** **Gap (shared with the map):** islands whose people are spread below 600 a cell still read foraging on both map and card, e.g. Samoa 0-1200 CE (3,440 people), Rapa Nui 1200-1400, the Marquesas and Tahiti at 1200, and the Marquesas and Rapa Nui in 1900 after their collapse. Polynesian settlers carried crops. **Nit:** Python thresholds people *after* the continental-share renormalisation (`world_corrections.py:245-252`); the map classifies before it (`gridData.ts:366-370`). This can only matter 10,000-4,000 BCE, near the 600 line. | Task 3aab0082 (M, headless; decision: a farming-from-settlement rule for farmer-settled islands) |
| 82f5590 gap-fill cache key | The key hashes what the model is asked (system prompt, schema, user prompt), without head counts or land shares, so a corrected fact retires old gap-fills with no version bump, and a people refresh does not. | Same replay through `gapfill_key`'s logic: **295 keys changed, exactly the cell-eras whose way of life changed**. The fields that differ are subsistence, settlement, and diet and dwelling, which follow from the way. No key changed from counts alone. My first suspicion was that the settlement *note* carries density ("185.23 people per km2"). The note is not in the prompt (`known_facts` keeps only `value` and `source`), so that is a **false alarm**. The deep-era key lost its `.d{version}` part, but deep facts reach the hash through the prompt. | **Holds.** | None |
| 013145b How they lived (#194) | Belief, conflict and trade rows under Their group, only what was recorded, "no record, no row". It also carried PR #187's who-they-knew rings onto main (#187 is now *closed*). | `public/groups.json`: **134 of 425** drawn societies have EA034 = 1, which the codebook defines as "absent or not reported". The card said **"No high god"** (Copper Inuit). The rings searched ±64 columns, about 240 km east-west at 66°N against 590 km north-south: with 700 people 400 km east and 700 people 550 km north the ring came out at 551 km. | **Real bug ×2** (both found in 0027 against the open PR; they landed through #194) | Fixed on main by ab34830 while this review was running (below). This job's own fix was dropped as a duplicate. |
| e6475ee retire Dots (#197) | Dots, PMTiles, the tile pipeline and iac are gone; Units and Grid are unchanged. | `git grep` finds no code reference. An old `?mode=dots` link falls back to the zoom-chosen view (`FootstepsViz.tsx:87`). `scripts/smoke.sh --quick https://footsteps.willhs.me` passes every dataset. **But** the agent rules (`AGENTS.md` → `.gent/rules.md`) still described Dots in 9 lines: `?mode=units\|grid\|dots`, "Dots uses static PMTiles", `DOT_TILE_YEARS`, "range-served PMTiles", "For local Dots mode, provide ...pmtiles", "browser checks across Units, Grid, and Dots". `docs/ops/routine.md` also still passed `--looks ...,dots`. | **Gap** (stale instructions agents read first) | **Fixed here** |
| 019f03b fires to coals (#191) | Family fires follow the local sun hour: full in the evening, coals from about bedtime, flames "when people wake (about half an hour before sunrise, lib/routine.ts)". | The shader's hour (`12 + (lon − sun lon)/15`) matches `emberShareAt`. But `routine.ts` wakes people at sunrise − 0.5 h with day length clamped to 8-16 h, so wake time moves from 3.5 h to 7.5 h, while rekindling is fixed at 5.5-6.5 h. At 52°N in June people are up at ~3.5 h with coals until ~5.5 h. In December the fire is full from 6.5 h, an hour before anyone wakes at ~7.5 h. | **Gap** (holds only near the equator or the equinox) | Task 4713d2d3 (S, headless) |
| bb4c4f4 drags under the cursor (#196) | On the lifted close-up, grab, drag and zoom-at-cursor use the plane the camera looks at, so the ground stays under the cursor. | The commit's tests use pitch 0 only, but the sky close-up tilts to 74°. Probe: `GroundMapController` state at pitch 0/45/60/74 × zoom 11/16/20, 800 m lift, bearing 20. Worst error is 0.032 px for pan and 0.019 px for zoom-at-cursor. | **Holds.** | None |
| 1d71de8 human-constants "Shown today" (#189) | The column matches the app (Dec 2026). | It merged on 12 Dec, a day after #194, yet it said "No" for Religion and for War and gave trade only the atlas markets flag. It did list the equally opt-in `?theirgroup=1`. | **Nit** | **Fixed here**: the three rows name the `?lived=1` rows |
| 68b5aa0, 89d8f63, 92f09ab research 0027 | Review of #184-189 and the real-GPU scrub rerun. | All seven tasks it filed are in Steady. 853d0310 (#188 still open) is open, as it should be. **ff0e7ce9's premise was stale** when checked: it waited for #187 to merge, but #187 was closed and its code had reached main through #194. | **Gap** (task tracking), closed by ab34830 landing from that task | Note added to ff0e7ce9 |
| 8112268 herd gate (landed during this review) | North-Caucasus herding starts 4000 BCE, not 6000; the Russia herd boxes are tighter; gate and atlas regenerated. | `food/gate.py` rebuilds `domesticatesGate.json` byte-identical. Replaying every HYDE cell-era through the atlas before and after: only **2** change, cells 65,35 and 65,40 from herding to foraging in 1900. `gate_masks(1900)` has **no herd animal** at Lovozero (68.0N 35.0E) or on the Tersky coast (66.4N 36.6E): reindeer claims stop at 35°E and the Nenets claim starts at 43°E. Sami herded reindeer there. | **Holds**, with a **gap**: the eastern Kola Peninsula has no herd animals. Part predates the commit (68°N and up); moving the Russia box from 68°N to 66°N widened it. | Task 97da9acb (S, headless) |
| ab34830 who they knew / how they lived fixes (landed during this review) | EA034 code 1 is no record; rings count foragers only and reach as far east-west as north-south; wording nits. | This review's own probe (400 km east against 550 km north at 66°N) passes against its code. Its tests pass, including the pole case (each cell counted once). 305 of 425 societies keep a belief row, matching a count from `groups.json`. A local build with production data shows the new ring wording on the person card, no page errors. | **Holds.** | None |
| 5b89f41 flag description (landed during this review) | The `?knew=1` description matches the card. | `flags.md` and `flagRegistry.js` say foragers, a year or more apart, as the card does; the flag contract tests pass. | **Holds.** | None |
| e937e1b smoother year change (#188, landed during this review) | Scrubbing between data years glides, builds ahead and dissolves the ice. | 0027 reviewed it as an open PR; this checks its defects on the merged code with a throwaway jest test. Scrubbing from -29150 to -29750 with the new epoch unloaded draws the last epoch and the other epoch, which are the same one (duplicate `ice-<id>` layer ids). One 20-year step with no morph scene (`useCatchUp(t, 1)`) gives 39 re-renders. `ice-sheets.md` still says older ice is "faintly" drawn past an edge. | **Real bug ×2 (small), 1 nit**, all already in task 853d0310 | Not fixed here: job c21104ad holds that task. Evidence added to it. |
| 63ae46e sourcing debt (#198, landed during this review) | The last language rows are checked (Uralic 4,000-4,200 BP with a SW Siberia box), Kraft 2021 was read for time use, wardrobe sources were read. | Regenerating `expansions.json` (`languages_expansions.py`) and `time_use.json` (`time_use.py`) from the committed YAML gives **byte-identical** files. My suspicion was that the edited YAML had not been re-exported, and that is a **false alarm**. The Uralic boxes are `[south, west, north, east]` (`languages_expansions.py:42`): Volga-Urals 50-65N 45-65E, SW Siberia 50-60N 65-85E. They agree with the cited abstracts. | **Holds.** | None |

## Counts

- Commits reviewed: 15. They are e5ef28e, 82f5590, 1d71de8, 92f09ab, 89d8f63, 68b5aa0, e6475ee, 013145b, 63ae46e, 8112268, ab34830 and 5b89f41 and e937e1b, plus #191 019f03b and #196 bb4c4f4.
- **Real bugs: 4.** EA034 wording and ring reach, both fixed on main by ab34830. Duplicate ice ids and the glide with no morph scene (#188), open in 853d0310.
- **Gaps: 5.** Agent rules after Dots (fixed here), the stale ff0e7ce9 (closed), fire hours (4713d2d3), farmer-settled islands (3aab0082), Kola herding (97da9acb).
- **Nits: 3.** human-constants rows (fixed here), the renormalisation order (noted only), "faintly" in ice-sheets.md (in 853d0310).
- **False alarms: 2.** The settlement note in the gap-fill key, and #198's exports.

## Fixes made in this job

- `.gent/rules.md` (AGENTS.md), `docs/ops/routine.md`: Dots removed.
- `docs/philosophy/human-constants.md`: the `?lived=1` rows are listed.
- No code. This job fixed both real bugs with tests, then found that job 0f78a17c (ab34830) had landed a fuller fix for the same
  two while it was working, and dropped its own.

## Not checked

- A browser pass for the fires and drags. The shader and controller maths was checked with the shipped code; nothing was rendered.
  The person card was rendered from a local build with production data (`?lived=1&knew=1`, Kalahari 1000 CE and Yellow River 3000 BCE):
  new rows and ring lines, no page errors. Neither society has EA034 code 1, so the dropped row rests on ab34830's test.
- Whether Hoggar (20,5) farming in 1900 and Bismarck (-5,150) farming from 5000 BCE are right. Both follow the existing crop gate, on the map and in the atlas alike. They predate these commits.
- #192 (second grid worker, 10 Dec 23:52), which is outside the window.
