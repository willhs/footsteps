---
id: findings-0029
type: note
purpose: "One owner per rule of a person's day: what moved, lines before and after, the disagreements left for Will with examples, and what could not be checked"
created: 2026-12-26
updated: 2026-12-26
tags: [routine, architecture, people]
related: ["tasks/0029-footsteps-lib-routine-ts-one-owner/task.md", "ops/routine.md", "guides/common-mistakes.md"]
---

# One owner per rule of a person's day

Task [0029](task.md). Nothing a visitor sees changes. The rules that were written more than once now have one owner each;
where two parts of the app disagree, both behaviours are kept and listed below **for Will to decide**.

## What has one owner now

| Rule | Was also written in | Owner |
|---|---|---|
| Who is an infant (under 5), a child (under 13), an elder (55 up) | the routine (4 places), people generated (2), person card, map figure height, other humans' colours, portrait looks, footwear, featured person | `lib/ageBands.ts` |
| When a trip's legs turn (walking time out and back) | follow-a-day player | `legTimes` in `lib/routine.ts` |
| What a person is doing at this instant | 3D figure | `stateOf` in `lib/routine.ts` |
| People wake half an hour before sunrise | hearth rekindling hours | `WAKE_BEFORE_SUNRISE_H` in `lib/routine.ts` |
| The local sun hour | time-of-day dial's sky phase | `localHourAt` in `lib/sunTime.ts` |

Removed as left over: an unreachable "under 13" branch in the trip odds, and a second "is an elder" test by role (the role is
`elder` exactly when the age is 55 or more). The card's wording about what is modelled moved to `personCard.ts`, and the gait
style to `lib/gait.ts`.

## Before and after

| | Before | After |
|---|---|---|
| `lib/routine.ts` lines | 458 | 459 |
| `lib/routine.ts` bytes (limit 25,600) | 24,001 | 24,123 |
| `lib/routine.ts` exports | 23 | 20 |
| App source changed (tests and scripts aside) | | +124 lines, −75 (net +49) |

The interface is smaller; the code is **not** shorter. The extra lines are the new `ageBands.ts` (14) and comments saying who
owns what and where the disagreements are.

## Held still

- `lib/routine.pin.test.ts`: hand-built people, four ways of life, four latitudes, four seasons, every half hour, plus
  footwear, looks and 3D work by era, and the fires. Its snapshot was recorded on the code before the change (`7e07ba2`).
- During the change a wider table (generated people in four eras, their cards, map attributes, figures, tags and walkers)
  also gave a byte-identical snapshot before and after. It was not committed: any change to clothes or card text would break it.
- `lib/guards/routineRules.test.ts` fails on an age compared with 5, 13 or 55, `WALK_MS` read outside what draws single steps,
  or `stateAt(planOf(…))` put together outside the routine. `node footsteps-web/scripts/prove-guards.mjs age-typed
  legs-walked-again now-put-together` puts each old copy back and all three are caught.

## Disagreements, left for Will

Examples come from calling the app's own functions, unless they say "in the built app".

1. **At the hearth the card and the 3D figure name different work.** The card takes a word from the routine, changing every
   half hour; the figure always does the role's job (`lib/avatarWork.ts`, "the hearth is the role's own work").
   A village in 1500 CE at 18:00: card "Talking in the village", figure "knapping a stone tool" (elder, 56); card "Eating",
   figure "shaping a pot" (potter, 31).
2. **The 3D figure does not follow the clock.** It reads the state once, when the card opens.
   In the built app: opened at 10:30, dial turned to 02:30, the card says "Asleep in the town" and the figure beside it is
   still "knapping a stone tool" (a woman of about 56).
3. **A gatherer carries two different things.** The map figure carries a load (`LOADED_TRIPS`, `PeopleLayer.ts`); the 3D
   figure holds a digging stick. A forager of 45, 09:16, "Gathering, about 2.5 km from camp".
4. **Fires keep fixed evening hours, bedtime moves with the season.** Full until 22:00, coals by 23:30, all year
   (`lib/hearths.ts`). A village at 52°N: on 21 June at 21:00, 98% of adults are asleep and every fire is in full flame; on
   21 December at 23:30 the fires are coals and 63% of adults are still up.
5. **The sounds of work follow the sun, not the people** (`?sound=1`, `lib/soundscape.ts`). A band at 55°N, 21 June,
   20:00: 110 of 150 are asleep and knapping plays at 0.80.

Looked at and ruled out: a followed day holds the plan from noon while the map draws the current hour's plan. Among 620
people, two days ran past midnight and neither showed a different activity at 00:00.

## Not checked

- **Real data and the live site.** The browser check used the built app with a made-up population grid and no land use, terrain
  or atlas. `pnpm visual` was not run (no data or GPU here).
- **The footprint shader** still has its own GLSL copy of the trip legs. It did not change, and neither the new check nor a
  test reads it.
- **"Imagine their day"** (the day API) writes its own hourly schedule. It needs the live server, so whether it agrees with
  the routine is unknown.
- **Disagreements 3 to 5** were not driven in the browser.
- **What the check cannot see:** the pace or the half hour typed again as a number, or an age held under another name.
