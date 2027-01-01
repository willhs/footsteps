---
id: research-ways-of-life-comparison
type: research
purpose: "Old and new answers to 'how did people live here' and 'had this animal arrived', compared over the whole world and 123 years when one module took over; every difference and its reason"
date: 2026-12-24
created: 2026-12-24
updated: 2026-12-24
tags: [research, architecture, ways-of-life]
related: ["research/architecture-review-2026-12/research.md", "ops/grid-images.md", "ops/ground-view.md"]
---

# One owner for ways of life: old against new

Candidate 1 of the [architecture review](research.md#1-how-people-lived-and-what-had-arrived-strong). `footsteps-web/lib/waysOfLife.ts` now
answers both questions. Three versions of the app's own code were run on the real images: before (`650c094`), after the bug fix alone
(`cd43129`), and after the refactor.

## Answer

- **The bug fix changes the ground picture or its caption in 9.8% of peopled cells**, always to match the map.
- **The refactor changes two small things**: five to twelve cells in the Azores before 10,000 BCE, and pasture round two villages in
  Yakutia in 1900. Everything else is identical.

## What was compared

| What | How much |
|---|---|
| People and way of life per 5′ cell | every cell (104 million) in 123 years: 90 modelled, 30 HYDE, and 1950, 2000, 2025 |
| Hover card: way-of-life row, picture, caption, percentages | every peopled cell from 10,000 BCE (42.4 million), one in seven before (8.9 million) |
| What had arrived, animals, crops, herds, food row | two points in every 1° cell, in 39 years, some between data years and some outside them |
| The word per kind of group (clothes, daily routine) | every kind |
| The ten `pnpm visual` scenes | the build before the refactor against the build after |

## Differences: the bug fix

4,158,073 of 42,367,613 cards. The map's own marks and the card's row did not change. The caption now always follows the map's class.

| The map says | Picture and caption said | Now | Cards |
|---|---|---|---|
| Herders | foraging | herding | 2,335,536 |
| Herders | farming | herding | 139,561 |
| Farmers | herding | farming | 1,350,757 |
| Foragers | farming | foraging | 212,560 |
| Foragers | herding | foraging | 114,837 |
| Town | foraging | farming | 3,756 |
| Town | herding | farming | 1,066 |

**Reason, for all of them:** the picture read HYDE's land use averaged over a 0.5° cell, with limits of its own (herding from 10% grazing;
the map says 2%), and knew nothing of head counts. The share grows with time: 0.2% of cards at 6000 BCE, 8% at 1 CE, 13% at 1000, 17% at 1900.

Often only the caption changes, because only steppe has a herding painting. Towns have no painting of their own, so they show the
farming one: the map calls a cell a town only where crops had arrived.

## Differences: the refactor

| What changed | Where | Reason |
|---|---|---|
| Farmers become foragers, 5 to 12 cells a year | The Azores, 100,000 to 11,000 BCE | Farmer-settled islands counted as farmed in every year. The groups there were already drawn as foragers by a second rule; the fires' colour and the details panel said farmers. The one rule now says everyone forages before HYDE |
| Reindeer count as a herd for pasture | 3 to 75 of the 5° cells, from 1 CE | The app's hand-written herd list left out reindeer; the generator's had it. It shows only where a village stands: two cells in 1900 (61.5° N 129.1° E and 60.7° N 115.0° E, about 1,500 people), whose fields may now include a pasture strip |

Identical: every hover card (rows, picture, caption) in all 123 years; the map's class in every cell from 10,000 BCE; people and totals;
arrivals, animals, crops and the food row in all 39 years; the words per kind; and all ten visual scenes, byte for byte. (Nine of the ten fail
against the committed baselines both before and after, as on main. They were not refreshed.)

## Still two tables

- **Any herd animal, by 1° cell**, decides ways of life. **Which animals, by 5° cell**, names the ones in the fields and herds. Both are now asked
  in one module, but the second is coarser. With `?herds=1`, 0.9% of herder cell-years get no animals (39,057 of 4,131,591, with a table built from
  today's claims; 3.4% with the table of 28 November). Fixing that changes what is drawn, so it was left.
- **The person cards' atlas** keeps its own summary of a 5° cell. On 576 uniform cells it differs from the map in 117; a pytest records which way.

## Found on the way, not fixed

The forager model puts 17 to 133 people a block on the Azores before 10,000 BCE. Nobody is known to have lived there then.

## Guards

- *Jest:* the picture, caption and row agree for every way of life. Every herd animal in the generator's list is drawn, but the donkey.
- *Jest and pytest:* TypeScript and Python give the same class for 7,840 mixes of inputs round every limit, and the same arrivals in every 1° cell in 33 years.
- *Pytest:* how far the atlas's rule differs from the map's.
