---
id: plan-0039
type: spec
purpose: "Implementation plan for one table of steps between the flat map and the 3D close-up"
tags: [plan, close-up, terrain]
related: ["./task.md"]
---

# One clear set of steps into the 3D close-up and back: implementation plan

## What was found first

**The spec names the wrong file.** `footsteps-web/lib/close3d.ts` (423 lines) holds no state: it is constants, a vegetation table, colours, the
ground mesh and plant placement, all pure functions, all used. It is sound and only long, so it stays, less three needless exports and
a header that still says the map tilts by itself. The steps between the flat map and the close-up are real, but spread over:

| Where | What it holds |
|---|---|
| `lib/closeUp.ts` `closeUpRules().on` | the view wants the 3D ground (flag, flat map, zoom 7.5 or more) |
| `hooks/useCloseUp.ts` | `covered` (a boolean, reset by hand when `on` goes), and `useLazy` for the layer's code |
| `layers/Close3DLayer.ts` | `whenMeshed`, a frame loop that ends by calling `onCovered`; guards for a layer that has gone |
| `hooks/useTerrainLayers.ts` | `close3d` and `covered` as two booleans, three looks for the flat map, one meaningless pair |

**Two bugs in the interrupted and failed moves**, reproduced in a real browser on the untouched build
(`scripts/verify-close-up-visits.mjs`):

1. *Leaving half way leaves a loop running for good.* The guards ask `this.internalState`, which deck.gl never clears when it finalizes a
   layer. Ten interrupted visits: 1 animation-frame callback a frame before,
   11 after (one a visit, more when the view moves during it), for the life of the page.
2. *A scene that fails to load counts as covering the view.* deck.gl calls a failed tile loaded, with null content; `whenMeshed` passed those. The
   flat map then drops its relief, ice and colour tiles with no 3D ground over it: a dark blur.

Graphics memory was already steady over ten visits.

## Core data shape

`lib/closeUpSteps.ts`: a `CloseUpStep` is one of `flat`, `fetching`, `building`, `covered`. One row per step says what is on screen (`scene`:
the 3D layer is mounted; `flatMap`: `whole`, `under` or `backdrop`) and which moves lead where. A move a row does not name does nothing.

| Step | On screen | open | leave | code | cover | gap |
|---|---|---|---|---|---|---|
| flat | whole flat map | fetching | | | | |
| fetching | whole flat map, under | | flat | building | | |
| building | the same, 3D ground arriving over it | | flat | | covered | |
| covered | 3D ground over a plain backdrop | | flat | | | building |

Invariants: the flat map is only reduced when every ground tile in view is drawn; a late report from a visit that ended changes nothing;
no step can be reached with the scene off and the map reduced.

Rejected: a reducer with the tiles, ground and year as states of their own (the layer already owns them, and none changes what the page
shows); keeping the booleans and only fixing the two bugs (the pair `covered && !close3d` stays possible and the moves stay unwritten).

## Assumptions

- "One small table" goes in a new file, not in `close3d.ts`, which is about the mesh and is imported by the worker-side placement code.
- The two bug fixes ship here: the spec asks that failed and interrupted moves are handled and that nothing keeps running.
- A jump or a pan while covered stays covered until deck.gl has answered for every tile of the new view, as today: pictures stay the same.
- A change of year moves no step: a tile keeps its last mesh until the new one is built.
- The elevation heights remembered for people to stand on (`lib/demTiles.ts`, at most 128 tiles) are kept after leaving: ordinary memory, bounded.
- This machine has no population or terrain data and cannot reach the elevation server, so browser checks use a made-up world. Real-data
  pictures (`pnpm visual`, `scripts/map-layers.mjs`) are for a machine that has them.

## Phase 1: Pin

- [x] `footsteps-web/scripts/verify-close-up-visits.mjs`: ten visits settled, interrupted and fast, and one with every tile failing
- [x] Run it on the untouched build; keep the numbers

## Phase 2: The table

- [x] `lib/closeUpSteps.ts` with the table, `moved` and `stepAt`; tests for every step and move, and fast back-and-forth
- [x] `useCloseUp` keeps one step; `useTerrainLayers` takes the flat map's look instead of two booleans; old props gone
- [x] Hook tests: code that fails to load, leaving half way, late reports

## Phase 3: The layer

- [x] `Close3DLayer`: no loop; report cover or a gap at most once a frame, never after it has gone
- [x] Layer tests: failed tile, leaving before the meshes are in, coming back

## Phase 4: Subtract

- [x] `lib/close3d.ts`: exports nothing uses, the stale header
- [x] Docs: `docs/ops/close-up-scene.md`, `docs/architecture.md`, log fragment

## Phase 5: Prove

- [x] The browser check passes on the new build; same layers and same pixels as the old build at rest
- [x] `manager test`; commit

## Results (2026-12-27)

`node scripts/verify-close-up-visits.mjs`, old build against new, headless Chromium drawing on the CPU, made-up world:

| Check | Old | New |
|---|---|---|
| Frame loops after ten visits left half way (1 before) | 11 | 1 |
| Every tile fails: the flat map stays whole | no | yes |
| Out and in again after that: the ground shows | yes | yes |
| Ten fast crossings, one a frame: ends covered, and ends flat | yes | yes |
| Graphics memory after visit 1, 5 and 10 | 15.29 MB each | 15.29 MB each |

At rest at zoom 9 the two builds draw the same picture, byte for byte. Not checked: real data and a real graphics card (none here).
