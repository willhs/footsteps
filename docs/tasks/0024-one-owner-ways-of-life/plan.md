---
id: plan-0024
type: spec
purpose: "Implementation plan for one owner of ways of life and domesticate arrivals"
tags: ["plan", "architecture", "refactor"]
related: ["./task.md"]
---

# One owner for ways of life: implementation plan

## Data shape

- **Way of life**: one `WayOfLifeValue` per 5′ cell and year. Null only where nobody lives. Before HYDE's first year it is always
  Forager.
- **Arrival**: a domesticate has arrived when the era index it first reached the cell at is ≤ the year's era index. The era index is
  -1 before HYDE, so nothing has arrived. Two tables answer it: any crop / any herd animal per 1° cell
  (`domesticatesGate.json`), and which ones per 5° cell (the served `food.json`).

## Caller usage

```ts
const wayOf = waysIn(year, width);                       // correctWorld.ts, once per year
ways[i] = wayOf(cell, lon, lat, people, crop, grazing);
gatedLandUse(use, lon, lat, year);                       // hover card percentages
animalsAround(food, lon, lat, year);                     // herds
herdsAround(food, lon, lat, year);                       // pasture
groundView({ time, habitat, way });                      // picture and its caption
```

## Current state: the copies

| Copy | Where | What happens to it |
|---|---|---|
| `lifeKind`, `wayOfLife`, `LIFE_LABEL` (0.5° limits) | `lib/habitat.ts` | deleted; only a fallback that cannot be reached (people > 0 always has a way) |
| `settledLife` patch for farmers | `lib/hoverCard.ts` | deleted; the picture takes the way |
| `peopleModelled ? 'foraging'` | `lib/groundScene.ts` | deleted; the model's cells have a way too |
| "before HYDE everyone forages" | `layers/settlementUnits.ts` | moved into the owner |
| `HERD_ANIMALS` | `lib/food.ts` | read from the list `gate.py` writes |
| "which era is this year in" | `lib/food.ts`, `lib/domesticatesGate.ts` | one function |
| Group kind to way, by hand | `lib/routine.ts`, `lib/avatarSpec.ts`, `GroundingPanel.tsx` | one word per way in `LOOKS` |
| `way_of_life` on 5° cells | `deploy/budgie/api/atlas.py` | kept (it sums up a mixed area); a test pins how far it differs |

## Design options

| Option | Verdict |
|---|---|
| `lib/waysOfLife.ts` owns the rule, the gate and the arrivals | Chosen: both questions share the era and the tables, and callers see a few functions |
| A new facade over today's files | Rejected: the copies stay reachable behind it |

## What We're NOT Doing

- Changing the 5° answer the herds and pasture use to the 1° one: that would change what is drawn.
- A Python module move: `world_corrections.py` is already the port.

## Assumptions

- The herd list goes in its own `herdAnimals.json`, not `domesticatesGate.json` as the review says: that file is hashed into the
  atlas (`tables_digest`), so a new key would force an atlas rebuild for no change in numbers.
- A town uses the farming picture and the caption "farming": the map calls a cell a town only where crops had arrived.
- Before HYDE's first year everyone forages, on the farmer islands too: the groups were already drawn so; the fires and the panel now agree.
- The atlas guard sweeps uniform cells instead of comparing real ones: CI has no HYDE images.
- The bug fix is committed first and alone; the refactor follows in later commits.

## Phase 1: Bug fix

- [x] `settledLife` follows `people.way` whenever it is known; test every way against a spread of land use. Commit alone.

## Phase 2: Pin

- [x] Harness that dumps old answers from an export of the base commit over real images (outside git, `evidence/`).

## Phase 3: Owner and callers

- [x] Merge the gate and arrivals into `lib/waysOfLife.ts`; delete `lib/domesticatesGate.ts`.
- [x] Picture and card take the way; delete the 0.5° rule.
- [x] `gate.py` writes `herdAnimals.json`; `herdsAround` reads it; every herd animal is drawn or listed as not drawn.
- [x] One word per way for routine, wardrobe and icons.
- [x] Python: same "before HYDE" rule; sweep of the rule and hash of every arrival compared with TypeScript.
- [x] Pytest: how far the atlas's 5° rule may differ.

## Phase 4: Proof and docs

- [x] Compare old and new; explain every difference in `docs/research/architecture-review-2026-12/ways-of-life-comparison.md`.
- [x] Update architecture, ops docs and the review; log and index fragments.
- [x] Full Jest, pytest, lint, tsc, build; browser check of bug A's two places.

## Phase 5: Wrap

- [x] Commit; worktree clean.
