---
title: "Report: a shared link always opens the same view"
type: report
date: 2026-12-31
---

# A shared link always opens the same view

The contract (what a link carries, how finely, what broken and old links open) is in
[shared links](../../ops/shared-links.md). This is what was found and what was decided.

## What was wrong

The address only held what a link arrived with. Moving the map or the time bar never changed it, so a link copied from the
address bar opened the starting view, not the one on screen. Tried on the build before this change:

| Link | Opened |
|---|---|
| `?lat=200&lon=10&zoom=5`, `?lat=10&lon=540&zoom=1000` | the "Rendering Error" screen |
| `?dpr=0.0001`, `?utc=1e300` | a blank or black map |
| `?year=` | 1 CE, not the usual opening year |

## What it does now

- `lib/address.ts` is the only code that reads or writes the address, and a guard test keeps it that way.
- Once the view rests, its place, zoom, year, hour and globe are written over the current history entry. Moving adds no
  entry; Back and Forward step between the addresses opened.
- Each bad value falls back on its own, so the rest of the link still works.
- The sun comes with the link. Panning never moves the time-of-day sun, so after crossing the equator the view's latitude no
  longer says whose day it is on; the link then adds `sun=north` or `sun=south`. Review found this: the first version opened
  day where the sender saw night.
- "Back to the map" on `/about` and "Return home" on the not-found page load the map as a new page. Review found this: they
  drew the map again inside the app, from the first load's reading of the address, so Back then Forward showed the opening view
  under the address of the view left.
- A link stays as sent until the visitor acts. The browser check showed why: near a pole, or zoomed right out, the map moves
  the view on load to fit the screen, and the first version wrote that over the sender's link.

## One behaviour change to judge

A link that names a view no longer picks up the reader's saved "What to draw" choices or saved globe. Before, two people
could open one link and see different drawings. The saved choices still apply to the plain address. If readers' own choices
should win instead, it is one condition in `applyFlagChoices` and `readGlobe` (`lib/address.ts`).

## Pictures

Sent (left) and opened in a fresh browser (right), after a drag, a zoom and a new year, at desktop and phone size:

![The view sent and the view opened, desktop above, phone below](round-trip.webp)

`?lat=200&lon=10&zoom=5` before (left) and now (right). It opens the nearest latitude the map has, far to the north, where
the app says nobody is there and how to find people:

![An error screen before, a map now](broken-link.webp)

Both are the built app on the made-up test world (`scripts/made-up-world.mjs`), so they show no real population.

## Checked

- `lib/sharedLinks.test.ts`: round trips of generated views over every zoom band, both sides of year zero, the date line, the
  poles and each flag; every link written in `docs/`; link shapes from scripts and git history; broken input.
- `pnpm check:browser --only shared-links --build`, at desktop and phone size: the address follows a drag, a zoom and a new
  year without reloading the page or replacing the map; a fresh browser opens the same picture; Back and Forward, also after
  coming from `/about`; broken links.
- First load: 486.7 KiB of gzipped JavaScript, from 492.1 (budget 495). The page's HTML is under 0.1 KiB bigger (its head
  script reads the year and zoom as the app does). Leaving the flag registry's notes out of the build pays for the new code,
  and dropping `next/link` takes off a few KiB more. Load time was not measured.

## Not done

A link does not carry the tilt or turn from a right-drag or two fingers: it opens straight down, north up.
