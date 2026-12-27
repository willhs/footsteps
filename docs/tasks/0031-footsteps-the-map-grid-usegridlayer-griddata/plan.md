---
id: plan-0031
type: spec
purpose: "Implementation plan for one path from 'the year changed' to 'the picture changed' in the people grid, one owner per rule"
tags: [plan, grid, workers]
related: ["./task.md", "./findings.md"]
---

# The map grid, one clear path from request to picture: implementation plan

The path, the history of returning bugs and the measurements are in [findings.md](findings.md).

## Core data shape

What the page can hold for a year, and for a pair of years over a region:

| Thing | States | Owner |
|---|---|---|
| A question to a worker | not asked, waiting (held back or sent), answered / failed | `hooks/gridLane.ts` (new): one per worker |
| A year | not asked; on its way (`cells` may already be in hand); kept (the last 5) | `hooks/gridLoader.ts` |
| A pair over a region | the view's groups and the whole map's, each not asked / asked / in | `hooks/gridLoader.ts` |
| The year on the page | nothing for it yet; its cells; its whole snapshot | `hooks/useYearGrid.ts` (new) |

Invariants: one question is asked once while it waits; an answer nobody waits for changes nothing; a failure is never kept; what is
drawn first is never asked of the worker that builds whole years.

## Assumptions

- The spec names three files, but the rules live in `gridLoader.ts` too (split out of the hook on 25 December). It is in scope.
- The wire messages stay as they are, so the existing loader and worker tests run unedited as pins.
- `useUnitMorph.ts`, `useGridDots.ts` and `usePresenceLayers.ts` already own one job each and keep it.
- No population data on this machine: pins use a made-up world through the real decoder, workers and hook.

## Phase 1: Pin (untouched code)

- [ ] `hooks/gridPath.pins.test.ts`: every data array the hook gives the map, 24 times by 4 looks, through the real loader, worker and decoder
- [ ] `hooks/gridPath.test.ts`: fast scrubbing, answers out of order, a failed fetch, a worker error, going back to a loaded year
- [ ] Timing before
- [ ] `findings.md`: the path, who decides each step, the bugs that came back

## Phase 2: Subtract

- [ ] Delete what production cannot reach, each with why in `findings.md`

## Phase 3: One owner per rule

- [ ] `hooks/gridLane.ts`: asking a worker (once while waiting, matching answers, a crash)
- [ ] `hooks/gridLoader.ts`: what is kept, who is asked, what waits for what
- [ ] `hooks/useYearGrid.ts`: the year on the page; `useGridLayer.ts` has no effects of its own

## Phase 4: The check

- [ ] `lib/guards/buildsBlockNobody.test.ts`: with the whole-year worker never answering, all that shows first still shows
- [ ] Cases in `scripts/prove-guards.mjs`, run

## Phase 5: Wrap

- [ ] Timing after; pins equal; docs (`architecture.md`, `common-mistakes.md`, `AGENTS.md` where stale)
- [ ] `manager test`; commit
