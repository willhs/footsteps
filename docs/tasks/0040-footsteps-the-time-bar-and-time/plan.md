---
id: plan-0040
type: spec
purpose: "One idea of time for the two time bars: where they disagreed, what was chosen and what was checked"
tags: [ui, time, footsteps-web]
related: ["./task.md", "../0004-simpler-elegant-time-bar/task.md"]
created: 2026-12-27
updated: 2026-12-27
---

# One idea of time: findings and choices

`TimeNavigator.tsx` is the old bar behind `?bar=old`; `TimeBar.tsx` is the one people see. Both stay (whether to delete
the old one is task 0004's open question).

## The shared model

- A time is a continuous year from 100,000 BCE to 2025, negative for BCE. Labels round it.
- `footsteps-web/lib/timeScale.ts`: position and year (one `logScale`, offset 400 for the bar and 30 for the old overview,
  so neither moves on screen), moment snapping, presses, key moves, what the slider tells a screen reader, typed years, drags.
- `footsteps-web/lib/time.ts`: the year's words (`calendarLabel`, `yearLabel`, `agoLabel`, `spokenTime`), used beyond the bars.

## Where they disagreed, or were wrong

| What | Before | Now |
| --- | --- | --- |
| Year 0 | "0 CE" on the bar's readout, "1 CE" on the old bar's ticks | "1 CE" everywhere. It stays numeric 0, a HYDE data year |
| Screen reader | "12,345 BCE" while the screen said "12,300 BCE"; old bar never said "modelled" | the screen's year, both bars |
| Hover label on the bar | to the year in modelled time | to the hundred, as a click there reads |
| "1 years ago" | both | "1 year ago" |
| Snapping to a moment | mouse 7 px / touch 11 px on the bar, 9 px for both on the old one | 7 / 11 on both |
| Moment note | old bar kept it after the time had moved on | it belongs to the year, on both |
| Keys | old bar ignored Up, Down, PageUp, PageDown; arrows landed on fractions of a year | the same keys, round years (its step still follows its zoom) |
| Alt, Ctrl, Cmd with a key | swallowed (Back, browser zoom) | left to the browser |
| Tap on a moment with a wobble | slid off the moment | held until the pointer moves 3 px (mouse) or 8 px (touch) |
| Marker beside the needle | pressing it did nothing | goes to it when the press is nearer the marker |
| Escape in the year field | went to the typed year | cancels |
| Leaving the year field for another control | focus pulled back to the slider | focus stays where it went |
| Second finger | took over the drag | ignored |
| Right click on the old bar | jumped | ignored |
| Old bar zoomed out at today | detail window box vanished (`NaN`) | drawn |

Already right: dragging past either end, holding an arrow key.

## Look

No style or layout change. Before and after screenshots at 390 and 1440 wide differ only where a row above says the words
change: year 0, the hover label, and the old bar opened on a moment's year (it now shows the note).

## Not fixed here

- At 390 wide a moment's name is cut to "To…" between its arrows. Fixing it changes the layout.
- Swipe up and down with VoiceOver or TalkBack on a `div` slider sends no key, so it may not move the time. Not tried:
  it needs a real phone.

## Checks

`lib/timeScale.position.test.ts` (every year to a position and back, on both scales), `components/ui/TimeBar.controls.test.tsx`,
`components/ui/TimeNavigator.test.tsx`. Both bars were also driven by touch, mouse and keyboard in headless Chromium at
390 and 1440 wide, against builds from before and after.
