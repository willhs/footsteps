---
id: task-0056-report
type: note
purpose: "What the break, replay and speed tools do, what each found on a past change, their limits, and suggested AGENTS.md wording"
updated: 2027-01-01
---

# Break, replay, time (31/12/2026)

Three scripts in `footsteps-web/scripts/`, and a one-line fix for `jest.mock`. How to run them:
[browser-checks.md](../../ops/browser-checks.md) "Break, replay, time". No app code changed.

**Corrected 01/01/2027, after review.** Break used to pick tests by the edited lines, comparing TypeScript line numbers with
those of the compiled file, so it could say `NOT CAUGHT` about an edit a test catches. It now runs every test file that
imports the file. Crashes in break and speed exit 2, not 1, and a count that measures nothing (`--pairs 0`) is refused. The
break results below are from the corrected tool.

## What already existed, and what it became

Nothing on main broke a file on request, replayed old against new, or compared speed between branches.

| Existing | Now |
|---|---|
| `prove-guards.mjs`: replays recorded mistakes in a copy of the tree | Shares the copy (`trees.mjs`) with break. All 52 cases still caught |
| `time-people.mjs`: close-up people, timed in Node | Removed. `speed.mjs` has its scenes (`people`, `people-pan`, `towns`), timed in Chromium |
| `visual-before.mjs`: which commit to compare with | Used by replay and speed, so `--against` means the same everywhere |
| `browser.mjs`, `static-server.mjs` | Used by speed |

## Tried on past changes

| Tool | Change | Result |
|---|---|---|
| Break | d7a3045's two footwear mistakes put back, and "cold starts at 45°, not 40°" | Both mistakes caught (19 s, 24 s). The 45° edit caught by none of the 34 test files that import it, directly or not (231 s) |
| Break | `footstep-generator/data_files.py`, two edits | Both caught (4 s, 49 s; 23 pytest files load it) |
| Replay | `footwearFor` against d7a3045~1 | 10,595 of 83,592 calls differ, 6 s; two runs printed the same bytes |
| Replay | `hadAt` against d7a3045~1 | 43,315 of 83,592 differ |
| Speed | the site ranker against a310e3c, where it got slower | `groups` -12% (pairs -28% to +2%), `groups-again` +3%: no clear difference, at load 23 on 16 cores |
| Speed | a 120 ms wait planted in `peopleForMorph`, then removed | `people` +22% and `people-pan` +99%: slower, at load 27 |
| Speed | the same code on both sides (`--anyway`) | All six cases: no clear difference (199 s, load 22) |

The `jest.mock('@/…')` failure was reproduced first (`Cannot find module '@/lib/peopleLevels'`) and passes with the mapper
(`lib/jestAlias.test.ts`).

## Gaps the trials found in today's tests

Not fixed here: this job adds tools, not coverage. All three were rechecked on 01/01/2027 with every related test run, and
still stand.

- `lib/climate.ts` `seaLevelAt`: three mistakes in the interpolation (`>=` to `>`, a squared fraction, the wrong end for a
  year past the series) pass all 90 test files that import it, directly or not. `climate.test.ts` asserts only loose bounds.
- `lib/footwear.ts`: the 40° line between cold and warm country can move to 45° unnoticed.
- `lib/touchTitle.ts`: returning an element with an empty title, or dropping `summary` from the controls, passes.

## Limits

- **About a minute** holds for a small file and for replay. It does not always hold on a loaded machine (load 15 to
  66 on 16 cores): an edit to `climate.ts` that nothing catches takes as long as the 90 test files that import it (145 to
  232 s), and speed's six cases take 3 to 5 minutes. Neither was timed on a quiet machine.
- **Break does not pick tests by the lines edited.** Jest's coverage, mapped back to TypeScript, lost or moved 255 of the
  app's 13,733 statements, and an edit can matter to a test that never runs its line. Running every related test costs
  little more: 90 files instead of 80 for `climate.ts`, 34 instead of 32 for `footwear.ts`.
- **An edit whose tests overrun three times the unbroken run counts as caught** (`timed out`). On a very busy machine,
  check those.
- **Speed times builders, not drawing**: the settlement model, the cell corrections and close-up people, in a real Chromium,
  on the page's own thread (the app builds groups in a worker). Frame rates stay with `measure-fps` and `measure-view`.
- **No real population where this was built.** Speed invented one (1 to 2,000 people a cell, on the real terrain, water,
  rivers and catalogue). With `data/tiles/grid` present, or `--data DIR`, it uses the real one and says so. That path was
  not run.
- **A busy machine hides small changes.** A difference is called only when all six pairs of pages agree and the middle one
  is at least 5%.
- **Speed and replay use today's entry points** on the old code. A base that lacks one reports `NOT RUN` or exits 2.
- **Replay is TypeScript only**, not the Python port.
- **Break does not find a check that reads source as text** (some of `lib/guards/`): name it with `--tests`.

## Suggested wording for the agent files

Not edited here. For `footsteps-web/AGENTS.md`, under "Commands":

> **Before writing a throwaway script** to break code on purpose, compare old with new, or time it, use
> `scripts/break.mjs`, `scripts/replay.mjs` or `scripts/speed.mjs`
> ([browser-checks.md](../docs/ops/browser-checks.md) "Break, replay, time"). Do not time app code in Node or Jest.

For the root agent file, one more bullet under "Verification":

> - A new test or check: show it fails with the code broken (`node scripts/break.mjs`, in `footsteps-web/`).
