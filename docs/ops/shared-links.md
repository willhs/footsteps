---
id: ops-shared-links
datasets: []
type: ops
purpose: "What a shared link carries and how finely, what old and broken links open, how the address follows the map and history, and how it is checked"
updated: 2026-12-31
---

# Shared links

A link opens the view it was copied from. `footsteps-web/lib/address.ts` is the one module that reads and writes the address;
`lib/guards/oneAddress.test.ts` fails on any other code that touches `window.location` or `history`. Switches are parsed from the
query string by `lib/flags.ts` ([flags](flags.md)).

## What a link carries

| Parameter | What | Written to | Range |
|---|---|---|---|
| `year` | the time bar, negative = BCE | a whole year | 100,000 BCE to 2025 |
| `lat`, `lon` (also `lng`) | the centre | 5 decimals, about a metre | ±85, ±180 |
| `zoom` (also `z`) | how close | 3 decimals | 0.5 to 20 |
| `hour` | the local sun hour at the centre | 2 decimals (36 s) | 0 to 24; left out at 10.5 |
| `sun` | `north` or `south`: the hemisphere whose day the sun is on (22 April or 25 October, at the link's hour) | | left out when it is the latitude's own |
| `globe` | `1` = the 3D globe | | left out on the flat map |
| switches, `mode` | [flags](flags.md) | only when not the default | |

A value opens within half its last decimal. One exception: zoomed further out than 2, the map's east-west limit is 90 degrees for
each level of zoom, so a view held against that edge can shift by up to 0.045 degrees when its zoom is rounded.

**Not carried:** the tilt and turn from a right-drag or two fingers (a link opens straight down, north up), what is clicked or
open, and the screen's size: a phone shows the same centre and zoom with less around it.

**What a screen cannot show:** the flat map never shows past a pole, so near a pole, or zoomed right out, it holds the centre
or zoom to what fits the screen's height (`?lat=85&zoom=3` opens at about 80.9° on an 800 px screen). The address keeps the
link as sent until the visitor acts.

## When the address is written

- Once the view has rested for 0.4 s (`ADDRESS_SETTLE_MS`), it is written over the current history entry. Moving the map or the
  time bar never adds an entry.
- Nothing is written until the visitor presses, scrolls or types, so a visit that only looks keeps the address it came with,
  old spellings and all. The exception is a remembered globe on the plain address: `globe=1` and the view are written at
  once, so the link copied from it opens the globe.
- A switch changed in "What to draw" is written at once. "Reload to apply" loads the new address as a new entry.

So **Back and Forward** step between the addresses opened (a link followed, an address typed, a reload from the menu), each as it
was left. They never step through camera moves.

**The map is only reached by loading a page.** It reads the address once a load (`lib/flags.ts`), so "Back to the map" on
`/about` and "Return home" on the not-found page are plain links, not `next/link`: a navigation inside the app would draw the
map from the first load's reading, and Forward would show another view than the address says. `lib/guards/oneAddress.test.ts`
fails on `next/link`, `next/router` and `next/navigation`.

## Saved choices

"What to draw" choices and the globe are remembered in each browser. They apply to the plain address (and to one with only
switches, such as `?herds=1`). **A link that names a view** (any of `year`, `lat`, `lon`, `lng`, `zoom`, `z`, `hour`, `sun`, `globe`)
gets none of them: it opens as written, so two people see the same thing. The saved choices are kept for the next plain visit.

## Broken links

Nothing in an address is an error. Each parameter falls back on its own:

| Given | Opens |
|---|---|
| missing, blank, text, `NaN`, `Infinity` | that parameter's default: 1000 BCE, 30° N 62° E, zoom 2.4 (1.8 on a narrow screen), 10:30, flat |
| out of range | the nearest end; a longitude past ±180 wraps round the world; `hour=25` is 1:00 |
| a key twice | the first |
| an unknown key, or a switch since removed | ignored; the rest of the link opens as usual |
| a switch with another value | off switches stay on unless exactly `0`; opt-ins stay off unless exactly `1` |
| `mode` other than `units`, `grid` | the zoom-chosen look |
| `utc`, `warp` that are no number (`warp` also 0 or less) | ignored; `warp` is held to 86,400 and `dpr` to 0.5 to 4 |

## Old links

Every link in `docs/` is checked to open at the place, year and zoom it says (`lib/sharedLinks.test.ts`, which also lists the
shapes from scripts and git history). What differs from when they were written:

- `?mode=dots` (the Dots view, retired 2026-12) opens the zoom-chosen look.
- Removed switches (`settlements`, `sites`, `explain`, `tilt`, `plants`, `figures`, `seasons`, `evidence`, `tour`, `chart`) are
  ignored: the same place and year, with today's drawing.
- A blank value (`?year=`, `?lat=`) used to mean 0; it now means the default.
- A link to a view no longer picks up the reader's saved switches or globe.

The place and year are kept, but what is drawn there is today's model: a group can have moved since a link was made
(`pnpm check:links` keeps the close-up links in [close-up-alive](close-up-alive.md) aimed at people; it reads the live site's data).

## Checking it

- `pnpm test`: `lib/sharedLinks.test.ts` (round trips over every zoom band, both sides of year zero, the date line, the poles
  and each flag; old and broken links), `components/footsteps/hooks/useSharedAddress.test.ts` (writes and history).
- `pnpm check:browser --only shared-links --build`: phone and desktop sizes in a real browser, on a made-up world, so it needs
  no data and runs on a CPU. It compares the picture sent with the picture opened.
