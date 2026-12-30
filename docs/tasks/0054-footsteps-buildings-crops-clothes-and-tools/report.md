---
title: "Report: things in the close-up never appear before they existed there"
type: report
date: 2026-12-31
---

# Things in the close-up never appear before they existed there

## What changed

Five things were plainly too early and had a source that could be checked. Each now shows only once it was there, and until then
people get what they had instead, the same every time.

| Drawn | Now needs | Until then | Source of the date |
|---|---|---|---|
| Wool and felt clothes, felt tents | an animal for wool to have reached the 1° cell: sheep or llama; with neither claim, goats, then cattle, then horses, donkeys or camels | another outfit from the same row, else hide or plant fibre (New Zealand and the far Pacific: never hide); a hide tent | the food model's dated claims (`footstep-generator/food`), new `wool` grid in `livestockGate.json` |
| Black goat-hair tents | goats | a hide tent | the same claims (`goat` grid, from task 0053) |
| Linen in the Americas, the Pacific and Australia | the first Old World sheep, goats or cattle there | the same as for wool | flax and its wild parent are Old World plants: Milla 2020, [doi:10.1111/geb.13057](https://doi.org/10.1111/geb.13057), [data file](https://github.com/rubenmilla/Crop_Origins_Phylo) read 31/12/2026; arrival from the food claims |
| Stitched shoes in warm parts of the same places | the same | sandals | `lib/footwear.ts`, which already limited cold-country stitched shoes to Eurasia |
| Sandals on warm-country children | 8550 BCE, as for adults | bare feet | the app's own `SANDALS_FROM` (Connolly & Cannon 1999, cited in `lib/footwear.ts`), which children skipped |

An atlas record that says flax or hemp, and not linen, keeps it: the plant may be the place's own (New Zealand flax).

New Zealand and the far Pacific islands have no large land animal to take a hide from, so the stand-in there is woven plant
fibre (a general reading, not from a source opened here). Only the stand-in: a forager's row that already drew hide there is
as it was.

Where the claim tables never date an animal in an Old World cell (Tibet, for one), nothing changed: a gap is not proof. From 1800
nothing is held back, because the tables round a first animal up to the next century.

The rules sit in `footsteps-web/lib/roleFacts.ts` beside 0053's list. The clothing, dwelling and footwear choosers each check their
own pick against it.

## Before and after

![Before and after: a Sahara camp and a New Zealand farmer](before-after.webp)

Both are the built app on the made-up test world (`scripts/made-up-world.mjs`, with its own people and land-use images), because
this machine has no population data. They show what is drawn at a place, not real population.

## Counts

At 28 named places, over every year on the time bar, counting each (place, year) where the map could draw the thing before it was
there. The ways of life are those the map's classing allows, and the houses are those of the societies it draws groups from.

| Thing | Before | After |
|---|---|---|
| Stitched shoes | 48 | 0 |
| Wool clothes | 21 | 0 |
| Linen clothes | 3 | 0 |
| Goat-hair tents | 2 | 0 |
| Felt tents | 0 | 0 |

Children's sandals are not in that table because they were everywhere at once: in every warm place (under 40° latitude) with
people, in 30 of the time bar's years (38,000 to 9000 BCE), some children wore them. After: none.

| Place | Thing | Years (first to last) | Years affected, before → after |
|---|---|---|---|
| central Mexico | stitched shoes | 100 to 1500 CE | 15 → 0 |
| eastern North America | stitched shoes | 100 to 1600 CE | 16 → 0 |
| Hawaii | stitched shoes | 100 to 1700 CE | 17 → 0 |
| north China | wool clothes | 8000 to 3000 BCE | 6 → 0 |
| New Zealand | wool clothes | 1200 to 1700 CE | 6 → 0 |
| New Zealand | linen clothes | 1500 to 1700 CE | 3 → 0 |
| Quito | camelid-wool clothes | 4000 to 1000 BCE | 4 → 0 |
| Altai | wool clothes | 4000 to 3000 BCE | 2 → 0 |
| Upper Egypt | wool clothes | 6000 BCE | 1 → 0 |
| Mongolia | wool clothes | 4000 BCE | 1 → 0 |
| central Japan | wool clothes | 3000 BCE | 1 → 0 |
| Ahaggar (Sahara) | goat-hair tent | 6000 BCE | 1 → 0 |
| Upper Egypt | goat-hair tent | 6000 BCE | 1 → 0 |

Felt tents do not show up at these places: the felt-tent societies are drawn only for herders, and herders are not classed where
no herd animal had arrived. The rule still covers them, and a camp with no house record.

**Nothing that was already right changed.** `main`'s choosers and this branch's were run side by side over a world lattice and every
year: 1,021,680 clothing picks, 255,420 dwellings and 255,420 footwear picks. Every answer that differs is one where `main` had
drawn something not yet there.

These dates are only as good as the food tables, which are coarse. Two that may be late: the tables put the first wool animal in
the Altai and in north China at 2000 BCE. Better claims in `footstep-generator/food` would move the clothes with them.

## Drawing speed

Timed in Node, main and branch alternating, 81 runs each time, six times, on a 16-core machine with load 2 to 5.

| What | main (fastest) | branch (fastest) | Change |
|---|---|---|---|
| Building the map's people (`peopleForGroups`, 900 groups) | 69.5 ms | 61.7 ms | noise (an earlier round gave +1%) |
| Building camps and villages (`sheltersForGroups`, 900 groups) | 11.4 ms | 11.8 ms | +3% |
| Picking clothes (`wardrobeFor`, 24,000 picks) | 24.0 ms | 27.3 ms | **+14%** |

The map's drawing is within the spec's 5%. The clothing pick is not: it is slower by about 0.15 µs a pick. It runs once when a
person's card opens, not while the map draws. First-load JavaScript went from 490.2 to 490.7 KiB (budget 495 KiB).

## What the close-up draws, and its rule

| Drawn | Rule now | Source | Left undated |
|---|---|---|---|
| Fields and crops | crop arrival by cell; which crop from the food table | food claims | terraces (on any slope of 8° or more, any year) |
| Herds, pasture, the card's sheep and goat | animal arrival by cell | food claims | |
| Wild herds | natural range and extinction | `lib/fauna.ts` | |
| Jobs and their tools | task 0053's list | `lib/roleFacts.ts` | |
| Dwellings known from digs | dated boxes | cited per type in `lib/dwellings.ts` | |
| Dwellings from analog societies | snow houses from 500 BCE in the far north; felt and goat-hair tents as above | Maxwell 1985; this task | plank, gabled and other house shapes borrowed from recent societies, in any era |
| Town roofs | region mix | none | **tile** in the Near East, China, Korea and Japan in any year; slate |
| Lanes | named towns, which have dated sizes | Reba et al. 2016 | |
| Hearths | with the dwellings | | fire is older than the time bar |
| Pots | from 16,000 BCE in East Asia, 9500 BCE in Africa, 7000 BCE elsewhere | East Asia cited in the app's deep-past table | **7000 BCE in the Americas and Europe** |
| Spindle | from 7000 BCE | a rounded modelling choice | everywhere |
| Footwear | footwear 38,050 BCE, sandals 8550 BCE, stitched shoes 1 CE | cited in `lib/footwear.ts` | |
| Clothes | rows by region, era and way of life; materials as above | cited per row in `lib/wardrobe` | **cotton** (Africa from 6000 BCE, the Americas from 4000 BCE), dyed colours |
| Metal | torcs and pins after 2500 BCE; the smith | a chosen date, no source read | **a farmer's bronze blade in the 2D portrait in any year**; where metal had not reached by 2500 BCE (one date for the whole world); the figure's bronze accent after 1500 BCE; metalworking |
| Boats, wheels, carts, town walls, lamps, orchards | not drawn | | |

### Why the rest was left

The spec asks for a published source that was opened and checked. This machine reaches GitHub and the package registries only:
publisher and repository sites (nature.com, zenodo.org, europepmc.org, openalex.org, arxiv.org, Wikipedia) were refused. Two
datasets on GitHub were opened for dates and turned out not to give first dates: D-PLACE's cross-cultural variables record recent
societies only, and Seshat's metal columns code military technology (the Aztecs read "copper absent"). So pottery outside East Asia,
roof tiles, cotton and metal stay as they were.

Leads for later, seen only as search results on 31/12/2026 and **not opened**, so nothing rests on them: pottery
([Antiquity, spread across Afro-Eurasia](https://www.cambridge.org/core/journals/antiquity/article/modelling-the-diffusion-of-pottery-technologies-across-afroeurasia-emerging-insights-and-future-research/1085C3DD5DADB0E15056C2A31AAABF81)),
roof tiles ([Scientific Reports, Qiaocun](https://www.nature.com/articles/s41598-023-35299-x)), cotton
([Tel Tsaf](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9772618/)) and metal
([The Rise of Metallurgy in Eurasia](https://discovery.ucl.ac.uk/10134153/8/Radivojevic_Ch52_The%20Rise%20of%20Metallurgy%20in%20Eurasia.pdf)).

The portrait's blade is the plainest of these: a farmer can hold bronze at 10,000 BCE. The only metal date in the app, 2500 BCE
for torcs and pins, has no source, and using it would also take away blades that may be right earlier than that (the Near East
and Egypt in 3000 BCE). It waits for a source that dates metal by region.

## Tests

- `lib/thingEras.test.ts` walks every region and every year on the time bar: clothes, homes, footwear, fields, gardens,
  pasture, corrals and metal ornaments. It holds its own list of what each material needs, and of the first dates for footwear,
  snow houses and metal ornaments. The fields are walked over a made-up crop and animal table, as the real one is not in git.
  Jobs, tools and animals are walked by 0053's `lib/routineEras.test.ts`.
- `lib/thingEras.proof.mjs` takes one date away at a time (wool, linen, goat hair, children's sandals, crops, pasture, metal
  ornaments), and the walk fails each time: `node footsteps-web/scripts/prove-guards.mjs wool-undated`.
- `lib/roleFacts.test.ts` pins places either side of the rules.
- One pinned snapshot moved on purpose: the 20,000 BCE row of `lib/routine.pin.test.ts`, for the children's sandals.
