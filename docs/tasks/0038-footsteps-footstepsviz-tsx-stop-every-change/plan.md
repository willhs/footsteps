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
- A card fact is read in `CardColumn.tsx` from `map`, not passed to it: that is what the 16 "one more fact" edits were for.
- `footsteps-web/AGENTS.md` still names `FootstepsViz` where it means the page's parts. The spec says not to edit it.

## Phase 1: Pin

- [x] `FootstepsViz.wiring.test.tsx`: what every hook, layer list and component is given, the order of layers, and how often the page
      renders, over several views and flags; written and green on the untouched file
- [x] A browser comparison of two builds in a made-up world: every layer, input and pixel at several places, years and zooms

## Phase 2: State in parts

- [x] `mapState/`: the seven parts and `useMapState`

## Phase 3: Layers, controls, overlays

- [x] `mapLayers.ts`, `mapControls.tsx`, `mapOverlays.tsx`; `MapControls` draws the panels it is given; `FootstepsViz` only composes
- [x] A guard test: `FootstepsViz.tsx` imports no layer, control or card; proof case in `scripts/prove-guards.mjs`

## Phase 4: Prove

- [x] Two past features redone on both shapes, files counted
- [x] Browser comparison, loading time, frame rate, re-draw count
- [x] Guide, architecture, common mistakes, log and index fragments; `manager test`; commit

## Results

**What one new feature touches.** Two past features were taken out and put back, in scratch copies of the old shape and the new. The
feature's own new files, its tests and its docs are left out: they are the same both ways.

| Feature | Shape | Shared files | Places in `FootstepsViz.tsx` | The rest |
|---|---|---|---|---|
| Who they knew (`013145b`: a layer and a card block) | old | 6 | 5 | `CardColumn.tsx`, 4 flag files |
| | new | 7 | **0** | `mapLayers.ts`, `mapState/useCard.ts`, `CardColumn.tsx`, 4 flag files |
| Sound (`0470c44`: a control) | old | 7 | 5 | `usePageFlags.ts`, `aliveLazy.ts`, 4 flag files |
| | new | 8 | **0** | `mapControls.tsx`, `mapState/usePage.ts`, `usePageFlags.ts`, `aliveLazy.ts`, 4 flag files |

The count of files goes **up by one** each time: the five places in one file are now a row in a list and a field in a part. What improves is
which files they are: two features now meet only if both add a row to the same list or a field to the same part. Four of the shared files
are the flag's, which is task 0034's to bring down.

`FootstepsViz.tsx` went from 425 lines to 67, and `CardColumn.tsx` from 159 to 136.

**The same pictures.** Old and new build, 20 views of the made-up world from the globe to street level, 50,000 BCE to 1900 CE: 351 layers, with
every input and every pixel the same (`map-layers.mjs --made-up`). The person card and every control panel, at desktop and phone size: every
pixel the same. The wiring test was recorded on the old file and passes unchanged on the new one.

The first run of that comparison proved little: its made-up people were all in the Gulf of Guinea, where no view looks. They now live from
the Sahel to Scandinavia. On a busy machine it could also take a stalled page for a settled one, so it now waits for frames.

**A leak, found and fixed.** The first version kept old map layers for good. The page had two small functions that used `map`; the build puts
the hooks' code inside the page's own function, so any callback a layer keeps (`onReady`) then held its whole render, ground layers and all.
After one visit to the close-up 43 vertex arrays were held where the old page held 17, and after ten 56 to 67. Pictures, tests and render counts
all passed; only `verify-close-up-visits.mjs` and a heap snapshot showed it. The list is now run by a plain loop in `mapLayers.ts`: 17 and
17, as before. `mapParts.test.ts` fails if a function made there uses `map` again.

**Speed.** Old and new build turn about on 16 cores that other jobs were overloading (load 30 to 80), so times are a guide only.

| | Old | New |
|---|---|---|
| Code for the first load | 484 kB | 485 kB |
| Re-draws: 90 steps of a pan / opening a panel / standing still | 90 / 2 / 0 | 90 / 2 / 0 |
| WebGL calls a frame, panning and zooming | 630 | 633 |
| Functions called a frame | 28,900 | 29,300 (1% more) |
| Page's own CPU time a frame, once settled, 6 pairs | 13.9 ms | 13.7 ms; the difference is 0.2 ms, give or take 0.6 |
| People first on screen, 13 pairs of loads | | median difference 0.1 s later, single pairs from 2.1 s sooner to 3.2 s later |
| Groups first on screen, same loads | | median difference 0.3 s sooner |
| CPU time until then, same loads | | median difference 0.02 s less |
| Earth first on screen, same loads | with the people | about a second sooner |

The counts do not depend on the load and say the work is the same to about 1%. The times show no slowdown but could hide a small one. The
Earth now gets a frame of its own before the people. Why the old page missed that frame was not found: running the firelight's hook last, as
the old file did, changes nothing.

**Not checked:** real data and a real graphics card, and frame rate and loading on a quiet machine.

**Accepted (Will, 28/12/2026):** the work is accepted as it is. The loading time that is not proven to be no slower, and the Earth
appearing one frame before the people, are accepted; they are not measured again and the code is not changed for them.
