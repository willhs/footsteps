---
id: guide-common-mistakes
type: reference
purpose: "Mistakes made at least twice (25 Oct to 26 Dec 2026), the fast check that now catches each, its proof, and what is still unguarded"
---

# Mistakes we keep making, and what catches them

A mistake made twice gets a check, not another sentence. Source: fix commits from 25 October to 25 December 2026 and the
[architecture review](../research/architecture-review-2026-12/research.md) (its bugs A to F). Counts are fixes plus open
bugs, grouped by cause, and are a reading of commit messages rather than an exact measure. A commit can sit in two causes.

**Proof:** `node footsteps-web/scripts/prove-guards.mjs` copies the tree, puts each past mistake back (from git history, or
by editing the copy) and shows the check fail. It needs full history, so CI runs the checks but not the proof.

## Adding a check

1. Write it as a test in `footsteps-web/lib/guards/`. A check that belongs to one module or to the Python can sit there
   instead (`lib/datedNotes.test.ts`, `footstep-generator/tests/test_deploy_wiring.py`).
2. Keep the mistake it catches beside it, in `x.proof.mjs` next to `x.test.ts`, `x.test.tsx` or `x.py`. The script finds it,
   so there is no list to add it to:

   ```js
   // The mistakes fileSize.test.ts must catch (footsteps-web/scripts/prove-guards.mjs).
   export const proofs = {
     'big-file': {
       mistake: 'the wardrobe as one file of 58 KB (split in December 2026)',
       from: { rev: '72168a9', files: ['footsteps-web/lib/wardrobe.ts'] },
       expect: ['lib/wardrobe.ts is'],
     },
   };
   ```

   The name is its own across all proof files. `expect` is what the failure must print, so the check fails for that reason.
   Put the mistake in with one of `from` (these files as they were at a commit), `edit: [file, text there now, the same
   with the mistake in]`, or `whole: { rev, folder }` (today's check on a folder as it was). For a `.py` check, `only` is
   pytest's `-k`. Paths start at the repository root.
3. Run `node footsteps-web/scripts/prove-guards.mjs big-file` (your case's name).
4. Add the check to the table below.

A test in `lib/guards/` with no case fails the run. Elsewhere the script cannot tell a check from any other test, so it
proves only those with a proof file.

## Causes with a check

| Cause | Count | Check (all run in CI) | Proof case |
|---|---|---|---|
| Words on screen disagree with what is drawn or counted (df642bf, cd43129, fd11f8c, 9428799, bug C ...) | 10 | **new** `lib/guards/closeUpNote.test.tsx` (close-up label, built from `closeUpRules`). Ground picture: typed, a wrong way of life no longer compiles (98f5688) | `label-silent-layer`, `label-undrawn-layer` |
| A dataset missing from one of its lists: address, `?v=`, mount, smoke, drift (9a291c4, 97dc388, 6da19a4, 68feb4b, 5b9b97e, bug F ...) | 10 | **new** `footstep-generator/tests/test_deploy_wiring.py`, three new `smoke.sh` lines; existing `lib/dataFiles.test.ts`, `test_data_files.py` | `mount-missing`, `mount-twice`, `smoke-misses`, `typed-address` |
| A proof script proving nothing, or stale (a8f4318, 039a8b9, bcb31a2, 3eb7859 ...) | 8 | **new** `lib/guards/proofScripts.test.ts`: no script compares a default-on flag with `?flag=1`. Stale selectors and wording: none (needs data and a GPU) | `on-with-on` |
| Something drawn where nothing can stand (f00b67c, 892c0be, 41a4d97, 18224df, bug B) | 5 | **new** `lib/guards/dryGround.test.ts` (sea, lake, ice); existing `lib/riverPlacement.test.ts` (rivers) | `people-in-lakes`, `huts-in-lakes` |
| A hand-written load cache that keeps a failure (93a7bb2, bug D, bug E) | 3 | **new** `lib/guards/loaders.test.ts`: cache through `lib/loadOnce.ts` | `own-cache` |
| Heavy on-demand code pulled into the first load (ae15fab, b807118) | 2 | **new** `lib/guards/firstLoad.test.ts` (a split module is listed by prefix, `layers/field*`, so a new part is covered) | `first-load`, `first-load-fields-part` |
| One file grown to hold several owners (`wardrobe.ts` 58 KB, `people.ts` 46 KB, split December 2026) | 2 | `lib/guards/fileSize.test.ts`: 25 KB a source file (app only); `footstep-generator/tests/test_food_tables.py`: the same for `food/`; `tests/test_day_api_modules.py`: for `deploy/budgie/api/`; `lib/guards/gridHook.test.ts`: only the page's people state imports the grid hook, so types and queries live with their owner ([research 0032](../research/0032-map-layers-architecture-review/research.md)) | `big-file`, `hook-as-library` |
| Every feature wired inside `FootstepsViz.tsx`, so unrelated changes edit the same lines ([task 0038](../tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md)) | 119 edits in 60 days | **new** `lib/guards/mapParts.test.ts`: the page imports only its lists ([where things go](map-part.md)) | `wired-into-the-page` |
| A flag's name typed again in up to six lists, so each new or deleted flag edits them all ([task 0050](../tasks/0050-one-place-per-flag/plan.md)) | 12 commits in 30 days | **new** `lib/guards/flagLists.test.ts`: no file but `lib/flagRegistry.js` lists the flags | `flags-listed-again` |
| A figure that looks surer than its evidence: a modelled town "about 4,321 people", a modelled year to the year on the time bar's hover | 2 | **new** `lib/guards/rawNumbers.test.ts`: only `lib/estimate.ts` words a number ([numbers on screen](../design/numbers-shown.md)) | `raw-head-count` |
| A rule of a person's day written again beside its owner: the age bands, the legs of a trip, what someone is doing now ([task 0029](../tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md)) | 3 rules | **new** `lib/guards/routineRules.test.ts`: ages through `lib/ageBands.ts`, legs and "now" through `lib/routine.ts` | `age-typed`, `legs-walked-again`, `now-put-together` |
| Something small on screen waits behind a whole year being built: the fires, the groups in view, a label (ce7913e, e3c9d7d, 4a5ebb1, 868b36e, e937e1b; [task 0031](../tasks/0031-footsteps-the-map-grid-usegridlayer-griddata/findings.md)) | 5 | **new** `lib/guards/buildsBlockNobody.test.ts`: the whole-year worker never answers, and all that shows first still comes | `cells-behind-build`, `view-behind-build`, `labels-behind-build` |
| Every part's style piled into `globals.css`, and rules outliving what they styled (893 lines, task 0035) | 1 | **new** `lib/guards/styles.test.ts`: `globals.css` at most 5 KB with no class rules; every `.css` file imported by it; no rule for a class nothing uses | `fat-globals`, `dead-rule` |
| Code left behind after its last caller, often kept looking alive by its own test, then read and copied by agents (251d94b, 29449da, task 0057) | a December of hand removals | **new** `lib/guards/unusedCode.test.ts` (knip: files, exports, dependencies, and what only tests use); `footstep-generator/tests/test_unused_code.py` (vulture, flake8's unused imports, modules nothing runs). What stays is listed with its reason in `scripts/unused_exceptions.json`, and a stale line there fails | `dead-file`, `dead-file-tests-keep`, `dead-export`, `dead-dependency`, `stale-exception`, `dead-python-function`, `python-for-tests-only`, `dead-python-module`, `stale-python-exception` |

## The map layers, 26 November to 26 December 2026

`useGridLayer.ts`, `Close3DLayer.ts`, `useTerrainLayers.ts` and `FootstepsViz.tsx` took the most fixes in the project. Each fix there,
by cause, and what prevents it now ([task 0025](../tasks/0025-stop-repeat-map-layer-bugs/plan.md)):

| Past bug | Fixes | Owner of the rule | What prevents it now | Proof case |
|---|---|---|---|---|
| The ground covers what lies on it, or a layer is hidden by relief | 2cfa8ee, d5a34ef | **new** `layers/stacking.ts`: a named way to sit | **new** ESLint: depth is set nowhere else; `closeUpDepth.test.ts` | `typed-depth`, `layer-rules-off` |
| An image vanishes on the globe | 2646a92 (three layers) | `layers/ViewBitmapLayer.ts` | **new** ESLint: no plain `BitmapLayer` (its type is fine) | `layer-rules-off` |
| Time between data years: an animation with nothing on screen, fixed in two copies | bb4daa2 | **new** `hooks/usePairProgress.ts` | **new** ESLint: `useCatchUp` only there; `usePairProgress.test.ts` | `idle-glide`, `layer-rules-off` |
| A note about what is not on screen or not loaded | fd11f8c, 9428799, 868b36e, c14ef65 | **new** `lib/datedNotes.ts`; `lib/closeUp.ts` | **new** `datedNotes.test.ts`; `closeUpNote.test.tsx` | `unseen-ice`, `label-undrawn-layer` |
| What does not show is loaded before what does | 6a92a3d, d1f74d4, 91e87aa | `lib/firstLoadMarks.ts` `afterFirstView` | **new** `lib/guards/firstView.test.ts` (neighbouring years, detail data); `gridLoader.test.ts` (fetch order, 91e87aa) | `early-neighbours`, `early-detail` |
| Two layers with one id | bb4daa2 | `lib/iceSheets.ts` `iceDraws` | **new** `useTerrainLayers.test.ts`; `scripts/map-layers.mjs` | `ice-twice` |
| Nothing on screen while the next thing loads | ec6cfe6, e937e1b | `usePairProgress.ts`; the terrain keeps its own | **new** `useTerrainLayers.test.ts`, `usePairProgress.test.ts`; `usePresenceLayers.test.ts` | `blank-earth` |
| One dropped connection remembered for the session | 0e09c2d; `pastWaterPublished`, fixed here | `lib/loadOnce.ts` | `loaders`; **new** case in `useTerrainLayers.test.ts` | `own-cache`, `past-water-given-up` |
| Someone or something stands in water | 18224df, 41a4d97, 72168a9 | `lib/worldAt.ts`, `lib/riverBanks.ts` | `dryGround`, `riverPlacement.test.ts` | `people-in-lakes`, `huts-in-lakes` |
| Old map layers never let go: a function made in the map page used `map`, and the build puts the hooks' callbacks inside that page | task 0038, caught before it landed | `mapLayers.ts` `useMapLayers`, a plain loop | **new** `lib/guards/mapParts.test.ts`; `pnpm check:browser --only close-up-visits` | `map-held` |
| Everything rebuilt on a small pan | feaa1da, part of 72546d4 | `useStreetScene.ts` `stickyBox`, `PeopleCache` | `useStreetScene.test.ts`, `peopleGen.test.ts` | `pan-rebuild` |

Not prevented: a new layer whose place in the list is wrong, and slow rebuilds in general (no timing in CI).

**Changing these files without changing the picture:** `node scripts/map-layers.mjs --save DIR` for the build before and the build after,
then `--compare`. It checks every layer and pixel of 20 views, and every input except functions and `updateTriggers`, in about 50 seconds each.
With no data or graphics card, add `--made-up`: the same views of an invented world, about seven minutes each on a busy 16-core machine. It
cannot show a fault that needs real land, water or farmland. Neither shows memory: run `pnpm check:browser --only close-up-visits` too.

## Causes already covered, so no new check

| Cause | Count | What catches it now |
|---|---|---|
| One rule written twice, in TypeScript and Python or in two files (ed505b0, a53dd67, 8473791, e5ef28e, c8b3e8f, cd43129) | 6 | `test_world_corrections.py` against `lib/worldCorrectionsCheck.json`, `test_anthropology.py` (cards against map, proof case `cards-vs-map`), one module for ways of life (`lib/waysOfLife.ts`) |
| `main` broken by a rename or rebase (27583a5, 5b9b97e, 930d182, 74385bd, 69f22aa) | 5 | `tsc`, jest and pytest in CI |
| Shader and layer traps (89bf8c1, b9cd405, d5a34ef, bb4daa2, 2646a92) | 5 | `shaderInjections.test.ts`, `closeUpDepth.test.ts`, `iceSheets.test.ts`, and ESLint for depth and plain `BitmapLayer` (next section) |
| A cache key missing an input (4a654a6, 82f5590, 133502d, 03d472f) | 4 | keys are built from whole records or a hash of the prompt, with tests |

A type error in `footstep-generator/food` or `anthropology` fails pytest (`test_types.py`; settings in `pyproject.toml`).

## Causes with no check

| Cause | Count | Why none |
|---|---|---|
| A rule about the past is wrong: a box takes in the wrong place, a date is off (63357ab, 8112268, f8aac1e, 0ed98b2) | 4+ | Needs judgment and a source: [historical rule guide](historical-rule.md) |
| Reading `window` during the first render (496b89e, 98c4abb) | 2 | The map now mounts after the first render, which removes most of it. A lint rule for the rest would flag correct code |

## Failing today, recorded so only new ones fail

Fix one, delete its entry from the list in the test.

| Check | Recorded failures |
|---|---|
| `loaders` known list | `loads` (`lib/scriptFonts.ts`) |

Also fixed while adding the checks: three verify scripts passed a no-op `?settlements=1`, and the smoke test never asked for
the animals, food or dated-sites files.

## Rules still carried by prose

| Rule | Layer now | Guard | Broken today | Cheapest next step | Size |
|---|---|---|---|---|---|
| One correction order, ported to Python | tests | `test_world_corrections.py` | 0 | none | |
| People-image encoding constants in step | tests | `test_grid_image.py` (Python), `worldCorrectionsCheck.test.ts` (TypeScript) | 0 | none | |
| Data images are lossless | prose | none for a new generator | not audited | decode test per new image | S |
| Bump a dataset's `?v=` after republishing | prose | `data-drift.yml` finds stale data, not a missed bump | not audited | publish script compares file hashes per version | M |
| Only `lib/provenance.ts` compares a year with HYDE's edges | prose | none | 1 (`TimeNavigator.tsx`, `?bar=old`) | delete the old bar, then lint it | S |
| The walking maths in TypeScript and GLSL change together | tests | `gait.test.ts` pins TypeScript only | 0 | pin the GLSL constants, as `terrainDetail.test.ts` does | S |
| No unnamed numbers | review | none | not audited | none without false alarms | |
| Run `pnpm visual` before committing a change that moves pixels | prose | none (no GPU or data in CI) | not audited | a Manager job step on this Mac | M |

## Prose that could now be shortened

Nothing was deleted. These sentences are now enforced, and could become a pointer to their check:

- `footsteps-web/AGENTS.md`: "`Close3DLayer` loads on first use ... never import it statically" (`firstLoad`).
- `footsteps-web/AGENTS.md`: "nothing may stand in a drawn river ..." (`riverPlacement`, `dryGround`); keep how to ask `world.banks`.
- `footsteps-web/AGENTS.md`: "shared, retried after a failure" (`loaders`); keep "never catch inside the load", which no check sees.
- `.gent/rules.md`: "A new dataset ... is added there, to `scripts/smoke.sh` and `scripts/check_data_drift.py`" (`test_data_files.py`,
  `test_deploy_wiring.py`).

## Gaps in the layers

- `.manager.toml` declares no `check` command, so a Manager job relies on the agent running what `AGENTS.md` lists; CI is the backstop.
- The `footsteps-web/scripts/verify-*.mjs` browser checks run only when somebody runs them.
