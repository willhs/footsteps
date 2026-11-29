---
id: mobile
type: reference
purpose: "The site on a phone: what was checked (headless emulation, not a real phone), what was fixed, the sheet layout behind ?sheet=1, what still breaks, touch gestures, time to first people and frame rate, and how to re-run the check"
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
node scripts/verify-phone-layout.mjs --out /some/dir         # the sheet, touch explanations, North and Tilt; ~3 minutes
```

Five scenes: the opening world view (and the 3D globe), Rome 1000 BCE at zoom 9, the Nile 3000 BCE close-up at zoom 12, a person
card open at street zoom, and the time bar being scrubbed. The report lists panels, overlaps, targets under 44 px, what the
touch gestures do, and each scene's frame rate with the main thread's busy milliseconds a frame (`mainMsPerFrame`).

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

## The sheet layout (`?sheet=1`, off until Will has judged it)

Try it on a phone: <https://footsteps.willhs.me/?sheet=1&year=-1000&lat=41.9&lon=12.5&zoom=9> (or tick **Phone sheet layout**
in the Features menu).

| | As it is | With the sheet |
|---|---|---|
| Upright (390 x 844) | cards stacked over the time bar | one sheet over the time bar: **peek** (124 px), **half** (45% of the screen), **full** (to the top, over the year panel and controls). Tap or drag the handle. A card that opens raises it to half; closing it drops it to peek. An open card has 334 px to scroll in at half and 645 px at full, against 441 px as it is |
| On its side (844 x 390) | a card gets about 50 px; the legend tucks under the year panel | a side panel on the right, full height (a card gets about 356 px); the time bar and controls move beside it; nothing overlaps |

It applies on touch screens only, upright under 640 px wide or on its side under 500 px tall. Heights are CSS
(`app/globals.css`, "The phone sheet"), the steps between them `lib/phoneSheet.ts`, the wrapper `components/ui/PhoneSheet.tsx`.

**To judge:** the three heights (is peek too small to read the legend? is half too short, being less than a card gets today?); whether full should stop below the year; whether the side
panel should be on the right and whether it should fold away (it cannot yet). If kept, make it the default (`docs/ops/flags.md`).

## Without a mouse (on by default, touch screens only)

- **Explanations that were hover-only:** tap anything with a `title=` and it shows (`components/ui/TouchTitles.tsx`, one listener
  for the page): "modelled", "estimated", the sea level, the source notes, the fact-icon rows, the time-of-day dial. The notes
  with a dotted underline (`.ov-tip`) are the ones worth tapping. Buttons do their job instead. The dial explains itself when
  touched, and a touch also turns it, as before.
- **Features menu:** **What are these?** writes each feature's description under it.
- **Camera:** the controls gain **N ↑** while the map is turned, **Tilt** over the close-up (55°) and **Flat** while tilted
  (`lib/touchCamera.ts`). Without the sheet they are put away while a card is open, which starts below the controls and needs
  the height.

## What overlaps

- Upright (390 and 320 px wide): nothing, in the five scenes. The Features menu, when open, lies over the year panel and cards.
- On its side (844 x 390): without `?sheet=1`, the legend and settlement note still tuck under the year panel and a card has about
  50 px. With it, nothing.

## Still needs hover

- The time bar's year preview under the cursor (dragging shows the year, so little is lost).
- The portrait's and the controls' button tooltips (a tap does the button's job; their labels say what they are).

## What needs two fingers

| Gesture | Does |
|---|---|
| One finger drag | pans |
| Pinch | zooms in and out. The **only** way to zoom: a double tap did not zoom in emulation |
| Two-finger twist | turns the map; **N ↑** in the controls turns it back |
| Two-finger swipe up | nothing useful; **Tilt** in the controls tilts the close-up |

## Time to first people and frame rate

One run (2026-11-29, load average 21 on 18 cores; a blank page read 94 fps). Times and rates move two to three times with the
machine's load, so compare only runs taken together.

| Scene | First people | Groups drawn | Frames a second | Main thread, ms a frame |
|---|---|---|---|---|
| World view | 6.4 s | 18.7 s | 48 (3D globe 98) | 18 |
| Rome, zoom 9 | 4.6 s | 12.0 s | 76 | 12 |
| Nile close-up, zoom 12 | 12.5 s | 20.0 s | 24 | 41 |
| Person card | 6.8 s | 24.3 s | 20 (card open 31) | 46 |
| Time bar | 12.6 s | 28.3 s | 43 (**while dragging 3.4**; two reruns 8) | 15 |

### The "12 fps" was the harness (2026-11-29, Steady `9d8504a2`)

The first phone check read 12-15 fps in every scene. That was Playwright's headless shell, not the app: on this Mac it gave a
**blank page** 21-28 fps, desktop or phone size, whatever the load. Full Chromium's headless mode gave the same blank page
88-99. `phone-check.mjs` now uses that, reads a blank page first and warns when it is under 50 fps. (`terrain-bench.md`
"Headless fps" had already seen the same thing.) The earlier table is in git history; its frame rates mean nothing.

What the working check shows, CPU 4x slower, variants interleaved in one page:

- **The close-up is the slow part**, and it is JavaScript: the main thread is 95%+ busy in the Nile and street scenes,
  mostly deck.gl setting uniforms and buffers for each draw. The same Nile view ran at about 110 fps with the CPU not slowed.
- **Pixel ratio** (3, 2, 1.5, 1), the panels' blur, and hiding the panels made no consistent difference on this Mac's GPU, also
  with the frame limit off. A phone's GPU is far weaker, so this says nothing about a phone: see below.
- **No one layer family is the costly one.** Hiding trees, smoke, meshes, paths, people or tags one at a time gave no clear
  winner (a few ms at most, inside the noise).
- **Redrawing is the cost**: with the redraw loop off the Nile's main thread fell from 97% busy to 20%. In the default view
  something always moves (fires, people, smoke, trees, water), so there is no still moment to skip.

So no lighter default view was built: nothing is turned off or drawn smaller until a real phone shows it is needed.

### Read it on a real phone

Turn Low Power Mode off (an iPhone halves the rate with it on). Open each link, wait for the groups, read the box mid-screen:

1. <https://footsteps.willhs.me/?fps=1> (world view)
2. <https://footsteps.willhs.me/?year=-3000&lat=25.7&lon=32.6&zoom=12&fps=1> (Nile close-up)
3. <https://footsteps.willhs.me/?year=-3000&lat=25.7&lon=32.6&zoom=12&fps=1&dpr=2> (the same, drawn at 2x)

Then drag the time bar and watch the number. What the readings decide:

| Reading | Next step |
|---|---|
| 1 and 2 are 30 fps or more | nothing to do for the standing view |
| 3 is clearly faster than 2 | cap the pixel ratio at 2 on touch screens (`pixelRatio` in `DeckGLView`) |
| 2 and 3 are both low and alike | it is JavaScript: fewer draws in the close-up, or redraw every other frame |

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
The table above counts `groupsMs`.

## Open

- A real phone: Will to try it, and read the frame rate ("Read it on a real phone"; Steady `9d8504a2`).
- Will to judge the sheet layout (above), then make it the default or drop it.
- Dragging the time bar is slow (3-8 fps in emulation); the cause has not been looked at.
- The groups of a view still wait for both years either side to be read and decoded, several seconds before any is built.
- The whole map's groups still take as long to build as before; the counter of what is drawn waits for them.
- The 3D globe draws no Earth, on desktop too, so not a phone fault (Steady `d9d16cc8`).
- "Imagine their day" and the atlas rows were not checked: the local server has no `/api/`.
