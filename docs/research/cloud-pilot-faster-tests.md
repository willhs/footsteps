---
id: research-cloud-pilot-faster-tests
type: research
purpose: "Before and after for the slowest tests: three causes of wasted time, how each fix was proved, and what is left"
date: 2026-12-26
created: 2026-12-26
updated: 2026-12-26
tags: [research, tests, performance]
related: []
---

# Faster tests

Three causes of waste fixed on `claude/cloud-pilot-2`. No test was removed, skipped or loosened, and test counts are the same.

| Suite (wall time) | Before | After | Tests |
| --- | --- | --- | --- |
| jest (`pnpm test --ci`, empty cache) | 50 s | 26 s | 2281 passed, 38 skipped |
| Python, one process per file, 4 at once | 73 s | 42 s | 887 passed, 27 skipped |
| Python, sum of the per-file times | 207 s | 104 s | CI runs all files in one process, so this is nearer its saving |

One run each on a 4-core cloud machine with files running side by side: read differences of a second or so as noise.

## What was fixed

| Test file | Before | After | Cause | Fix |
| --- | --- | --- | --- | --- |
| `test_food_gate.py` | 64.3 s | about 1 s | The build scanned every claim for each of 324,000 points, for crops and again for herds | `food/gate.py` lists the claim boxes once, oldest first, and keeps only those touching the row |
| `names.test.ts` | 30.9 s | 2.8 s | Each bare `Math` in jest's VM sandbox is a slow global lookup | `sandboxInjectedGlobals: ['Math']` in `jest.config.js` |
| `test_day_api_requests.py` | 30.7 s | 1.9 s | `serve_forever` looks for a shutdown every 0.5 s, so each test waited in teardown | The test server looks every 0.01 s |

The `Math` setting also sped up other jest files: `correctWorld` 16.6 to 4.4 s, `worldCorrectionsCheck` 11.6 to 2.8 s, `farmerIslands`
10.5 to 3.2 s. It passes the same object, so `jest.spyOn(Math, …)` still works (checked). A test that replaced `global.Math`
outright would not be seen; none does.

`food/gate.py` is a generator, not app code. Its output is unchanged: the test compares it with the committed `domesticatesGate.json`.

## Proof the tests still guard

Each break was made once, seen to fail, and undone.

| Break | Result |
| --- | --- |
| Reindeer claim moved from 2.0 to 1.6 ka | 2 gate tests fail |
| Gate reads boxes youngest first | 4 gate tests fail |
| Gate's row filter drops boxes | 1 gate test fails |
| `names.ts` stops refusing famous names | "never hands out a famous name" fails |
| `gatedLandUse` stops gating | 7 tests fail in `correctWorld.test.ts` |
| Day API accepts ages up to 200 | the `person.age-101` case fails |
| Day API allows 9 extra threads | the thread limit test fails |

One earlier break failed nothing: making a Near East herd claim 1,000 years later. Another claim probably still dates those cells as early; this was not looked into.

## Missing on this machine

- **Data:** no `data/` folder and no `footsteps-web/public/grid/` (HYDE, Krapp, Beyer, Natural Earth, AADR, PHYLACINE and others). 26 of the
  27 skipped Python tests need these.
- **History:** the clone is shallow, which skips the other one (`test_check_data_drift.py`).
- **jest:** the 38 skipped tests are in ten `*.real.test.ts` files, switched on by environment variables; most need real data.
- **Network:** the live site is out of reach, so `pnpm check:links` (a CI step) could not be checked: 7 of its 8 tests stop at "fetch failed",
  with the old jest config too. CI has to confirm it.
- **Services:** the Steady, Horizon and Manager servers could not be reached. Nothing here needed them.

## Next slowest

- `test_terrain_tiles.py`, 28 s: `test_build_small` builds full 256 px tiles for a tiny made-up world. Smaller tiles in that test should cut most of it.
- `test_anthropology.py` (13 s) and `test_prehistory_population.py` (11 s): not looked into.
- `peopleGen.test.ts`, 6 s: now the slowest jest file; not looked into.

## Total time

About 15 minutes from start to this report, installs included.
