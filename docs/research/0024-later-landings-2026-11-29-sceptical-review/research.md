---
id: research-0024-later-landings-2026-11-29-sceptical-review
type: research
purpose: "Sceptical review of the later 29 Nov Footsteps landings (first load, Nile fields, globe, phone, Bay of Naples, dwellings, verify scripts, adjusted spread, status notes): claims checked in the real app with figures"
date: 2026-11-29
status: done
tags: [review, first-load, close-up, globe, phone, dwellings, spread, visual]
related: ["research/0022-landings-2026-11-29-sceptical-review/research.md", "research/0023-dwellings-village-zoom/research.md", "ops/first-load.md", "ops/mobile.md"]
---

# Sceptical review of the later 29 Nov landings

**Question.** About ten Footsteps fixes landed on the afternoon of 29 Nov. Do they do what they claim, and did the ones that touched
the close-up layer in parallel break each other? Commits: first load (a2ac504, e3c9d7d, e4a3762), Nile fields (d5a34ef), 3D globe
(2646a92), phone frame rate (333c1fd), Bay of Naples with `?sky=0` (9a7352e), dwellings (92b7f9e), hover-card verify scripts
(3eb7859, bcb31a2), adjusted spread publish (7e2116e), and the past-water and ice notes (fd11f8c, 9428799). Reviewed tree: `92b7f9e`.

**Answer.** The fixes hold up, and none breaks another. Two things in the task's notes are wrong:

- **No lighter default view was built for phones.** 333c1fd found that the "12 fps" was Playwright's headless shell, not the app,
  and chose not to build one (`docs/ops/mobile.md`).
- **Dwellings are not readable by default.** 92b7f9e only adds preview options behind `?dwellings=` for Will to pick from
  (research 0023).

Three real problems were found. Each has a Steady task. Two tiny fixes are in this commit:

| # | Finding | Severity | Confidence | Action |
|---|---|---|---|---|
| 1 | `pnpm visual` fails 10 of 11 scenes on main: the baselines predate the notes fix and still show its wrong lines | Medium (the regression check is red for everyone) | confirmed | task 7a356056 |
| 2 | "Adjusted spread: loading" waits for the whole map's groups. At 4000 BCE it read "loading" for over 3 minutes with the people already drawn | Low-medium | confirmed in code; reproduced once at load ~40 | task ef9d6dd9 |
| 3 | Deleting `verify-sun-seasons.mjs` dropped the only check that night darkens the map in Grid, Dots and flat Units | Low | confirmed | task d74b3712 |
| 4 | `scripts/smoke-shots.mjs` still clicked the removed Day/night button, so every night scene threw | Low | confirmed, reproduced | **fixed here** |
| 5 | 9a7352e dropped the assertion that a lit mesh marks its sea vertices as water | Low (test gap) | confirmed | **restored here** |

Also fixed here: `docs/ops/mobile.md` still listed "the 3D globe draws no Earth" as open, though 2646a92 fixed it.

How it was checked:

- **Builds.** A fresh static export of `92b7f9e` was built, with a plain `git archive` export of `e4a3762` beside it for the
  first-load comparison.
- **Data.** Real data came from the primary checkout (read-only, through a scratch data root). Prod's newer files were fetched
  into it with a cache-buster: the seven adjusted-spread images (`?v=2`), the 1950-2025 people images, the 1960-2020 land-use
  images and `food.json`.
- **Code reading.** Two reviewer agents read the close-up diffs and the first-load and notes diffs. Every finding above was
  re-traced, and the table says what rests on reading alone.
- **Load.** The machine was shared and busy all session, with load averages of 10-57 on 18 cores. Timings below say which
  load they ran at. Evidence is in the job workspace's `evidence/` folder; paths below are relative to it.

## Figures

### First load (time to first people)

`node scripts/first-load.mjs`: 3 cold runs per profile, medians. The two builds were run alternately on the same machine, as
`first-load.md` asks (`first-load/alternate.log`).

| Round (load) | Build | Desktop first people | Fast 4G first people | Desktop first globe |
|---|---|---|---|---|
| 1 (10.4) | e4a3762 | 4.26 s | 8.59 s | 2.75 s |
| 1 (10.2) | main 92b7f9e | 1.95 s | 6.36 s | 1.11 s |
| 2 (10.7) | e4a3762 | **1.21 s** | **5.92 s** | 0.64 s |
| 2 (11.3) | main 92b7f9e | **1.31 s** | **6.22 s** | 0.60 s |

