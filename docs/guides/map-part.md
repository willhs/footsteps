---
id: guide-map-part
type: guide
purpose: "Where to add a map layer, a control or panel, a card fact or a piece of shared state, without editing FootstepsViz.tsx, and the check that fails on a miss"
---

# Adding a layer, a control or shared state to the map

`FootstepsViz.tsx` puts lists together and names nothing in them. Do not edit it for a feature.

| To add | Where | Copy this |
|---|---|---|
| A layer on the map | a row of `mapLayers.ts`; the list's order is the draw order, bottom to top | `hearth smoke` |
| Something standing on the 3D ground | not here: a tile feature ([close-up layer](close-up-layer.md)) | |
| A button in the map controls | a row of `MAP_CONTROLS` in `mapControls.tsx` | `sound` |
| A panel behind an icon | a row of `MAP_PANELS` there, and its name in `PanelName`. On a phone it shows as a link in "Map options" | `how` |
| A card | `cardColumn.ts` decides, `overlays/CardColumn.tsx` draws ([the display](../design/hud.md)) | |
| One more fact on a card | read it from `map` in `CardColumn.tsx` | `knew` |
| Shared state | a field of the part it belongs to in `mapState/` | `soundChosen` |
| Anything else over the map | a row of `mapOverlays.tsx` | `frame rate` |

Paths are under `footsteps-web/components/footsteps/`. A flag is still `lib/flagRegistry.js`, `lib/pageFlags.ts` and `lib/flagChoices.ts`
([flags](../ops/flags.md)).

## What a row is given

`map`, a `MapState` (`mapState/useMapState.ts`): what the page knows this render, in parts worked out in this order.

| Part | Holds |
|---|---|
| `page` | the moment, the flags, the look, the open panel |
| `view` | camera, sun, close-up rules and ground, pointer |
| `opened` | the selection, who is followed |
| `people` | groups, people, other humans, firelight, names, loading |
| `scene` | the ground's layers, its light, wild herds |
| `card` | what the left column is about, what a click opens |
| `notes` | whose the counts are, why no one is here, what needs a word |

A part is given only the parts it reads, so its arguments say what it depends on. State that one layer or control alone needs stays in its own
file; it becomes a field only when something else reads it.

`useLayers` and the parts are hooks run in the map's one component: do not call them in a condition, and do not build a list at run time.

## Checks

- `lib/guards/mapParts.test.ts` fails when `FootstepsViz.tsx` imports anything new, when two rows of a list share a name, or when a function
  made in `FootstepsViz`, `useMapLayers` or `useMapState` uses `map`: a layer's callbacks would then keep every old layer in memory.
- `FootstepsViz.wiring.test.tsx` records what every hook and part is given, the layer order and the renders per action. A new row or field
  changes its snapshot: read the lines that changed, then update it (`pnpm --dir footsteps-web test FootstepsViz.wiring -u`).
- Nothing should have changed on screen? `node scripts/map-layers.mjs` compares two builds, with `--made-up` on a machine without data or a
  graphics card. For memory, `pnpm check:browser --only close-up-visits`.
- Which other browser checks your change needs: `pnpm check:browser --list` ([browser checks](../ops/browser-checks.md)).
