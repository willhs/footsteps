---
id: plan-0025
type: spec
purpose: "Implementation plan for task 0025: pins, three owners, lint rules and their proofs"
tags: ["plan", "refactor", "layers", "guards"]
related: ["./task.md"]
---

# Stop repeat bugs in the map layers: plan

## Current state: the fixes, by cause

Read from the diffs, 26 November to 26 December 2026. "Copies" is where the rule is written today.

| Cause | Fixes | Copies today | Check today |
|---|---|---|---|
| A. A layer hides what lies on it, or is hidden (depth settings typed per layer) | 2cfa8ee (20 Nov), d5a34ef, part of 96da675 | about 25 `parameters:` literals in 13 files | one test of one tile |
| B. An image drawn with deck.gl's plain `BitmapLayer` vanishes on the globe | 2646a92 (three layers at once) | none | prose |
| C. The glide between data-year pairs, written in two hooks | bb4daa2 fixed the same line in both; d1f74d4 edited one | `useUnitMorph`, `usePresenceLayers` | one test, Grid mode only |
| D. Notes that speak of what is not on screen | fd11f8c, 9428799, 868b36e, c14ef65, part of 72546d4 | rules inline in `FootstepsViz` | close-up label only |
| E. Asking, before the first view is drawn, for what it does not show | 6a92a3d, d1f74d4, 91e87aa, part of 72546d4 | `afterFirstView` in five hooks | Grid mode only |
| F. Two layers with one id | bb4daa2 (ice) | one | `iceDraws` test |
| G. Standing in water | 18224df, 41a4d97, 72168a9 | one | `dryGround`, `riverPlacement` |
| H. A failure kept by a hand-written cache | 0e09c2d; `pastWaterPublished` still does it | one | `loaders` (recorded as known) |
| I. Rebuilding on every pan or tick | feaa1da, part of 72546d4, bb4daa2 | one | `stickyBox`, people cache tests |
| J. An empty map while the next thing loads | ec6cfe6, part of e937e1b | C's hooks and `useTerrainLayers` | none for the terrain |

## The core data shape

- `HeldPair`: the data-year pair on screen, `{ y0, y1, ends? }`, or null. Three states: nothing held (time passes straight through),
  held and holding the time asked for (`fresh`), held from another time (drawn at its nearer end, then glides). `ends` is the part that
  is loaded. Invariant: nothing held means no animation frames.
- `Stacking`: how a layer sits against the ground, a closed set of names, not four free settings.
- `DatedNote`: `{ id, label, title }`, made only from what is drawn and in view.

## Desired end state

`hooks/usePairProgress.ts`, `layers/stacking.ts` and `lib/datedNotes.ts` own A, C and D. ESLint refuses the old ways.
Tests hold E, F, H and J. `scripts/map-layers.mjs` compares the layers of two builds.

## What we're NOT doing

- Merging the terrain's "keep the last pair" with `HeldPair`: the terrain does not glide, so a shared hook would need a switch.
- Changing any depth value, even odd ones (`depthTest` in `cityLayers.ts`).

## Assumptions

- The task's counts (5 and 4) depend on what is called a fix; the table above is the working list. The squashed PRs hold more.
- "Before and after match" is judged old build against new build on this Mac, not against the committed baselines, which are stale (research 0032).
- H's last known failure is fixed here though it changes behaviour: only after a network failure, never what a good load draws.
- B happened once but hit three layers and is recorded as an open gap, so it gets its lint rule.
- No Phase 0: not a Python change.

## Phase 1: pins, on the old code

- [x] Add `footsteps-web/scripts/map-layers.mjs`: opens fixed states of a build, writes every deck.gl layer's id, type and props (data hashed), and with `--compare a.json b.json` fails on any difference or repeated id
- [x] Run it twice on the old build: the two dumps are equal, so a difference later means something
- [x] Shoot the ten `pnpm visual` scenes of the old build (seven inside `map-layers.mjs`, the three with a card through `visual.mjs`)
- [x] Add `hooks/useTerrainLayers.test.ts`: layers, ids, order and depth at a data year, between years, in the close-up, across an ice hand-over; the old picture stays while the next loads
- [ ] Extend `usePresenceLayers.test.ts`: ids, shares and held pair skip: it already pins the held pair; `usePairProgress.test.ts` pins the share
- [x] Run: `pnpm test useTerrainLayers usePresenceLayers`: green on the old code

## Phase 2: owners

- [x] C: `hooks/usePairProgress.ts`, used by both hooks; `shareBetween` in `lib/time.ts` for the fraction

```ts
export type HeldPair = { y0: number; y1: number; ends?: readonly [number, number] };
export default function usePairProgress(held: HeldPair | null, time: number): { progress: number; fresh: boolean };
```

- [x] A: `layers/stacking.ts`; every depth setting moves there, values unchanged

```ts
export const LAID_FLAT = { depthWriteEnabled: false, depthCompare: 'less-equal' } as const;
export const SOLID = { depthWriteEnabled: true, depthCompare: 'less-equal' } as const;
export const OVER_ALL = { depthWriteEnabled: false, depthCompare: 'always' } as const;
```

- [x] D: `lib/datedNotes.ts`, a pure function; `FootstepsViz` only calls it
- [x] H: `pastWaterPublished` through `once`, its line deleted from the `loaders` list
- [x] Run the pins and `tsc`: green

## Phase 3: checks

- [x] ESLint: depth settings only in `stacking.ts`; no value import of `BitmapLayer`; `useCatchUp` only in `usePairProgress.ts`
- [x] `lib/guards/layerRules.test.ts`: lints planted snippets, so the rules cannot go quiet
- [x] `lib/guards/firstView.test.ts`: before the first view, the hooks ask only for the years on screen
- [x] Cases in `scripts/prove-guards.mjs` for each; run them

## Phase 4: proof on the real app

- [x] Build; `map-layers --compare` old against new: no difference
- [x] The ten scenes, old against new: no pixel differs
- [x] `measure-fps.mjs` and `first-load.mjs`, old and new, with the load average

## Phase 5: wrap

- [x] Report in `docs/guides/common-mistakes.md`; entry in `docs/architecture.md` and `footsteps-web/AGENTS.md`; log fragment
- [x] Lint, types, Jest, build, first-load budget, docs links
- [x] Commit

## After merge

- [ ] Check the live site once the deploy is through

## References

- Task: [task.md](task.md)
- [Research 0032](../../research/0032-map-layers-architecture-review/research.md), 25 December 2026