- Round 1 for e4a3762 was the first page on a cold server, so read round 2.
- Main is within noise of e4a3762, so the four commits after it did not slow first load.
- The claimed 1.76 s desktop and 6.18 s fast 4G (`first-load.md`) hold up. Here it came in under that.
- An earlier lone run at load 23 gave 3.10 s desktop and 6.96 s fast 4G (`first-load/main.log`). Load moves these numbers a lot.
- JS before first people: 494 KiB wire, 1,620 KiB parsed (e4a3762: 492 / 1,618). (confirmed)

### Frame rate

**No usable figure from this session.** Headless Chromium (`channel: 'chromium'`, as `mobile.md` prescribes) gave a blank page
anywhere from 9.7 fps (load 46-57) to 91.6 fps (load 35). The app's readings followed the machine's load, not the app:

| Run | Load | Blank page | Readings |
|---|---|---|---|
| First scene run | 21-57 | 9.7 fps | 0.1-9.7 fps |
| Phone check (`phone.log`) | 35-45 | 91.6 fps | globe 43 fps, Rome zoom 9 at 17 fps, Nile close-up 1.3 fps (761 ms of main thread a frame) |

The phone check timed out connecting to deck.gl on its fourth scene (the person card).

These do not test the "real frames" claim, nor refute it. The ask in `mobile.md`, a reading on a real phone with `?fps=1`, is
still the only measurement that decides anything. (not verified)

### Phone time to first people

The phone check gave 24.8 s (globe), 27.5 s (Rome) and 36.5 s (Nile) at load 35-45, against 4.6-12.6 s in `mobile.md` at load 21.
This is load, not a regression: desktop first people on the same build was 1.3 s at load 11.

## What each claim looks like in the app

All shots are on the local build with real data, `hover=0`. Pixel shares come from `review-scripts/scenes.mjs`.

- **Nile fields with trees on (d5a34ef): holds.** Near Memphis (3000 BCE, 29.85 N 31.25 E, zoom 13, `still=1`):
  - With fields and trees both on (the default), the green field patches show along the river.
  - With `fields=0` they are gone (6.1% of pixels differ).
  - `scenes-still/sheet-nile-z13.png`. (confirmed)
  - The first, non-still run's default shot was a flat tan with no river. That was the ground still streaming in on a cold
    first scene. With `still=1` and a 15 s wait it drew normally. The trees-off shot in the still run still shows a few
    unstreamed flat tiles at load 50.
  - The reviewer traced the cause: deck.gl's per-layer polygon offset, which the fields' own `depthBias` replaced. That
    matches luma.gl, and `closeUpDepth.test.ts` would fail without the fix. (confirmed by reading)
- **3D globe shows Earth (2646a92): holds.** Through the Globe view button at 1900 and at 1000 BCE, the globe has relief and
  colour, with the people as lights. Near-black covers 79-80% of the middle of the frame: that is space around the sphere, not
  an empty globe (`scenes/globe-1900.png`). Before the fix, a world image drawn first on the flat map kept a zero-area mesh on
  the globe; `ViewBitmapLayer` now rebuilds it when the view changes. (confirmed)
- **Bay of Naples with `?sky=0` (9a7352e): holds.** At 100 CE, 40.72 N 14.22 E, the bay draws as open water at zoom 12 and 13
  with sky off, as it does with sky on (`scenes/sheet-naples-sky0.png`). The change only moves `?sky=0`: sky is on by default,
  and lit meshes already had the rule. (confirmed)
- **Dwellings at village zoom (92b7f9e): as described in research 0023, and the default is unchanged.**
  - Rome village (1000 BCE, zoom 16), first run: the default shot shows the village with the people marks over the houses, as
    0023 says. In the still run the village's groups were not built in time at load 50, so no pixel figure from there is used.
  - `?dwellings=yard` draws a pale ring under each household (`scenes/crop-yard-vs-default.png`).
  - Not reproduced: the reviewer's concern that a yard is one flat disc at the centre's height. On a slope, or under a field
    patch (which is lifted higher), it would be cut or hidden. This Rome scene is flat. It only matters while Will judges the
    preview. (plausible)
  - Default path: `parseDwellingLook(null)` returns a new object equal to `PLAIN_LOOK`, so the sublayers rebuild once after
    mount. Same pixels. (confirmed by reading)
- **The close-up fixes together.** Rome at zoom 14 with `sky=0` and all three dwelling options, once the groups are built,
  draws the same fields as the default view, with the village's houses (rechecked 1 Dec on main:
  `rome-redrive/sheet-variants.png`; only `fields=0` removes the fields). The only errors are 404s for data the local server did
  not have (`rome-redrive/report.json`). The 29 Nov still-run sheet (`scenes-still/sheet-rome-z14.png`) was shot before the
  groups arrived and shows no fields in the all-options panel, so it does not support this on its own.
