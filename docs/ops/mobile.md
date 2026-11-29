---
id: mobile
type: reference
purpose: "The site on a phone: what was checked (headless emulation, not a real phone), what was fixed, what still breaks, touch gestures, time to first people and frame rate, and how to re-run the check"
updated: 2026-11-29
---

# Phone

**Status: usable in emulation, not yet tried on a real phone.** Everything below comes from headless Chromium dressed as a phone
(390 x 844, 3x pixels, touch, CPU slowed 4x) on an Apple-silicon Mac. It is not a real phone: the GPU is the Mac's, the CPU
slowdown does not reach the web workers, the data came from localhost, and Safari on iOS was not tested at all.

## Check it again

```bash
cd footsteps-web
pnpm build && node scripts/phone-check.mjs --out /some/dir   # screenshots and report.json; ~4 minutes
pnpm visual --scenes phone-rome-1000bce-tap                  # the one phone scene held to a baseline
```

Five scenes: the opening world view (and the 3D globe), Rome 1000 BCE at zoom 9, the Nile 3000 BCE close-up at zoom 12, a person
card open at street zoom, and the time bar being scrubbed. The report lists panels, overlaps, targets under 44 px and what the
touch gestures do.

## Fixed (2026-11-29)

| What broke | Now |
|---|---|
| The year panel took up to 202 x 371 px (44% of the height); a tapped person's card got 272 px with 1,100 px scrolled away | On screens under 640 px wide or 500 px tall its source notes and counts fold behind **About this view**; the panel is about 150 px, the card about 440 px |
| The place card (habitat, climate, people, way of life, food, languages, picture, regional group) needed a hovering mouse | With no pointer that can hover, a tap shows it inside **What we know here** |
| Dwellings, and sites and bands of other humans, could not be read: their hover never fired on a tap | A tap shows the same card, in the same panel |
| 6 to 10 controls per screen under 44 px (view buttons 36 x 30, year label 53 x 20, ⓘ 24 x 24, ...) | None, on a touch screen (`@media (pointer: coarse)` in `app/globals.css`; `.ov-tap` for new controls) |
| A tap had to land within 8 px of a mark | 22 px for a finger |
| The opened "Settlements · modelled" note was taller than the space, hiding its Close button | It scrolls inside |
| "Click" and "Hover" wording; two lines still promising the removed group tint | "Tap" on touch; the tint wording is gone |

Desktop is unchanged: eight of the visual scenes gave identical pixels before and after (the other two now wait for groups).

## What overlaps

- Upright (390 and 320 px wide): nothing, in the five scenes. The Features menu, when open, lies over the year panel and cards.
- **On its side (844 x 390): still broken.** The legend and settlement note tuck under the year panel, and a card has about 100 px.

## Still needs hover, or cannot be done by touch

- Text that lives only in `title=` tooltips: what the source notes mean, the time bar's "modelled" / "estimated" explanations, the
  labels of the person card's icons, the time-of-day dial's help, the Features menu's descriptions.
- The time bar's year preview under the cursor (dragging shows the year, so little is lost).
- **Tilting the close-up** (right-drag only).

## What needs two fingers

| Gesture | Does |
|---|---|
| One finger drag | pans |
| Pinch | zooms in and out. The **only** way to zoom: a double tap did not zoom in emulation |
| Two-finger twist | turns the map; there is no button back to north |
| Two-finger swipe up | nothing useful (no tilt) |

## Time to first people and frame rate

One run with the fixes in. Take them as rough: the machine was busy, and runs before and after the fixes gave 1.5 to 14 s for
first people, 5.5 to 17 s for groups and 4 to 30 fps. Nothing in this change was meant to alter speed.

| Scene | First people | Groups drawn | Frames a second |
|---|---|---|---|
| World view | 2.3 s | 8.3 s | 12.5 (3D globe 11.9) |
| Rome, zoom 9 | 3.8 s | 9.9 s | 13.3 |
| Nile close-up, zoom 12 | 5.7 s | 5.7 s | 12.7 |
| Person card | 3.6 s | 9.0 s | 12.2 (card open 15) |
| Time bar | 3.8 s | 9.2 s | 12.7 (while scrubbing 17.5) |

With the CPU not slowed the frame rate barely moved (12 to 15), so it is not mainly the slowed CPU.

## Groups: the view first (2026-11-29, Steady `9f9b3431`)

The worker used to build every group on Earth (1.3-1.8 million, twice, for the two years either side) before any was drawn. It
now builds the cells in view first (`loadViewMorph`, `yearUnits(inputs, region)`), draws them, then builds the whole years. The
groups are the same ones either way (`viewUnits.test.ts`; `viewUnits.real.test.ts` on the shipped data).

One run each, same Mac, heavily loaded (load average 55-95 before, about 130 after), so compare the pairs, not the seconds:

| Scene | Groups on the map, before | after |
|---|---|---|
| Rome, zoom 9 | 77.0 s | 18.4 s |
| Nile close-up, zoom 12 | 71.4 s | 29.7 s (first people 28.1 s) |

The report's `groupsOnMapMs` is the mark `footsteps:first-groups`; `groupsMs` is still the whole map's counter.
The table above this section predates it and counts `groupsMs`.

## Open

- A real phone: Will to try it.
- A phone layout for the card stack, landscape included (Steady `0647727c`).
- A lighter default view on phones and weak GPUs (Steady `9d8504a2`).
- The groups of a view still wait for both years either side to be read and decoded, several seconds before any is built.
- The whole map's groups still take as long to build as before; the counter of what is drawn waits for them.
- The 3D globe draws no Earth, on desktop too, so not a phone fault (Steady `d9d16cc8`).
- "Imagine their day" and the atlas rows were not checked: the local server has no `/api/`.
