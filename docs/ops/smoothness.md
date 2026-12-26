---
id: smoothness
datasets: []
type: reference
purpose: "The optional smoothness tests (pnpm smooth): zooming in and dragging the time bar, what counts as rough, how to run and read them, where the limits come from"
updated: 2026-12-25
related: ["visual-regression.md", "terrain-bench.md"]
---

# Smoothness tests

`pnpm smooth` (in `footsteps-web/`) uses the map as a person does, zooming in with the wheel and dragging the time bar, and measures what
jars: the map changing colour suddenly, ground going dark and coming back, and stutter. There is no baseline to keep and no model judging
pictures: the limits are the same everywhere. It is optional. Run it after a change to the ground, the sea, tile loading or time transitions.

## Run

```bash
pnpm smooth --build                                  # build, then every journey (about 11 minutes on Will's Mac)
pnpm smooth --base https://pr-123.footsteps.pages.dev   # a preview or the live site
pnpm smooth --journeys zoom-aegean,time-north-sea    # some journeys (JOURNEYS in scripts/smoothness-lib.mjs)
pnpm smooth --parts steps                            # only the still pictures
CHROMIUM=/path/to/chromium pnpm smooth --parts steps --software   # no GPU (a cloud container): slow, a few minutes a journey
```

It runs headless, so it does not take focus. It exits 1 when a journey fails. `smooth-out/` (not in git) holds `report.md`, `results.json`
and a strip of small pictures for each finding, to see what a number means. Run the live part with nothing else heavy running.

## The two parts

| part | what it does | what it finds |
|---|---|---|
| `steps` | stops every quarter zoom, or every 1/24 of the drag, lets the map finish, and compares neighbours | looks that do not agree with each other, on any machine |
| `live` | keeps moving and keeps the frames drawn | sudden changes, dark patches while tiles load, hitches |

Data served from the machine itself arrives 250 ms late in both, as over a slow connection, so what shows while tiles load is seen. Files
missing from the checkout come from the live site, once (`smooth-cache/`).

## What counts as rough

Each frame is copied small as deck.gl draws it (the map alone, no panels) with its camera, and averaged into cells of 32 x 32 screen
pixels. Cells are compared where the **ground** is the same, not the screen, so the movement of a zoom is not a change. A cell has changed
only when its colour is outside the range of the cells that were around it, so coasts and fires do not count.

| finding | rule |
|---|---|
| changed colour suddenly | Delta E 8 or more within 100 ms |
| went dark / flashed light and came back | 6 L* or more darker (lighter) than both before and after, within 2.5 s and one zoom level |
| a step between still pictures | Delta E 8 or more between neighbours |
| hitches | no new frame for 67 ms. Over 5% of the time is noted, over 15% fails |

The first three need 15% of the map. All are in `LIMITS`; `lib/smoothness.test.ts` pins the rules on made-up frames, in CI.

## Where the limits come from

A Delta E of about 2.3 is just noticeable; 8 is plain. A sea going from night black to day blue is about 60, so spread evenly over two
zoom levels it passes and in one step it fails. Without the neighbour range, 15-26% of the map "changed" at every step of zoom 2-5 just
from coasts and fires moving between cells; with it, none did.

First results, 2026-12-25, commit 20d9432 (app code of 415b7f7), headless on an M5 Pro:

- **Still pictures:** the sea jumps from near-black to blue between zoom 7.25 and 7.5 (Aegean, Atlantic, Java Sea) and to a blotchy colour
  between 10.25 and 10.5 (Aegean, Atlantic). The Nile and all three drags pass.
- **Live:** all four zooms fail, in two runs, at the same zooms. Besides the jump at 7.5, much of the sea goes dark for a frame or two near
  zooms 8.6, 9.6 and 10.7.
- **Drags:** no colour faults in either run. The North Sea and the Nile close in lose 7-11% of the time to hitches of up to 176 ms (noted).

Between two runs the zooms at which things happen agree within about 0.3, but the shares move (94% and 57% for one of them) and a finding near a limit can come
and go. Compare what is found, not the exact shares.

With the sea fix (PR 217) every colour finding went, in five runs of the zooms. **Hitches need care:** on a busier Mac the Nile lost 17-19%
of the time, but old and new builds run in turn both lost 4-9%. Before blaming a change for stutter, run both builds in turn, three times each.

## Limits

- The drags have not been tried on a build with a known fault; only the made-up frames show that they would catch one.
- It cannot see a wrong picture that is steady: a coast that is black at every zoom passes. `pnpm visual` is for that.
- Small things (a label, one flickering hut) are below its cell size.
- Not in CI: the runner has no GPU, and the live part means nothing without one.
