---
id: design-hud
type: design
purpose: "What each part of the on-screen display is for (time bar, place card, controls, How we know this, phone sheet), and the rules for adding to it"
updated: 2026-12-26
---

# The on-screen display

Everything drawn over the map. Will picked this layout on 2026-12-25 from two candidates for each of six problems (the first of each
unless noted). It replaced a counter panel, a legend, a settlements note, an estimate panel and a 26-switch features list.

| Part | Says | Code |
|---|---|---|
| **Time bar** (bottom) | The one place for the year, the people alive, the sea level and "modelled". On a marked moment its name and one line sit at the right of the same row, with arrows to the moments either side | `components/ui/TimeBar.tsx`, `TimeReadout.tsx`, `lib/moments.ts` |
| **Card** (bottom left) | One card at a time. Hovering land shows the place card; a click keeps the same card open and adds the group clicked, the nearest dated site and a link to how we know. A click on a person opens the person card | Which card: `cardColumn.ts`, drawn by `overlays/CardColumn.tsx`. The cards: `overlays/PlaceCard.tsx`, `PersonPanel.tsx`, `hooks/usePlaceFacts.ts`, words in `lib/hoverCard.ts` |
| **Controls** (top right) | Four icons: globe or map, time of day, what to draw, how we know this. One panel open at a time. On a phone, one button whose panel holds all four | Which: `mapControls.tsx`. Layout: `components/ui/MapControls.tsx`, `WhatToDraw.tsx` |
| **How we know this** (the `?`) | Measured, modelled, imagined: one line each about what is on screen, more on request, then the sources for the spot and year | `overlays/HowWeKnow.tsx`, words in `lib/howWeKnow.ts` and `lib/estimatePanel.ts` |
| **Other humans key** | Names the purple marks, only while some are on screen | `overlays/OtherHumansKey.tsx`, `hooks/useOtherHumansInView.ts` |

## Rules

- **What the column shows is decided in `components/footsteps/cardColumn.ts`.** A new card, or a new "not while ...", goes there; no other
  file draws a card (`lib/guards/cardColumn.test.ts`).
- **A new button or panel is a row of `components/footsteps/mapControls.tsx`** ([guide](../guides/map-part.md)).
- **Say each fact once.** The year and the head count are on the time bar only.
- **One rule words a number** (`lib/estimate.ts`): no component rounds or hedges its own ([numbers-shown.md](numbers-shown.md)).
- **No legend.** Icons on the map should explain themselves, and pointing at a mark names it. Show a key only for something that is on
  screen now and cannot explain itself (Will, 2026-12-25).
- **A click never loses what hovering showed.** The open card is the hover card plus more.
- **One line a fact:** an icon, a few words, a quieter detail. How it is known is the line's hover text (a tap on a touch screen).
- **Caveats go behind the `?`**, not on the map or in a new note. A new layer adds a line to `lib/howWeKnow.ts`, for only as long as it is drawn.
- **Nothing pushes.** A note that comes and goes takes room already kept for it, so the panels stay still.
- **Panels fit or scroll**, with their Close always in view. Escape closes the open panel, then the card.

## On a phone

The time bar leads with the calendar year and drops "years ago" and the sea level. A tapped place opens as a short sheet with its title and
first facts, the picture last; a person opens at half height ([mobile.md](../ops/mobile.md)).

## Checking it

`main` view waits and test ids are in `scripts/visual-lib.mjs` (`data-marks`, `data-look` on the map say when the groups are in).
`pnpm check:browser --only first-visit,phone-layout` drives the display in a browser ([browser checks](../ops/browser-checks.md)).
