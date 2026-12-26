---
id: research-0032-map-layers-architecture-review
type: research
purpose: "The three biggest web map files reviewed: three candidates ranked with caller and commit evidence; the first (the grid hook, one owner per job) is built and proven to draw the same"
date: 2026-12-25
created: 2026-12-25
updated: 2026-12-25
tags: [research, architecture, web, layers]
related: ["architecture.md", "guides/common-mistakes.md", "research/architecture-review-2026-12/research.md"]
---

# Architecture review: the web map layers, December 2026

Vision alignment: Footsteps, the close-up scene.

Question: of the biggest web files (`hooks/useGridLayer.ts` 31.6 KB, `layers/fields.ts` 31.6 KB, `FootstepsViz.tsx` 28.6 KB),
which change would make the next change easiest, without moving a pixel?

This follows the [earlier review](../architecture-review-2026-12/research.md), which looked at rules spread across files and
left `useGridLayer.ts` alone as "large, but its changes are separate features". Since then it took two more features, and
five modules had come to import a type from it.

Paths are under `footsteps-web/components/footsteps/`. Commit counts and sizes are at `71e40405`.

## Answer

| # | Change | Strength | Status |
| --- | --- | --- | --- |
| 1 | The grid hook: one owner per job | Strong | **Built**, 25 December |
| 2 | The left column: one place decides which card shows | Worth exploring | **Built**, 26 December ([note](../cloud-architecture-1.md)) |
| 3 | `fields.ts`: planning the land, apart from reading water and choosing colours | Worth exploring | **Built**, 26 December ([task 0027](../../tasks/0027-footsteps-fields-ts-31-kb-split/note.md); the water reading was unused and is deleted) |

## 1. The grid hook does five jobs (Strong, built)

**Problem.** `useGridLayer` was the unit morph's loader, the pure "who is in view" queries, the close-in scene (people, homes,
hearths, village names), Grid mode's cross-fade and the mark drawing, in one function with 13 options and 11 results.

**Evidence.**

- 53 commits. Line history (`git log -L`) puts about 20 each in the loading part and in the close-in part, so unrelated
  features were edited in one function body. Four fixes landed there in the two weeks before this review (`bb4daa21`,
  `18224df2`, `feaa1dad`, `72168a96`).
- Five hooks imported the `GroupsInView` type from it (`useCloseUp`, `useHerds`, `useWildHerds`, `useSoundscape`, `useLand`),
  `grounding.ts` its `GridData` re-export, and `lib/riverPlacement.test.ts` called a query that lived in it.
- A dead path: the Units cross-fade between whole years ran only when no continuous `time` was passed. The app always
  passes it, so only a test reached it.

**Change.**

| Job | Owner |
| --- | --- |
| Which groups and towns are in a box (pure) | `layers/groupsInView.ts` |
| The unit morph between two data years, and building the next pair ahead | `hooks/useUnitMorph.ts` |
| People, dwellings, hearths and village names close in | `hooks/useStreetScene.ts` |
| Grid mode's dots and year cross-fade | `hooks/useGridDots.ts` |
| Putting the looks together | `hooks/useGridLayer.ts`, imported only by the map |

The data passed between them is one data-year pair, `MorphScene` (y0, y1, region, the morph, the cities at each end), and how
far along it is (0 to 1). Grid mode has no such pair, which is why its cross-fade can stand alone.

- **Sizes:** 31.6 KB in one file to 11.2, 10.5, 4.9, 4.1 and 3.7 KB. `useGridLayer.ts` left the size check's exception list.
  In total it is about 3 KB more, mostly imports and headers.
- **Removed:** the Units whole-year cross-fade, `time` being optional, and the hook's re-exports. Its one test now pins the
  cross-fade in Grid mode, where it happens; it passed on the old code first.
- **Guard:** `footsteps-web/lib/guards/gridHook.test.ts`, proof case `hook-as-library` in `prove-guards.mjs`.

