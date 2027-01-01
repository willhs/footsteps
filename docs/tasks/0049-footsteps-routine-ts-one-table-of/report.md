---
id: task-0049-report
type: note
purpose: "routine.ts split into one table of facts and small picking functions: the old-against-new comparison, the two bugs fixed, and the doubts left for Will"
updated: 2026-12-30
---

# One table of what people do through the day (30/12/2026)

Spec: [task.md](task.md). How the routine works: [ops/routine.md](../../ops/routine.md).

## What moved

The file was not already in good shape: the odds of each trip sat in `switch` statements, and the sources in a header far from the
numbers. Now `lib/routineFacts.ts` holds the rows (trips, who goes out how often, sleep and stages of life, the words, and what each
rests on) and `lib/routine.ts` only picks from them.

| File | Before | After |
|---|---|---|
| `lib/routine.ts` | 454 lines, 23,973 bytes | 331 lines, 15,659 bytes |
| `lib/routineFacts.ts` | none | 323 lines, 16,482 bytes |

There is **more** code in total, not less. What got easier is finding and changing one fact.

## Old answers against new

Recorded from the code before the change, then compared after it, with nothing rounded: 6,480 made-up people, each on 4 days, plus
the town lane function. **2,956,974 answers, 0 differences** (25,921 rows). Raising one share from 0.04 to 0.041 changed 4 rows, so
the comparison does see a change. `lib/routine.pin.test.ts` also passes with its snapshot untouched.

This covers the refactor. The fix below is a deliberate change, in its own commit.

## Every era, hour and kind of person

`lib/routineEras.test.ts` walks the 129 years with a people image, one place for each mix of what had arrived, the ways of life
the map's own classing gives there, and the people drawn for them: 74 distinct kinds of person (way, role, sex, stage of life).
Each is then walked every ten minutes of a day, at 4 latitudes, 4 seasons and 8 seeds.

"Before its era" means before crops, herd animals or towns had arrived, or, for potters, before the region's pottery date
(`potteryFrom` in `lib/avatarWork.ts`). Metal is not checked (below).

## The bug: herders where there were no herds

A village drew one adult role in seven as "herder" whatever had arrived. In central Mexico at 1000 CE, classed as farming with no
herd animal, 32 of 42 village herders were out herding on the day probed. The new test failed in all 39 image years from
10,000 BCE on: each had somewhere like this. Now that draw is a farmer, so the card, name tag, footprints and 3D figure agree. Nobody's place, age or sex
moves, and camps are unchanged.

As with everything about a group, the arrival is read at the later of the two data years the map is between.

## A second bug: potters before pottery

A farming village drew potters before its region had pottery: in the 10,000, 9,000 and 8,000 BCE people years a card could say
"potter … firing pots" while the 3D figure held a basket. The test failed on those three years first. Now a village's potter
draw is a farmer (a town's would be an artisan), by the existing `potteryFrom`; no source was added. As with herders, the year
is the later of the two data years the map is between.

## Doubts, left for Will

Nothing here was changed, and no source was added. The examples are what the app's functions return now.

1. **The pottery date is coarse.** `potteryFrom` has dates for East Asia, Africa and the Nile; every other region, Mesoamerica
   included, takes 7000 BCE. "Filling the water jars" (water carriers) has no date rule, though no town met in the walk is old
   enough for it to matter.
2. **Smiths before metal.** A town in southern Mexico at 1000 BCE: "working the forge". The only metal date in the code
   (`METAL_AFTER`, 2500 BCE, for ornaments) is one year for the whole world.
3. **"Grinding grain"** is said in every farming village and town, whichever crop had arrived.
4. **Seven named cities stand where the arrival table has no crop**: Ambon, Barrow, João Pessoa, Konye-Urgench, Naha, Port Louis,
   Recife. Their "farmers" walk out to fields. Most look like gaps in the table; Barrow (71° N) looks wrong as a farming town.
   Neither was checked against a source.
5. **Village people "visit another camp".** The wording is a camp's.
6. **Shares with no source.** How often farmers and herders go out, and every town figure, have none. The foragers' rest on
   works marked `secondary`, `hedge` or `recalled` (`SOURCES` in `lib/routineFacts.ts`).

The disagreements [task 0029](../0029-footsteps-lib-routine-ts-one-owner/findings.md) listed (card against figure, fires against
bedtime) still stand.

## Not checked

The app was not looked at in a browser: this checkout has no population data (`data/raw` is empty).

`footsteps-web/AGENTS.md` still says the routine's hours live in `lib/routine.ts`; they are now in `lib/routineFacts.ts`. The spec
rules out editing that file.