- **New, unexplained: early fields differ from settled ones.** About 10 s into a load with the dwelling options on, fields cover
  almost the whole view; at 60 s on the same page they cover only part of it. Task 48627d89. (observed; cause not looked into)
- The reviewer found no ordering or depth conflict between
  d5a34ef, 9a7352e and 92b7f9e. Yards use `SHADOW_DEPTH`, so they draw in front of the ground. (confirmed by reading)
- **Past-water and ice notes only where on screen (fd11f8c, 9428799): holds, and is what turns `pnpm visual` red.** The old
  baselines show "Past water: Basin of Mexico lakes … 26 groups unplaced" and "Ice sheets … 415 groups unplaced" over Rome, and
  "384 groups unplaced" at the Nile. Main drops those lines. At 1900 the note reads "Ice sheets: PaleoMIST 1.0, 0 ka" with
  Greenland in view, and no longer counts 1,221 groups. (confirmed)
- **Adjusted spread publish (7e2116e): holds, with the gap in finding 2.**
  - Prod serves the `?v=2` images: `humans_-6000.webp?v=2` is 200, 1,052,130 B, and a Cloudflare HIT. The bare URL still gets
    the old 927,672 B copy from the edge, but the app only fetches `?v=2`. The worker, the head preload and the service worker
    were all checked.
  - In the app, 10,000-5,000 BCE all read "Adjusted spread (modelled on HYDE)" (`spread/spread-labels.json`).
  - At 4000 BCE the note was still "loading" after 180 s (`spread/spread_-4000.png`). `spreadNote` gets `grid.adjusted` from the
    `YearGrid` that `loadGrid` resolves only after the whole map's groups are built. Since e3c9d7d those builds wait behind every
    view request.
  - The known decoder total gap (0.8% at -10000, task eda07420) is inside `SPREAD_TOTAL_RTOL` (1%), so the image is accepted.
    (confirmed)
- **View-first groups (e3c9d7d): the "same groups either way" claim holds** (reviewer, re-checked):
  - Cities are allocated from the whole map before the view slice, the seeds come from cell ids, and the tests assert
    `morph === view.data`.
  - The `whole` flag and the `live` flag stop a late view answer from replacing the whole one.
  - Plausible, not reproduced: view requests are never cancelled, and each re-runs `allocateCities` over the whole map. Rapid
    pans or scrubs during first load could therefore push the whole-year build back further. Finding 2 is one visible effect.
- **`unsettledCells` equals the per-cell rule (e4a3762): holds.** The tests compare every cell of the whole image at three
  grid/year pairs. No box crosses the antimeridian. (confirmed by reading)

## The deleted verify script

`verify-sun-seasons.mjs` (deleted in 3eb7859) checked five things. The Day/night switch and the seasons flag are gone, so its
switch clicks and season asserts had nothing left to test. Deleting it was right. What it also covered, and where that stands now:

| It checked | Covered now by |
|---|---|
| Night darkens the map in flat Units, Grid, Dots, the globe and the close-up | Close-up: `sky-shots.mjs`, `closeup-review.mjs`, `smoke-shots.mjs` (night scenes; the last was broken, fixed here). Globe: `globe-1900`'s visual baseline shows night shading. **Grid, Dots and flat Units: nothing** (finding 3) |
| WebGL shader compile errors | `verify-flags.mjs` fails on any console error |
| Scrubbing the time bar to 1900 | `phone-check.mjs`'s time-bar scene and `verify-terrain-scrub.mjs` |
| Units → Grid mode switch | `verify-flags.mjs` `mode=*` variants |
| Seasonal rounds note | Unreachable: `season` is fixed at `'off'` (`FootstepsViz.tsx:143`). `SettlementNote`'s season branch is dead code |

bcb31a2's changes to `verify-households.mjs` (wait for the grid; assert what it draws) and the wording updates in
`verify-food.mjs` and `verify-language-expansions.mjs` keep those scripts' coverage. Those scripts were not run on 29 Nov; they were run on 1 Dec (addendum below).

## Checks

- `pnpm lint`: 0 (warnings only). `pnpm exec tsc --noEmit`: 0.
- `pnpm test --runInBand`: 108 suites passed, 7 skipped; 1,538 tests passed, 9 skipped. One failure:
  `PersonDay.test.tsx` "an old day response cannot replace a newly selected person" timed out at 5 s under load. Run alone, it
  passes (`jest-personday-rerun.log`). No reviewed commit touches it.