**Alternatives.** Moving the close-in scene up into `FootstepsViz` was rejected: that file is over the limit too, and the
homes it returns decide how the marks are drawn, so the two belong behind one call. Splitting by React plumbing (all state,
all memos) would have kept every job spread over every file.

**Proof that nothing drawn changed**, old build against new, real data, real GPU:

- 12 views from the whole world (293,586 instances) through Rome to one Nile farm at zoom 15.5, including between data years,
  Grid mode, the globe and the flat map: every deck.gl layer's props and GPU buffers hash the same, and 0 pixels differ.
  People's heights above the ground are left out: they follow which elevation tile landed first, and varied between two
  runs of the old build.
- A scripted session of 22 steps through the hook (zoom, scrub across pairs, pan, mode switches, waiting states): layer
  props, people, homes, hearths, group counts and the order of data requests are byte-identical.
- The ten `pnpm visual` scenes are pixel-identical between the builds. Nine of them already fail against the committed
  baselines, by the same amounts on the old build, so the baselines are stale (not updated here).

## 2. The left column shows one thing at a time (Worth exploring)

**Problem.** Which of the details panel, other-human tooltip, shelter tooltip, featured person, place card and legend shows
is decided by conditions spread through `FootstepsViz.tsx`.

**Evidence.** `otherHover`, `shelterInfo`, `cardPoint`, `columnBusy`, `mark`, `pointed` and `featured` are derived in one
stretch of the component and tested again, in different combinations, in the JSX. The rule was built up over `94473fe2`,
`08ba38c5`, `563a1ce1`, `928b3acc` (touch) and `085a4ef9` (sheet). `FootstepsViz.tsx` is the most changed file here (123
commits) and has no test of the rule.

**Change.** A pure function from hover, tap and selection to "what the column shows", and a `CardColumn` component that draws
it. That takes `FootstepsViz.tsx` under 25 KB.

**Why second.** Its churn is mostly wiring new features into the page, which this would not reduce. Proving it needs hover,
tap and selection states, not one still per view.

**Guard.** A table test of the function: every input gives exactly one main card.

## 3. `fields.ts` holds planning, drawing and water reading (Worth exploring)

**Problem.** One file plans each site's land, builds the shapes, holds crop colours and decodes the distance-to-water raster.

**Evidence.** `waterHere` and `WaterWindow` have one caller outside tests, `hooks/useLand.ts`, and share nothing with the land
plan but a metres-per-degree constant. `layers/herds.ts` imports `corralOf`, `villageCore` and `patchArea`. Only 11 commits,
and none of them a change to the water reading since it was written.

**Change.** First the water window to its own module (XS), then colours and shapes apart from the plan (S). Keep them all
lazy: `lib/guards/firstLoad.test.ts` lists `layers/fields`, and new files need adding there.

**Why last.** It changes least, so a split would pay back least.

## Rules on these files, and what holds them

The project-wide list is in [common mistakes](../../guides/common-mistakes.md). Those that bear on these three files:

| Rule | Layer | Guard |
| --- | --- | --- |
| A source file is at most 25 KB | tests | `fileSize.test.ts`; `fields.ts` and `FootstepsViz.tsx` still listed |
| On-demand code stays out of the first load | tests | `firstLoad.test.ts` |
| Nothing stands in water | tests | `dryGround.test.ts`, `riverPlacement.test.ts` |
| The close-up label names only what is drawn | tests | `closeUpNote.test.tsx` |
| Only the map imports the grid hook | tests | `gridHook.test.ts` (new) |
| New close-up layer props go in `useCloseUp`, never a clone by id in `FootstepsViz` | prose | none; no violation today |
| Anything hover-only needs the same on touch | prose | needs judgment; candidate 2's table test could hold it |
| Run `pnpm visual` before committing a change that moves pixels | prose | none, and see the stale baselines above |

## Looked at, leave alone

- **`hooks/useTerrainLayers.ts`** (30 commits, 14 KB): one job, under the limit.
- **`hooks/gridData.ts`** (37 commits): decoding and building one year, one owner.
- **`layers/peopleGen.ts`**: split two days ago (`d714c238`).
