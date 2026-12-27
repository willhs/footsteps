---
id: plan-0042
type: spec
purpose: "Implementation plan for sourced, named steps in prehistory_population.py"
tags: [plan, population, prehistory]
related: ["./task.md"]
---

# Prehistory population: implementation plan

## Current state

- `Model.step` does arrival, blur, range widening, scaling and hand-over in one body; `Model.potential_and_climate` does four more steps.
- Bare numbers: the Miami model's four coefficients, the HYDE block size, the 1% check tolerance, thresholds of 0.5.
- `WORLD_CURVE`: 18 figures with one comment per row, mixing published, HYDE and chosen values.
- `arrivals.yaml`: dates have `source`; habitat rules have `rationale`; `ramp_ka` and `density_multiplier` have comments only, which nothing can check.
- Tests exist (`test_prehistory_population.py`), so no separate TDD phase; they and the full before/after build are the pin.

## Core data shape

`Basis = Source | Guess`, each holding one non-empty sentence. A number's basis is part of its declaration:
`NAME: Annotated[float, Guess("...")] = 1.5`. The value stays a plain number, so callers and arithmetic are untouched.
A curve figure is a `CurveFigure(millions, basis)`, so one without a basis cannot be built.
There is no third kind ("just a constant"): a unit or a grid size names its convention as a `Source`.

Rejected: a separate registry dict (name to source), which drifts from the constants and needs a second lookup;
a wrapper type around each value, which every caller and formula would have to unwrap.

## Assumptions

- The world range the counter shows (`low`, `high`) counts as output, so it is compared too.
- "Published estimates the repo already cites" excludes the 0.3-1 M and 1-3 M syntheses of research 0002: they are ours, and the curve is built from them.
- A published figure for one moment is compared with the nearest 1,000-year image.
- Findings go in this folder (`findings.md`), as task 0029 did, not in a new research number.
- A multiplier aimed at a paper but not equal to its figure is a `guess` that names the paper.

## Phase 1: Pin

- [x] Build all 90 years, and four years each for `--dates early` and `late`, from untouched code into the workspace's `evidence/`

## Phase 2: Provenance and steps

- [x] Add `footstep-generator/provenance.py` (`Source`, `Guess`)
- [x] Give every number in `prehistory_population.py` a name and a basis
- [x] Move each step out of `Model.step` into a named function with In / Out / Source, listed in `STEPS`
- [x] Give the habitat rules, shared fields and `density_multiplier` rows of `arrivals.yaml` a `basis`
- [x] Run: `poetry run pytest footstep-generator/tests/test_prehistory_population.py -q`

## Phase 3: The check

- [x] Add `footstep-generator/tests/test_prehistory_sources.py`, including bad examples it must reject
- [x] Break the real file by hand (drop a basis, add a bare number, drop a yaml basis) and see it fail

## Phase 4: Proof and comparison

- [x] Rebuild and compare every byte with Phase 1
- [x] Add `footstep-generator/compare_published_totals.py`; write `findings.md`

## Phase 5: Wrap

- [x] Docs: `docs/ops/prehistory-population.md`, generator README, architecture, log and index fragments
- [x] `manager test`, then commit
