---
id: research-0020-close-up-wave-sceptical-review
type: research
purpose: "Sceptical review of the 20-24 Nov close-up features (trees, sky, ground, weather, shelters, fields, smoke, 3D person, ice, past water, terrain tiles, tour, first load): each driven on prod, on vs off, scored against its job's claim"
date: 2026-11-29
tags: [research, review, close-up, flags, verification]
related: ["ops/flags.md", "ops/close-up-scene.md", "ops/visual-regression.md", "ops/first-load.md", "research/0018-strategic-overview-2026-11/research.md"]
---

# Close-up wave: what works, what is broken, what was never seen

Vision alignment: Footsteps, the close-up scene (goal f0043c47).

**Verdict:** nothing in the wave crashes or fails to compile any more (52 loads on prod, no shader or page error), and most features do
what their job said. One real bug (fields disappear at the Nile when trees are on), one broken off-switch fallback (`sky=0` at Naples),
one feature that draws but cannot be seen at the zoom it is meant for (dwellings), one feature half unreachable (the sky's horizon and haze), and two operational faults (edge-cached 404s for
published data, every proof-shot script comparing "on" with "on") were found. The tour is gone. First-load and close-up speed claims
are unproven on this machine (heavily loaded). Nine follow-ups are filed in Steady; the shot scripts are fixed here.

## Premise check

The task was written as "features behind URL flags". On 2026-11-28 (72546d4) Will kept 15 of them **on by default** and removed seven,
including `tour`. So "off" now means `?name=0`, and the review compares the default with `=0`. The `ice` registry row the notes
mention was fixed on 24 Nov (751de0b). The flags-module refactor (9bd8879) has landed; flag parsing was not touched.

## Method

- Prod (`footsteps.willhs.me`) runs exactly this branch's base, 256f3bc (`/version.txt`), with all the published data, so features were
  driven there. Local fixes were checked on a local build.
- `footsteps-web/scripts/closeup-review.mjs` (committed): 26 feature x scene pairs at the scenes each job used, default vs `?x=0`,
  `still=1`, a fixed sun hour; per load console errors, page errors, failed requests, the status note, a screenshot; per pair the share of
  pixels that differ. It waits for the stats panel's group count, not network quiet: the first pass settled on network quiet and shot 27
  scenes with **no groups drawn** (the grid worker was still building units), which would have scored everything "unproven".
- Throwaway probes reached the deck.gl instance on prod to count each feature's layers and data (dwellings in view, land patches in frame).
- Frame rate headed (`--fps --headed`; headless is throttled), all close-up looks on vs all `=0`.
- Evidence (screenshots, sheets, results.json) is in the job workspace's `evidence/` (job 39841913), not in git.

## Findings

Confidence: **seen** = observed on prod in screenshots or layer counts; **measured** = a number from a script; **inferred** = read from code.

| Feature (job) | Job's claim | What prod shows | Score |
|---|---|---|---|
| trees (75b2602e) | shaded impostors by biome, clearings, LOD, ≤5 fps cost | Rome z14: crowns darken the woodland, gone with `trees=0` (seen). Amazon, Germany z14: crowns read as fine green speckle, hard to tell from off (seen; diff 5-6%). **Hides the fields at Memphis** (below). | works with caveats |
| sky (718b4a74) | sun-clock light, haze into a sky at 74° tilt, water glint and foam | Light changes the whole frame (21-65% of pixels). Naples bay is sea with sky on (seen). **The horizon, sky backdrop and haze into it never show**: auto-tilt is off since 28 Nov, a right-drag stops at deck.gl's 60° cap (57.4° measured, Naples and Alps), and the horizon needs ~72° or more (`SKY_PITCH` 74) (seen + inferred). With `sky=0` the open Bay of Naples draws as mottled green land (seen). | lighting and water work; horizon and haze **unreachable**; `sky=0` broken |
| ground | biome surface detail | 2-4.5% of pixels change at Nile and Britain z14; subtle; no errors (seen). | works with caveats (subtle) |
| weather (559f608e) | cloud shadows by rainfall, gusts | 3-7% of pixels change; cloud shadows are not obvious in a still frame (seen). Motion not checked. | works with caveats |
| shelters | one dwelling per household, typed from analogs | At a village of ~700 (Rome 1000 BCE, z16) on vs off differ in 0.04% of pixels. The 34 wood gable houses in view are drawn (layer present, opacity 1; probe) but are ~5 dark px on dark ground. They read at z18 (seen). | works with caveats: unreadable at village zoom |
| fields (4bd076c7) | farm strips, gardens, terraces, corrals, paths | Rome, Britain: clear (seen). Meseta z13: fields round 1 of 3 villages. **Memphis 3000 BCE z13: none visible** although 534 fields are built in frame; bisect: trees on → gone, ground or weather on → shown (seen). Mongolia z13: no corral or grazed grass visible. | **broken** at the Nile in the default look |
| smoke (21d7ac10) | plume per hearth, warm light pools at night | Rome 100 CE night z14: warm pools with smoke on, none with `smoke=0` (seen). Faint grey puffs in the Rome village. The Meseta night scene had no group in frame (nothing proved there). | works as claimed |
| avatar (c06d78c9, a5f3291c) | rigged 3D figure in the person card | The featured card shows the 3D figure; `avatar=0` shows the drawing (seen). First-frame time and its fps not re-measured. | works as claimed |
| ice (980ccec1) | dated margins, overlay with edge, groups kept off | Europe 20,000 BCE z4: white overlay with a blue-grey edge (seen). `ice=0` still shows white because the Earth image paints glacial ice itself. The note "Ice sheets ... 415 groups unplaced" shows at every year to 1900 and in every view. | works with caveats (global note) |
| past water (8fba4b00) | Mega-Chad, LGM lakes, Mesopotamian coast | Chad 6000 BCE: groups kept off the lake with it on, scattered over it with `pastwater=0` (seen). 13 of 16 repainted Earth frames are **cached 404s at the edge** (origin has them; measured with curl); if the first one a session asks for is a 404, the app uses the plain image for every year after; a later 404 falls back for that year only (inferred, `useTerrainLayers.ts`). The note names Mexico's lakes in every view of 4000 BCE-1900. | works with caveats |
| terrain tiles | sharper photo z3-8 | Nile z6: sharp photo on, blurred era image off (seen). | works as claimed |
| routine | people follow a daily routine | people stand in different places on vs off (seen); not followed through a day. | works (shallow check) |
| tour (3ec5bbd3) | nine-stop guided tour | Removed 28 Nov (72546d4); `?tour=1` changes nothing (0 px). | moot |
| first load (efa84100) | first people 0.74 s (local) | First people 5.08 s median on prod and 5.09 s on the local build (measured, 3 runs); images in at 0.03-0.27 s. `spread`, `ice`, `pastwater` off do not explain it. Machine at load average 35 on 18 cores. | unproven: re-measure |
| close-up speed (c054aabf) | tilted z10 to detail in ~2.4 s cold | `terrain-bench.mjs` on prod (`terrain_tiles=0`, headless, load 12-14): zoom 10 cold 2.25-3.35 s (claim: 2.43 median, 3.02 worst), warm 1.06-1.63 s (claim 0.71) (measured). The bench's `3d` view no longer tilts, so it is not the same view. Groups drawn 4-97 s after load in the close-up scenes on prod (headless, loaded machine). | cold close to claim, warm slower; unproven on a quiet machine |

