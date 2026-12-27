---
id: research-0034-ice-age-clustering
type: research
purpose: "Why ice age people look evenly spread, what the literature supports instead, and a tested way to gather them into core areas"
date: 2026-12-25
created: 2026-12-25
updated: 2026-12-25
tags: [research, population, prehistory, settlement]
related: ["research/0002-pre-hyde-population-model/research.md", "research/0009-model-vs-evidence/research.md", "ops/prehistory-population.md"]
---

# Gathering ice age people into core areas

**Status: Will chose core areas (2026-12-25) and asked that they change over time. Europe is built** ([how it works](../../ops/core-areas.md)).
The rest of the world was tried and dropped: people there stay spread by the model ([why](#the-rest-of-the-world-tried-and-dropped)). The test script and pictures are in this folder.

## Question

Around 20,000 BCE the map shows people everywhere at an even density. Will expected patterns. Is the even spread
what we believe, and if not, what should replace it?

## Short answer

1. **Most of the even look is a counting fault.** Every populated 9 km cell gets at least one mark. In a Europe test
   window that is 120,050 marks for 135,919 people, where bands of about 42 would make 3,198. (Being fixed separately,
   in `settlementUnits.ts`.)
2. **Whole bands alone still scatter people thinly over nearly all the land.** The archaeology says they gathered: in
   western and central Europe the published core areas cover about a tenth of the land and hold 85% of the known sites.
3. **Climate, rivers, coast and terrain do not tell us where those clusters were.** Weighting by them did not improve
   the match to real sites. Where dated sites exist, the sites have to place the clusters.
4. **Decision (2026-12-27):** use published core areas where they exist, and leave people spread by the model elsewhere.

![Today, whole bands, and bands gathered into core areas](europe-20000bce.webp)

## How the model spreads people now

`prehistory_population.py` gives each 0.5° block a density from plant productivity (annual temperature and rain),
multiplied by small bonuses for coast, river, lake and mixed habitat, and a cut for extreme cold and dryness. A world
total then scales it. The app shares a block's people equally over its land cells.

So density does vary (the middle Europe block at 20,000 BCE has about 0.9 people per 100 km², the top tenth over 4), but
smoothly, and nothing in the method can make a cluster or a gap. The two straight edges on the map come from the
rectangles in `ABANDONMENTS` (`lib/firstSettlement.ts`), not from this model.

## What the literature supports

| Finding | Source | Read |
|---|---|---|
| Upper Palaeolithic sites form "clusters and voids". Land between core areas is described as suitable but uninhabited | Schmidt et al. 2021, [Cologne Protocol](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7741091/) | full text, through a summariser |
| Glacial maximum: 275,413 km² of core area in 2.3 M km² studied (12%); 0.0119 people per km² inside, 0.0014 overall | same, table 3 | table text garbled; see below |
| Aurignacian: 13 core areas, about 400 km between centres of viable populations, mean group 42.5, 900–3,800 people in all | [Schmidt & Zimmermann 2019](https://doi.org/10.1371/journal.pone.0211562) | full text, through a summariser |
| 310 of 358 glacial maximum sites lie in core areas. Some land the climate model rates highly (central Germany, the Netherlands) has no sites | [Klein et al. 2021](https://doi.org/10.1016/j.quaint.2020.07.046) | full text, through a summariser |
| Europe held about 130,000 people at 23 ka. The habitable range was **unfragmented**, 36% of Europe, densest in Iberia and the Mediterranean | [Tallavaara et al. 2015](https://doi.org/10.1073/pnas.1503784112) | abstract; full text through a summariser |
| About 117,500 at 21 ka. The authors call their Pleistocene figures "gross overestimations" | [Ordonez & Riede 2022](https://doi.org/10.1038/s41467-022-32750-x) | full text, through a summariser |
| A large refuge across southern France and north-east Spain, with steady movement out of it | [Wren & Burke 2019](https://doi.org/10.1371/journal.pone.0217996) | abstract |

**The sources disagree about how many people there were.** Climate-based work gives Europe about 120,000–130,000. The site-based
Cologne figure, 0.0014 per km² over 2.3 M km², is about 3,200 people. The table's run-together digits fit 31, 76 and 147
groups of about 43, which reproduces its three densities; the same reading gives the known Aurignacian total. That is my
decoding, not a quoted figure. Our model has 34,711 people in the comparison area (2.74 M km²), about ten times the Cologne mean.
This note keeps today's totals: clustering does not need them changed.

## Test: what predicts where the sites are

Evidence: the Cologne group's glacial maximum site database and core areas (396 sites; CC BY 3.0). 346 fall in the comparison
area, and 137 remain after keeping one per half-degree block, which blunts the effect of heavily dug valleys. "Capture"
is the share of held-out sites inside a model's best 12% of land; chance is 0.12. AUC 0.5 is chance.

| Predictor | Random sites held out: capture, AUC | Whole areas held out: capture, AUC |
|---|---|---|
| Today's model | 0.21, 0.72 | 0.21, 0.72 |
| Today's model × slope, fresh water, coast | 0.23, 0.70 | 0.23, 0.70 |
| Environment fitted to the sites | 0.42, 0.78 | 0.23, 0.66 |
| Nearness to known sites (40 km) | **0.50, 0.82** | 0.07, 0.50 |

- Today's model already has the broad gradient right. It cannot find the clusters.
- Terrain and water rules add almost nothing here. They still decide where a band sits within its area.
- An environment model trained on some of Europe does no better than today's in the parts it has not seen, so it should
  not be trusted to place clusters on other continents.
- Known sites predict other sites nearby and, as expected, say nothing about areas without any.

## Options

| | What changes | For | Against |
|---|---|---|---|
| A. Whole bands only | Drawing fix, already under way | Cheap, no new claims | People still scattered thinly almost everywhere |
| B. Weight by climate, rivers, coast, terrain | New weights in the model | Works worldwide | Tested above: does not place the clusters |
| **C. Core areas** (recommended) | Published core areas where they exist; elsewhere the same clumpiness at modelled places | Matches the evidence where there is some; gives gaps and clusters everywhere | Outside Europe the cluster places are invented |
| D. Simulate bands moving and settling | Agent-based model | Could explain the pattern | Large, and nothing outside Europe to check it against |

In the test of C, regional totals are unchanged and half the people sit on 3% of the land instead of 12%.

## Core areas change over time

The Cologne group outlined core areas for five periods. They move with the climate:

| Period (years ago) | Core area | Mean latitude |
|---|---|---|
| 33,000–29,000 | 288,000 km² | 46.4° N |
| 29,000–25,000 | 172,000 km² | 45.2° N |
| 25,000–20,000, the coldest | 317,000 km² | 44.0° N |
| about 14,000, rapid warming | 747,000 km² | 49.4° N |
| about 12,300, last cold snap | 540,000 km² | 48.9° N |

About 40,500 km² in northern Spain and south-west France is core area in all five. The last two rows are the larger of each period's
two published outlines. I found no published set for about 20,000 to 14,700 years ago.

![Core areas in five periods](core-areas-over-time.webp)

For 42,000–33,000 years ago the total core area is published (107,188 km²) with a list of 487 sites, but no outlines. Taking
the densest part of the smoothed sites, at that size, gives them; the same method recovers 87% of the published glacial maximum area.

## The rest of the world, tried and dropped

**Verdict (2026-12-27):** not merged ([PR 214](https://github.com/willhs/footsteps/pull/214), which keeps the code). Where each cluster fell was
chance, so any one of them was probably in the wrong place, and nothing measured says that Africa, Asia or the Americas were as clustered
as ice age Europe. The "camps everywhere" look had mostly been the counting fault above, which is fixed. The cost is that Europe
looks more clustered than its neighbours. What would reopen it: core areas or well-located dated sites for another region.

**Evidence.** I found no core-area outlines outside Europe.

- Australia is the best covered. Williams et al. 2013 ([doi](https://doi.org/10.1016/j.jas.2013.06.015), accepted manuscript read through a
  summariser) find occupied territory shrank by nearly 80% at the glacial maximum, and name four refuges occupied from 25,000 to 12,000 years ago.
- Blinkhorn et al. 2022 ([doi](https://doi.org/10.1098/rstb.2020.0485)) test refuges in Africa; I could only read the abstract.
- p3k14c has 234 places dated before 13,000 years ago, 204 of them outside Europe, mostly located only to a province (research 0009). That
  is too coarse to place clusters.

**Method.** Likely places were drawn by chance and tuned so that, run on mapped Europe, they were as clumped and as changeable as the
published areas:

| In the mapped part of Europe | Smooth model | Published areas | Likely places |
|---|---|---|---|
| Land holding half the people, 22,000 years ago | 14.5% | 3.5% | 3.3% |
| Land holding three quarters | 37% | 9% | 9% |
| Patches holding 70% of people | none | 7–15 | 6–13 |
| People in the same place, 30,000 and 27,000 years ago | 88% | 58% | 61% |
| 27,000 and 22,000 years ago | 90% | 46% | 74% |
| 22,000 and 14,000 years ago | 64% | 34% | 26% |

The likely places moved less than the real ones between 27,000 and 22,000 years ago, because the sea level barely changed then.

**An earlier version** used round places at even spacing. It matched the land share but made an even grid of dots, so it was dropped.

## Building C


1. **Europe first (built).** A correction step in the app and the person cards, not a change to `prehistory_population.py`: 85% of a
   region's people into core areas, 15% outside, with the areas fading from one period's set to the next.
2. **The rest of the world: dropped**, see above.
3. **Replace the `ABANDONMENTS` rectangles** with cores: the empty north then follows from the evidence and has no edge.
4. **Fade the gathering out (built)** over 14,000–10,000 BCE as HYDE takes over.
5. **Nothing to regenerate or publish**: the step runs on the published images as they are read. The person cards' atlas is rebuilt from them.

## What we don't know

- **Whether clusters elsewhere looked like Europe's.** The 12% and 85% come from one region at its coldest. Warmer, richer places
  probably filled in more. I found no equivalent measurement for Africa, South or Southeast Asia, or Sahul, and did not search them thoroughly.
- **How much the voids are real.** Erosion, drowned coasts and uneven digging also make gaps. France alone has nearly half
  of the database's sites. Tallavaara's unfragmented range is the main published counter-view.
- **How to say it on screen.** No imagined clusters are drawn.
  Whether to show evidence-based and modelled clusters differently is open, as uncertainty display is.

## Reproduce

`python docs/research/0034-ice-age-clustering/cluster_test.py <download-dir> <output.webp>` (extra packages are listed in the script).
It downloads two published images from the site and the Cologne files.
