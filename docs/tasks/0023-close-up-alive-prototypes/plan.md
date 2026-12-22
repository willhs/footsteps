---
id: plan-0023
type: spec
purpose: "Implementation plan for the three close-up prototypes: follow a day, wild herds passing, sound"
tags: ["plan", "close-up", "prototype"]
related: ["./task.md"]
---

# Close-up prototypes: implementation plan

## Overview

| Flag | What you get |
|---|---|
| `?follow=1` | Press play on someone: the camera goes with them from waking to sleep in about a minute, the sun moving over them |
| `?wild=1` | The large animals whose natural range holds the place walk past the camp (mammoths, bison, wildebeest) |
| `?sound=1` | A Sound button: wind, water, birds, crickets, crackling fires and work, mixed from what is on screen |

They answer three different questions (who, what else lived here, what was it like), so Will can keep any one alone.

## Current State Analysis

- `lib/routine.ts` gives each person a `DayPlan`; `stateAt` and `lib/gait.ts` `newestPrint` say where they are at any hour. Nothing plays it.
- `lib/solarClock.ts` `setSolarClockAt` moves the one sun; shaders read `solarNowMs()` every frame.
- `layers/HerdLayer.ts` draws grazing domestic animals per ground tile; an animal cannot leave its tile, so a passing herd needs its own layer.
- `lib/fauna.ts` `presentAt` lists large animals by 1° cell and thousand years (modelled natural ranges); only the hover card uses it.
- There is no audio in the app.

## Data shapes

- **Follow:** `Beat = { from, to (local hours), seconds, scene }`, a list that covers the day once, in order. `hourAt(beats, elapsed)` is
  the only clock. Invariant: beats join end to end, so the hour never jumps or goes back.
- **Wild:** `WildHerd = { animal, route: { lon, lat, bearing, length }, members }`. A member's place is a pure function of the clock
  (`memberAt`), mirrored in the vertex shader.
- **Sound:** `Mix = Record<Voice, 0..1>`, a pure function of the scene (`mixFor`). Each voice is one looping sample buffer made by a pure
  function, so the engine is only gains.

## Design options

| Question | Chosen | Not chosen, and why |
|---|---|---|
| Follow: how time runs | Beats with their own playing time | One constant speed-up: a 5 km walk would cross the screen in 3 s |
| Follow: whose clock | Move the one sun clock | A private clock: the light, fires and other people would not follow |
| Wild: where drawn | One top-level layer | A tile feature like `herds`: an animal would vanish at a tile edge |
| Sound: source | Synthesised buffers | Recordings: licences, download size |

## What We're NOT Doing

- Seasons or a guided tour (removed at review), or any default-on change.
- Animals or people reacting to each other.

## Assumptions

- Prototypes land on main behind flags, as this project does for unreviewed looks; Will picks on prod.
- "Frame rate within 10%" is measured on `?follow=1` while it plays against the same journey's camera move without the feature
  is not possible, so it is measured twice: idle with the flag on, and playing against an ordinary pan.
- Wild herds are drawn only near groups in view, so they always have a camp to pass.
- Sound needs a click (browsers block audio before one), so it has a button.

## Phase 1: Flags

- [x] Add `follow`, `wild`, `sound` to `lib/flagRegistry.js`, `lib/flagChoices.ts`, `lib/pageFlags.ts`, `docs/ops/flags.md`
- [x] Run: `pnpm test lib/flags lib/pageFlags lib/flagChoices`: pass

## Phase 2: Wild herds

- [x] `lib/wildHerds.ts`: looks, which animal passes, a dry route, `memberAt`; tests
- [x] `layers/WildHerdLayer.ts`, `hooks/useWildHerds.ts`, a name label that goes with the herd
- [x] Browser: mammoths pass a camp

## Phase 3: Follow a day

- [x] `lib/followDay.ts`: beats, the hour, the camera's zoom; tests
- [x] `hooks/useFollowDay.ts`, `overlays/FollowDay.tsx`, a ring and trail on the map
- [x] Browser: one person from dawn to night; a drag stops it

## Phase 4: Sound

- [x] `lib/soundscape.ts` (mix), `lib/soundTextures.ts` (samples); tests
- [x] `lib/soundEngine.ts`, `hooks/useSoundscape.ts`, `overlays/SoundButton.tsx`
- [x] Browser: record the page's own output by day and by night

## Phase 5: Prove it

- [x] `scripts/alive-shots.mjs`: shots, off-vs-base pixels, frame rates
- [x] Off: pixel-identical to the base build. On: at least 90% of the frame rate

## Phase 6: Wrap

- [x] The one-page note, ops doc, log and index fragments
- [x] Lint, types, jest, build, docs links
- [x] Commit
