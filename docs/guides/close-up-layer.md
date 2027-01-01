---
id: guide-close-up-layer
type: guide
purpose: "How to add a layer to the close-up 3D ground: one good example, the steps, and the check that fails on each miss"
---

# Adding a close-up layer

**Copy this:** [`herdFeature.ts`](../../footsteps-web/components/footsteps/layers/close3d/herdFeature.ts). It is small, stands each
animal once per tile, asks the year's world what is dry, fades in by zoom and lights like the ground.

| Step | Where | If you miss it |
|---|---|---|
| Write `<name>Feature.ts` returning a `TileFeature`, and add it to the list (list order is draw order) | `layers/close3d/features.ts` | nothing draws |
| Add its flag, on by default once finished | a row in `lib/flagRegistry.js` with `record: 'closeUp'`, then its rule in `closeUpRules` (`lib/closeUp.ts`) | `lib/flags.test.ts` ([flags](../ops/flags.md)) |
| Say when it is on screen (zoom, year, settlement model), and name it in the close-up label from that answer | `CloseUpRules` in `lib/closeUp.ts`, then `lib/close3dNote.ts` | `lib/guards/closeUpNote.test.tsx` |
| Stand nothing in sea, lakes, ice or a drawn river: ask `ctx.world.wet` and `ctx.world.banks`; what belongs to a household asks `stands` | your `build`, `layers/households.ts` | `lib/guards/dryGround.test.ts`, `lib/riverPlacement.test.ts` |
| Load its code or file on demand (`import()` or `prepare`) | the feature, or a hook in `components/footsteps/hooks/` | `lib/guards/firstLoad.test.ts` (add the module to `LAZY`) |
| Draw a flat image on the map with `ViewBitmapLayer`, not `BitmapLayer` (it vanishes on the globe) | `layers/ViewBitmapLayer.ts` | `pnpm lint` |
| Say how it sits against the ground by name (`SOLID`, `DRAPED`, `OVER_ALL` ...), never with depth settings of its own | `layers/stacking.ts` | `pnpm lint`, `closeUpDepth.test.ts` |

Paths are under `footsteps-web/` (`layers/` is `components/footsteps/layers/`). All checks: `pnpm --dir footsteps-web test lib/guards`
and `pnpm --dir footsteps-web exec tsc --noEmit` (a new option in `CloseUpFeatureOptions` is a type error in `dryGround.test.ts`
until it is classed as standing or not).

What is drawn and why: [close-up-scene](../ops/close-up-scene.md).
