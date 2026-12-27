---
id: zoom-to-a-camp
datasets: [hyde]
type: reference
purpose: "Use case: zoom from one far-out dot down to the people of that settlement. What must hold at every zoom, how it is done, how to check it"
updated: 2026-12-27
related: ["settlements.md", "close-up-scene.md", "smoothness.md"]
---

# Use case: zoom from a dot to its camp

> "When I zoom in, I can easily zoom in on a particular human settlement from the top. I shouldn't have to hunt around when I get close."
> (Will, 2026-12-27)

A person sees the world lit by fires, points at one, and turns the wheel until they stand over the people who live there.

## What must hold

1. **The dot is a place.** The fire you point at leads to a settlement that stays in the same place: no swap for other dots nearby.
2. **It stays put on screen.** Pointing near it is enough, with no correcting by hand on the way down.
3. **It can be seen at every zoom**, whatever the ground's colour.
4. **There is someone at the end.** The zoom ends over people, not "no one in this view".

## How it is done

| Rule | How | Code (`footsteps-web/`) |
|---|---|---|
| A fire has a group | Fires and groups were two separate random draws, so most ice age fires stood in cells with no group. They now share one draw per cell: a cell with a fire has a group | `lib/fires.ts` `cellDraw` |
| The fire goes to its group | Each fire is paired with a group of its cell and slides onto it over zoom 4.8 to 5.6, a few pixels. That group is always drawn, while the others are still thinned | `layers/fireToGroup.ts`, `hooks/unitMorph.ts` `getCrowd` |
| No late jump to the river | A camp by a river slides to its bank over zoom 7 to 9, instead of jumping up to 1.5 km when the people appear at 11.5 | `hooks/useSited.ts` |
| Near is enough | A pointer a few pixels off is thousands of pixels off ten zooms later. Zooming in (wheel, double-click, pinch) within 24 px of a mark keeps that mark still on screen, until zoom 14 | `lib/zoomMarks.ts`, `lib/groundController.ts` |
| Clear on any ground | The marks a fire leads to keep a solid core and full strength through zoom 5.6 to 7.5; from zoom 7 every mark also darkens the ground round it a little. A village stays one house until its homes are big enough to read | `layers/MorphScatterplotLayer.ts`, `layers/unitMorphVertex.ts` |

The 24 px reach and the look of the marks are drawing choices, not data. Where people live, and how many, is unchanged.

## Check it

```bash
pnpm build
node scripts/verify-zoom-to-camp.mjs <out-dir>                                         # about a minute a place
CHROMIUM=/path/to/chromium node scripts/verify-zoom-to-camp.mjs <out-dir> --software   # no GPU
```

It points 9 px beside a fire at zoom 4, turns the wheel to zoom 14 without moving the mouse, and stops 15 times. It does this in five places
with pale, speckled and dark ground. A place passes when a mark is always within 40 px of the pointer, up to zoom 10.5 the mark is at least
25 (of 255) lighter than the ground round it, and people stand there at the end. It saves a strip of pictures for each place. Not in CI.

On 2026-12-27 all five places passed. The build before passed none of the four tried (Queensland was not run): marks drifted 50 to 100 px
by zoom 6 to 11, then out of view.

## Limits

- A zoom that starts far from any mark still goes to the ground under the pointer, and can end on empty land. That is true of the past.
- In crowded country (the Nile) neighbouring fires are a few pixels apart, so far out you pick a neighbourhood, and the nearest mark wins.
- Below about zoom 4 only a share of the fires is drawn. Those that appear later do not move the ones already there.
- Other kinds of human (lavender) are drawn apart and are not covered by this check.
