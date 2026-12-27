---
id: findings-0031
type: research
purpose: "How a change of year becomes a change of picture in the people grid, who decides each step, which bugs came back, and what the one-owner reshape measured"
tags: [grid, workers, loading]
related: ["./task.md", "./plan.md"]
---

# The map grid: from 'the year changed' to 'the picture changed'

## The path

| Step | What is decided | Who decides |
|---|---|---|
| 1. The year changes | the year asked for, and the count sent again | `hooks/useYearGrid.ts` |
| | the pair of data years either side, and which pair is next | `hooks/useUnitMorph.ts` (`bracket`, `neighbourPair`) |
| | which years the fires need | `hooks/usePresenceLayers.ts` |
| 2. Is it here already? | the last 5 years, the last 4 pairs, a year's cells already in hand | `hooks/gridLoader.ts` |
| 3. Who is asked | what is drawn first: the `quick` worker. Whole years: the `wholeYears` worker | `hooks/gridLoader.ts` |
| 4. When it is sent | builds wait for the first fires or the first view; groups wait for the first people | `hooks/gridLoader.ts` (two gates) |
| 5. Asked once, answered once | joining a question that waits, matching the answer, a worker that dies | `hooks/gridLane.ts` |
| 6. In the worker | each year read and built once however many want it | `hooks/gridWorker.ts` |
| | what is fetched, and which missing file is survived | `hooks/gridData.ts` `readYearGrid` |
| | the corrections, then the groups | `correctWorld.ts`, `settlementUnits.ts` |
| 7. Is the answer still wanted? | an answer for a year or pair already left is kept but not shown | the hook that asked, in its own effect |
| 8. What shows meanwhile | the last groups at their nearer end | `useUnitMorph.ts`, `usePairProgress.ts` |
| | the fires, until the first groups | `useHandover.ts` |
| | the labels: this year's cells or nothing, never another year's | `useYearGrid.ts` |
| | Grid mode: the last dots until the next are uploaded | `useGridDots.ts` |
| 9. The picture changes | layers put together | `hooks/useGridLayer.ts`, which now asks for nothing |

Nothing is ever cancelled: a build cannot be interrupted, and its answer is kept for going back.

**The spec's premise needs one correction.** On 25 December (e1b9093) `useGridLayer.ts` was split, and most of the mixed rules are in
`gridLoader.ts`, which the spec does not name: a map or a counter for each kind of "asked and not answered", and two worker
handlers each with its own crash rule. `gridData.ts` was already one job (read a year, build it) and changed least.

## The bugs that came back

Read from the commits to these files (and the loader) since November. A commit can sit in two rows; the counts are a reading of messages, not an exact measure.

| Bug | Fixes | Now stopped by |
|---|---|---|
| **Something small on screen waits behind something big** | ce7913e (fires behind the settlement model), e3c9d7d (groups in view behind the whole map), 4a5ebb1 (warm-up builds whole years), 868b36e (a label behind the build), e937e1b (views, then fires, behind builds), d1f74d4, 91e87aa, 8530bd9 (the first view shares the line with what is not on it): 8 | **new** `lib/guards/buildsBlockNobody.test.ts` for the first five; order of asking, `gridLoader.test.ts` |
| The picture goes blank, flashes or jumps while the next is made | 2b35036, 90b4c77, ec6cfe6, af2d0cb, e937e1b: 5 | `gridPath.test.ts`, `usePairProgress.test.ts` |
| Work nobody sees | d8e6ea7 (a hidden glow pair), 4a5ebb1, bb4daa2: 3 | `gridLoader.test.ts`, `usePairProgress.test.ts` |
| Everything rebuilt on a small pan | 72546d4, feaa1da: 2 | `useStreetScene.test.ts` |

## What was deleted, and why nothing reached it

| Deleted | Why it could not be reached |
|---|---|
| `decodeYearGrid` and its `onData` (`gridData.ts`) | only tests called it; it is a test helper now (`gridData.testkit.ts`), and nothing passed `onData` |
| the view's use of a built year, and the cities kept for it (`gridWorker.ts`) | built years are remembered only by a worker asked for whole years, and views go only to the other one |
| the promise, its failure and its staleness flag round Grid's dots (`useGridDots.ts`) | `gridPoints` is a plain value, prepared in the worker |
| the second warning for a failed year (`useYearGrid.ts`) | the cells fail only when the whole year does, which already warns |
| `gridOnly`, `early`, `dataWaiters`, `morphs`, `views`, `grids`, `morphsLanded`, two id counters (`gridLoader.ts`) | not dead: each was one more copy of "asked and not answered", now one map in `gridLane.ts` and one record per year or pair |

Kept: the worker's clearing of its caches when options arrive. The page sends options once, so it clears nothing there, but the worker's
tests start afresh with it.

## What changed besides the shape

Never the picture for the same answers. Out of sight:

- A year that failed while it was held back (its worker died) is no longer built later for nobody.
- After the view worker dies, groups already in are kept, where they were thrown away and made again.
- A pair's two morphs are kept or dropped together (4 pairs), where each kind had its own list of 4.
- A year that fails after it was left is now warned of once, where it could be warned of with the other message.

## Measurements (2026-12-27)

- **Same arrays.** `gridPath.pins.test.ts`, recorded on the untouched code: 24 times from 100,000 BCE to 1953 by 4 looks (zooms 5.9, 7.5 and
  9.5, and Grid mode), every array, count and layer property, through the real hook, loader, two workers and decoder. All equal after.
  The world is made up (this machine has no population data).
- **Same in a browser.** Old and new production builds side by side in Chromium with their real workers, on the committed HYDE fixture
  image: 18 of 18 views equal (fires, groups, three fast scrubs), no page errors. The fixture's people all stand in one small place, so
  the first run's views zoomed in on groups were empty and prove nothing about them; the 4 aimed at its people drew 21 to 126 groups.
- **No slower.** The pins test on old and new at once, three rounds: processor time 21.7, 20.2 and 17.3 s before, 21.3, 19.5 and 17.7 s
  after; the test itself 18.3, 13.8 and 11.8 s before, 18.9, 13.3 and 12.8 s after. The machine was busy (load about 50 on 16 cores), so
  this shows they are level, no more. First-load script of the page: 486 kB before, 485 kB after.
- **Smaller.** `gridLoader.ts` 317 to about 180 lines, `useGridLayer.ts` 276 to 234; new are `gridLane.ts` (about 90) and `useYearGrid.ts` (about 60).
- **The check catches the bug.** `prove-guards.mjs` puts it back three ways (`cells-behind-build`, `view-behind-build`,
  `labels-behind-build`): all caught.

Not checked here: the real population data, a real GPU, and `pnpm visual` or `scripts/map-layers.mjs`, which need both.