Frame rate, headed, all close-up looks on / all `=0`, still and dragging (measured):

| Scene | on | off |
|---|---|---|
| Rome 1000 BCE z14 | 92.5 / 90.4 | 106.6 / 99.8 |
| Meseta 1000 CE z13 | 58.3 / 56.7 | 98.1 / 60.6 |
| Memphis 3000 BCE z13 (15 s after load) | 18.5 / 28.1 | 119 / 126.7 |
| Memphis, 25 s after load, 3 runs | 67-101 | 116-140 |

So the looks cost 15-40% once settled; the first half-minute at Memphis is slow while tiles build. No single look explained the dip
(per-flag runs 31-68 fps, too noisy to bisect).

## Also found

- **Every proof-shot script compared "on" with "on".** `sky-`, `fields-`, `smoke-`, `ice-`, `pastwater-`, `weather-shots.mjs`, `measure-ground`,
  `measure-trees` and `avatar-shots` shot "off" by leaving the flag out (or "on" with `=1`); since 28 Nov both mean on. Fixed here: `scripts/flag-query.mjs`
  asks the registry how to turn a flag on or off, and `lib/flagQuery.test.ts` runs every boolean flag through the real `parseFlags` both ways.
  `verify-shelters`, `verify-food`, `verify-households` and `verify-language-expansions` had the same fault and use the helper too.
  `verify-food` and `verify-language-expansions` still fail on stale card wording (filed; their off paths were checked on prod).
  `verify-flags.mjs` was already registry-driven and right. `verify-sun-seasons.mjs` still passes the removed `seasons` flag (not changed).
- **`pnpm visual` fails all 10 scenes** (baselines from 24 Nov, before the flip). Not re-baselined: the hover scene shoots before any group is
  drawn, the person scene cannot select a person, the local data lacks the terrain pyramid that is now on by default, and globe-1900 also moved
  with the Australia and modern-years data. Filed.
- **Cached 404s**: `/grid/humans_1950.webp` and `landuse_1950.png` too. They carry the old 24 h max-age from before the Caddy fix (3f8d757), so
  they should clear by 2026-11-29 ~09:00 UTC. `scripts/smoke.sh` now checks every past-water frame at the app's `?v=` (WARN, not FAIL:
  the full smoke gates CI on main, and a stale edge entry would otherwise block every deploy).

## Follow-ups (Steady, idea lane, headless)

- d303a6d0 Fields vanish at the Nile whenever trees are on (M)
- c5a0233e `sky=0` draws the Bay of Naples as land (S)
- 560ea650 Dwellings unreadable at village zoom (S; options for Will)
- 99bb9c38 Repair `pnpm visual` after the flip, then re-baseline (S)
- 941a379d Re-measure first load on a quiet machine (M)
- 314d3f97 Status notes name past water and ice from the other side of the world (S)
- 443888c1 Confirm the cached 404s cleared (XS)
- b1274c9d Sky horizon and haze unreachable: restore a tilt or remove the code (S, Will's call)
- b992cced verify-food and verify-language-expansions expect old card wording (XS)

## Not checked

Weather and water in motion; avatar first-frame time; close-up time to detail on a quiet machine;
fast-4G first load; the Meseta night smoke scene (no group in frame).
