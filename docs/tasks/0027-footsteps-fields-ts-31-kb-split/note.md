---
id: note-task-0027
type: note
purpose: "Task 0027 result: who owns each field rule after the split of fields.ts, lines before and after, what was checked and what could not be"
tags: [fields, close-up, refactor]
---

# fields.ts split: result (26 December 2026)

## One owner per rule

All in `footsteps-web/components/footsteps/layers/`.

| Rule | Owner |
|---|---|
| Where land goes and how much: who farms, farmed area and radius, the split between neighbours, gardens' places, the corral's place, which places are joined | `fields.ts` |
| Shape: field blocks and strips, swidden clearings, rings, rectangles, tracks, lanes, the patch types | `fieldShapes.ts` |
| What grows, and every colour | `fieldCrops.ts` |
| Draping on the ground (unchanged) | `fieldsDrape.ts` |

## Lines

| File | Before | After |
|---|---|---|
| `fields.ts` | 551 (31.6 KB) | 215 (13.8 KB) |
| `fieldShapes.ts` | | 197 (11.6 KB) |
| `fieldCrops.ts` | | 95 (4.6 KB) |
| The three together | 551 | 507 |
| `hooks/useLand.ts` | 137 | 128 |
| `herds.ts`, `households.ts`, `lib/rng.ts` | 355 | 363 |
| **All source touched by the split** | **1,043** | **998** |

Tests and checks are not in the table: `fields.pin.test.ts` is new (the pin), the `waterHere` test is gone with its code.

## What was deleted

- The fresh-water reading (`waterHere`, `WaterWindow`, `water` on each group, and the water image in `useLand`). The tracks to water were
  dropped on 28 November, so it only fed the cache key. `useLand` no longer asks for `water_distance.webp` (the grid worker still does).
- A second copy of the integer hash (now `hash32` in `lib/rng.ts`), a second `MEAN_HOUSEHOLD` (now in `households.ts`), a second
  metres-per-degree, and the unused `LandKind` type.

## Check added

`lib/guards/firstLoad.test.ts` lists the fields code by prefix (`layers/field*`), so a new part of it cannot be imported into the first
chunk unnoticed. Planted: `node footsteps-web/scripts/prove-guards.mjs first-load-fields-part`. `fields.ts` also left the `fileSize` known
list, so the 25 KB limit now holds for it.

## Checked

- Old and new generator side by side on 400 random views: 467,113 patches exactly equal, all nine kinds, 16 fan towns.
- Old and new `useLand` on one mocked view: 3,341 patches exactly equal.
- `next build` passes; first-load JavaScript 474.3 KiB of a 495 KiB budget.

## Could not be checked here

- **The picture itself.** There is no `data/` folder and no live site on the work machine, so no close-up was drawn with real data and no
  `scripts/fields-shots.mjs` screenshots were taken. "Nothing looks different" rests on the patch lists being equal and the draping code
  being unchanged but for one type import.

## Seen, not changed

`clearings` (`fieldShapes.ts`) sizes the number of swidden clearings on the strips' 20 % fallow, while `fieldCrops.ts` draws 33 % of them as
fallow, so less is planted than the area asks for. Changing it would change the picture.
