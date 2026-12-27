---
id: plan-0038
type: spec
purpose: "Why every feature had to edit FootstepsViz.tsx, and the plan for giving layers, controls and shared state a place of their own"
tags: [plan, map, architecture]
related: ["./task.md"]
---

# FootstepsViz.tsx: stop every change going through one file

## Why 118 edits had to touch this file

[`edits.tsv`](edits.tsv) gives each commit one main reason and, where it had more than one, the others. It was sorted by reading the
diffs, so it is a judgement. It has 119 rows: the 118 the spec counted, and `0602340`, which landed the day the spec was written up.

| Main reason | Edits | What the file made them do |
|---|---|---|
| A map layer came, went or needed one more input | 37 | call the hook at the right point in one long function, then find its place in the draw order |
| A control, panel, note or label | 32 | add markup and its conditions to the page's own JSX |
| Shared state: a flag, the camera, the sun, the selection, the mode | 20 | add `useState` and effects beside everyone else's (43 of the 119 commits did this for some reason) |
| A card needed one more fact | 16 | pass it from the hook that knows it through the page to the card |
| Tidying and speed, nothing new to see | 14 | half of these moved things out of this file |

Earlier tidying took out the *rules* (flags, camera, card column, close-up). What was left is *wiring*: 425 lines where every feature's
input and output meet, so features that have nothing to do with each other still edit the same lines.

## Core data shape

- **`MapState`**: what the page knows this render, one record of named parts: `page` (flags, mode, open panel), `view` (camera, sun,
  close-up, pointer), `opened` (selection, who is followed), `people`, `scene`, `card`, `notes`. Each part is one hook in one file and is
  given only the parts before it, so what depends on what is in the arguments and two parts cannot overwrite each other's fields.
- **`MapLayer`** `{ name, useLayers(map) }`: one row of `MAP_LAYERS`. The order of the list is the draw order.
- **`MapControl`**, **`MapPanel`** and **`MapOverlay`**: rows naming a component that is given `map`.

Invariants: the lists are constants, so hooks run in the same order each render; everything still renders in one component, so the page
draws as often as before; a layer's own state stays in its hook and becomes a `MapState` field only when something else reads it.

`FootstepsViz.tsx` is then the canvas, the list of layers and the list of overlays. It names none of them.

This is the shape the close-up already has (`layers/close3d/features.ts`: one list, its order is the draw order).

## Rejected

- *React context with components that register layers*: draw order would depend on mount order, and each registration is another render.
- *One big `useMap()` hook*: moves the crowded function to a new file and changes nothing.
- *A plug-in object per feature holding its layers, controls and state*: draw order, screen order and the order things are worked out in
  differ (the ground is drawn first but needs the groups), so one list cannot give all three.

## Assumptions

- "In one new place" means: a layer is a row in `mapLayers.ts`, a control or panel a row in `mapControls.tsx`, a piece of state a field in
  the part it belongs to. The feature's own file, its flag (`lib/flagRegistry.js`, `lib/pageFlags.ts`) and its docs are still needed:
  task 0034 owns the flags.
- This machine has no population or terrain data and its network blocks the sites that do, so pictures are compared with a made-up world,
  as in task 0039. Real data on a real graphics card is for a machine that has them.
- `footsteps-web/AGENTS.md` still names `FootstepsViz` where it means the page's parts. The spec says not to edit it.

## Phase 1: Pin

- [ ] `FootstepsViz.wiring.test.tsx`: what every hook, layer list and component is given, the order of layers, and how often the page
      renders, over several views and flags; written and green on the untouched file
- [ ] A browser comparison of two builds in a made-up world: every layer, input and pixel at several places, years and zooms

## Phase 2: State in parts

- [ ] `mapState/`: the seven parts and `useMapState`

## Phase 3: Layers, controls, overlays

- [ ] `mapLayers.ts`, `mapControls.tsx`, `mapOverlays.tsx`; `MapControls` draws the panels it is given; `FootstepsViz` only composes
- [ ] A guard test: `FootstepsViz.tsx` imports no layer, control or card; proof case in `scripts/prove-guards.mjs`

## Phase 4: Prove

- [ ] Two past features redone on both shapes, files counted
- [ ] Browser comparison, loading time, frame rate, re-draw count
- [ ] Guide, architecture, common mistakes, log and index fragments; `manager test`; commit