- `lib/close3d.test.ts` with the restored assertion: 26 passed.
- `pnpm visual`: 10 FAIL, 1 PASS (`phone-rome-1000bce-tap`, 6 px). See finding 1. Every diff sheet seen shows the note
  change, plus groups not yet built where the run says "never held still for 90 s" (load 23-40). Sheets: `visual-out/`.
- Flag sweep (`node scripts/verify-flags.mjs`, 198 loads, load 18-37): 193 passed (`flags.log`). Five failed:
  - Three were "never settled" on `globe-1900` (`smoke=0`, `food=0`, `all-opt-in`).
  - Two were `close3d=0` "TypeError: Failed to fetch" from a tile layer's `getTileData` (Rome, Sahara).
  - All five passed when rerun (`flags-rerun.log`). The rerun's one new "never settled" was `globe-1900 close3d=0`, which had
    passed in the full sweep.
  - So every variant passed at least once, and the failures follow the machine's load. `dwellings` is a `choice` flag, so the sweep does
  not load it; it was loaded by hand above with no errors.
- `smoke-shots.mjs --scenes meseta-1000-night`: before the fix it timed out waiting for the "Day/night shading" button
  (`smoke-before.log`). After the fix it ran: dial at 22:15, night, 992 smoke puffs and 248 firelight pools in the layer data
  (`smoke-after/`).

## Addendum, 1 Dec: main after this review

Main gained three commits after the reviewed tree (c4b9b1d, 93a7bb2, 085a4ef). Checked against the findings by reading:

- **Finding 1 is fixed on main.** 93a7bb2 re-took ten visual baselines for the notes change. `pnpm visual` was not rerun here to
  confirm it is green, so task 7a356056 now only needs that run.
- **Finding 2 still holds.** `spreadNote` still takes `grid.adjusted` from `useGridLayer`'s `grid` (`FootstepsViz.tsx:620` on main).
- **Adjusted spread is now v3.** c4b9b1d set `ADJUSTED_VERSION` to 3 and leaves not-yet-settled islands as HYDE has them, which
  closes the 0.8% total gap. The `?v=2` figures above describe the images as they were on 29 Nov.
- Findings 3-5 are not touched. The branch merges into main with no conflicts.

## Addendum, 1 Dec (review phase): frame rate and the verify scripts

These close two gaps from 29 Nov. Both ran against production, which deploys from main (the "Deploy to budgie" run for 085a4ef
succeeded), at load 41-60. So they measure 085a4ef, not the reviewed 92b7f9e.

**Frame rate**, headless Chromium on this Mac's GPU, one run each, with a blank page as the control. These replace "no usable
figure" above. `phone-check.mjs` calls a run usable when the blank page reads at least 50 fps.

| Scene | Desktop 1280x800 (blank page) | Phone emulation, 4x CPU slowdown (blank page 81.6) |
|---|---|---|
| Globe, 1900 | 63 fps (78-80) | 38 fps |
| Rome, 1000 BCE, zoom 9 | 68 fps (80-86) | 38 fps |
| Nile close-up, 3000 BCE, zoom 12 | 24 fps (79-83) | 18 fps |

A second run of both, minutes later (load 29-51, blank page 76-79 fps):

| Scene | Desktop | Phone emulation |
|---|---|---|
| Globe | 70 fps | 48 fps |
| Rome zoom 9 | 43 fps | 21 fps |
| Nile close-up | 21 fps | 10 fps |

- The close-up is the slow scene on both, in both runs.
- The runs differ by up to 1.8 times even with a healthy blank page, so the blank-page control does not remove the effect of
  load. Treat these as rough ranges, not a baseline. A real phone with `?fps=1` is still the only thing that decides the phone
  question.
- Evidence: `review-fps/` (`desktop-fps.mjs`, `desktop-run2.log`, `phone.log`, `phone-run2.log`; the first desktop run's output
  was not saved to a file).

**Verify scripts** (`review-verify/`):

- `verify-food.mjs`: passed.
- `verify-language-expansions.mjs`: passed, 8 scenes.
- `verify-households.mjs`: all 14 shots passed with no browser errors. The first run hit its 595 s timeout after the 12 close
  shots; the two region shots passed in a second run with `ONLY=region`.

**`pnpm visual` on current main** (085a4ef app code, fresh build, load 27-37): all 11 scenes pass, ten with 0 px different and
`phone-rome-1000bce-tap` with 109 px (limit 329). This confirms finding 1 is fixed, so task 7a356056 is closed. Evidence:
`visual-main-a.log`, `visual-main-b.log`.

## Not done or partial

- No real phone.
- The `yard` slope and field-overlap case was not shot.
- The local server has no `/api/`, so the atlas and "Imagine their day" were not exercised.
