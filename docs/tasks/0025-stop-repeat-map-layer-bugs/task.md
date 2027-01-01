---
id: task-0025
type: spec
purpose: "Group the past month's fixes to the four busiest map files by cause, give each repeated rule one owner, and add a check for each repeated mistake"
tags: ["architecture", "refactor", "layers", "guards"]
related: ["../../guides/common-mistakes.md", "../../research/0032-map-layers-architecture-review/research.md"]
created: 2026-12-26
updated: 2026-12-26
---

# Stop repeat bugs in the map layers

- Steady task: e421d07f-aa55-40f0-b31a-f87d8438c9bb

## Goal

The kinds of bug fixed again and again in `useGridLayer.ts`, `Close3DLayer.ts`, `useTerrainLayers.ts` and `FootstepsViz.tsx` each have
one owner and a check that fails when the mistake returns. Nothing on screen changes.

Vision alignment: On a new endeavour.

## Context

In the 30 days to 26 December, fixes kept landing in these four files. Two earlier jobs already helped: seven checks in
`footsteps-web/lib/guards/` ([common mistakes](../../guides/common-mistakes.md)) and the split of the grid hook
([research 0032](../../research/0032-map-layers-architecture-review/research.md)). What is left is listed in [plan.md](plan.md).

## Scope

### Must Do
- Group the fixes by cause, with commits.
- Pin today's behaviour first: layers, ids and inputs for a set of year, zoom, place and flag states, and screenshots.
- One owner for each repeated rule; a type or lint rule (or a test) for each mistake made twice, with a planted failure.
- A report of each bug type and what prevents it.

### Won't Do
- New data or tiles, paid calls, world-model changes, visible changes, a refresh of the visual baselines.
- The left column's "which card shows" rule and `fields.ts` (candidates 2 and 3 of research 0032): neither is behind these fixes.

## Success Criteria

- [x] The layer dump of every pinned state is the same for the build before and the build after.
- [x] Before and after screenshots match.
- [x] Load time and frame rate are no worse.
- [x] Lint, types, Jest, build and the first-load budget pass.
- [x] Every new check is shown to fail with its mistake planted (`scripts/prove-guards.mjs`).
- [x] The report is in `docs/guides/common-mistakes.md`.
- [ ] The live site is checked after the deploy (after merge).
