---
id: settlements
datasets: [reba, ghs-ucdb, dplace, hyde, terrain-tiles, natural-earth]
type: reference
purpose: "The settlement model (the default Units view since 2026-11-20; ?settlements=0 turns it off): real cities, regional settlement mixes, deep-time forager types, households, a hover-only regional group, farm settlement layouts, a largest-settlement hover line and close-up shelters (?shelters=1) — how to turn it on, regenerate it, and what it does not claim"
updated: 2026-11-20
---

# Settlement model (default; `?settlements=0` turns it off)

The default Units view (since 2026-11-20; it was the opt-in `?settlements=1` experiment). It makes settlement lumpy instead of even. Everything it draws is
**modelled**; the population budget is unchanged. Method, sources and limits:
[research 0011](../research/0011-settlement-patterns/research.md).

## Turn it off

It is on by default. Add `settlements=0` to the URL to get the old Units view (even groups of 30 / 60 / 300 at random spots in the cell),
e.g. `/?mode=units&lat=41.9&lon=12.5&zoom=7&settlements=0`; `settlements=1` still works and changes nothing.
The flag is read once per page load (the grid worker caches by year only), so reload to switch.
Grid ignores it. With `settlements=0` the Units path is byte-for-byte the old one.

### Seasonal scenarios (removed 2026-11-28)

`?seasons=1` (June / December gathering and pasture scenarios) was removed in the 2026-11-28 flag review and its code deleted;
the parameter is no longer read. Groups stay where the year-round model puts them.

The separate **Day / night** control is available without flags and starts off.
It shades the background using today's UTC instant, refreshed every 20 seconds,
and [NOAA's annual solar declination](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF). It shares that instant and the mean-solar-time
approximation with the local sun clock (no equation-of-time correction). The clock
uses latitude for daylight/night, including polar days. Historical time and the
seasonal scenario never change that live sun. A per-fragment inverse of deck.gl's
common-space projection handles flat and globe surfaces; ground and plants inherit
the same colour-scaling extension, preserving
baked hillshade and leaving people's firelight readable. Civil twilight blends to
22% brightness at six degrees below the horizon.

Unit tests cover solar geometry, polar days, leap days, seasonal population
conservation and fixed groups.

## Where groups sit in a cell (2026-11-19)

With the flag on, group *k* of a cell sits at the cell's *k*-th ranked spot: flat ground, near fresh water, near the year's coast, never in
the sea or a lake at that year's sea level (`siteRanking.ts`, [site terrain](site-terrain.md)). Scrubbing time does not move a group unless
its cell's coast changes; cell totals, group ids, counts and sizes are unchanged. The rule is modelled, the exact spot imagined, and "How
we know this" says so. `?sites=0` (with the flag) keeps the old random positions, for comparison. Groups in the sea fell from 1.8 % to 0.4 %
(1900 CE, against Natural Earth); not zero, see the doc for what is left. First load of a year costs more in the worker (once per page).

## The steps in code

`footsteps-web/components/footsteps/layers/settlementUnits.ts` answers one question per step: `countGroups` (how many groups a cell holds),
`leaveOut` (cells ice or past water leaves no ground in), `drawGroups` (each group's analog, relative size and way of moving), `sharePeople` (the
cell's people over its groups) and `placeGroups` (where each goes). Each cell has three random streams, seeded by its id; the order of the
draws in each is part of the map. `settlementUnits.test.ts` tests each step, and `settlementUnits.pin.test.ts` holds every output array over
a made-up world (`settlementUnits.testkit.ts`): update its snapshot only when the map is meant to change.

## How many groups a cell holds (2026-12-25)

A cell with at least one group's people keeps its exact total, split into groups. A thinner cell holds **one whole group with probability people ÷
group size, otherwise none** (`groupsIn` in `settlementUnits.ts`), by a draw fixed for that cell, so a neighbour's change never adds, removes or moves
its group. Expected people over an area stay right; one thin cell's do not. The totals on screen come from the population image, not from the groups.

Before this every populated cell got at least one group. At 19,835 BCE that drew 1,259,694 groups of about 3 people, one per 5′ cell: rows, an even
carpet, and people everywhere. Now it is 110,276 groups of about 35.

**Zooming in.** The far-out fires hand over to groups at zoom 5.6 to 6.4, each to a group of its own cell in the same place
([zoom-to-a-camp](zoom-to-a-camp.md)). `groupsShown` (`hooks/peopleView.ts`) draws only as many groups there as keep
the marks on screen about level with the fires, then adds the rest evenly up to zoom 8 (`ALL_GROUPS_ZOOM`). Each group appears at its own fixed zoom, and
while few are drawn each is brighter. An empty view says "Thinly peopled" when people live there but no group falls in it (`lib/emptyView.ts`).

**Ice-age abandonments** (`ABANDONMENTS` in `lib/firstSettlement.ts`) are boxes on sites' dates, so their edges are not findings. People thin out over
`ABANDONMENT_FADE_KM` (300 km) outside each box instead of stopping on a line; the distance is a drawing choice.

## Households and a regional group (2026-11-20)

Part 3 of research 0012 "Recommended first build" ([research](../research/0012-group-structure/research.md), "2. Nested levels"). Both are behind the flag
only; without it the default path is unchanged. "How we know this" says: households are imagined in layout, the regional group's people are modelled and
its edge imagined.

**Households (street zoom, where individuals are footprints).** `layers/households.ts`. With the flag, `peopleGen.ts` packs a group's people into
households instead of the default random "hearths": sizes 2-7 with a mean of 4.51, inside Binford's 4.48 (95 % CI 4.31-4.67; Hamilton et al. 2007, *Proc R Soc B* 274:2195, Table 1, as
cited in research 0012). People fill households in order; household 0 stands on the group's spot (the ranked spot from [site terrain](site-terrain.md)), the rest on a sunflower spiral, 40 m apart (camps, bands) or 60 m (villages), members within 4 m of their household's centre. All spacings are
**imagined**: research 0012 found no data for households per camp or house spacing. Everything is a pure function of the group's position, and the
household sequence never looks at the group's size, so person *i* keeps their household and place when a group grows or shrinks (`peopleForMorph`'s steady/leaving/entering split is unchanged). The three random draws each person takes are kept,
so age, sex, role and footwear come out exactly as without households; only the standing place differs. Name tags and the footprint gait read `Person.position` as before. Households are legible from about zoom 14; at the first street zoom (12.5) a group still reads as one cluster.

**Regional group (hover or selection only).** `lib/regionalGroup.ts`. The data gives sizes, not who belonged to whom (research 0012), so membership is a modelling
choice: a block of the 5' cell grid, 2^level cells a side, aligned so blocks nest and never depend on the year. The level is the smallest whose block holds
about 840 people (Binford regional population 839, CI 736-954). A block over 3,360 (840 x 4, one level up) falls back to the level below; **no regional group is modelled** (no line, no tint) where one cell already exceeds 3,360 (a 1900 CE town), or where even a 5.3° block holds under 100 people.
So a group's block is the same in every year **at the same level**; the level (and so which groups share a block, and the people count) follows the year's population. Until 2026-11-28 a soft
tint (14 nested, inset, faint fills) marked the block under the cursor; it read as a stray light following the mouse, so it was removed. The place card gets "Regional group ≈ N people" (two figures, *modelled*).

Tests: `households.test.ts`, `peopleGen.test.ts` (same people and head count, households of 2-7 averaging about 4.5, person *i* independent of group size, the morph contract), `regionalGroup.test.ts` (block nesting, same block across years, fall-back and "none" cases), `hoverCard.test.ts`.

Browser check: `node footsteps-web/scripts/verify-households.mjs http://localhost:4444 /abs/evidence/dir` (production data proxied; runs headed). Captures a forager band at 11,000 BCE (the Natufian Levant, the densest
modelled block: individuals need a group of 15 or more, which sparse deep-time cells never reach, e.g. Ohalo II at 21,000 BCE) and a 1500 CE village (Nile near Luxor), flat and 3D, at zoom 12.6 and 15.5, plus the hover tint and card at zoom 9. On an M-series Mac with a 120 Hz display
every street-zoom scene held 110-120 fps with households on (one 3D village run measured 93 fps once, 120 on the rerun); no browser errors. The default-path screenshots at the close zoom show an empty patch because default groups stand in other places, so they are not a like-for-like frame-rate comparison.

Not done: the regional group is not a polity (no names, borders or hierarchy beyond one level); dense places show no regional line; membership is not tested against real data (none exists); households per camp is a consequence of group size and the 4.5 mean, not a measurement.

## Farm layouts and the largest settlement (2026-11-20)

Parts A and B of research 0012 "3. Farmer settlement hierarchy" ([research](../research/0012-group-structure/research.md)), behind the flag only. Legend line says: farmers' groups follow
their analogs' settlement patterns (modelled, places imagined); the largest-settlement exponent is an assumption (imagined).

**A. Layouts by EA030 (map geometry).** `layers/settlementLayout.ts`. Each farming group already takes its size from one of its region's three analog societies; it now also takes that
society's EA030 pattern as a layout (`lib/settlements.ts` `layoutOfPattern`: 5 dispersed homesteads, 6 hamlets, 7 villages/towns and 8 complex permanent are *nucleated*; 1-4 and a missing code keep the plain ranked spot,
same as nucleated). The cell's ranked spots ([site terrain](site-terrain.md)) are still the "where":

| Layout | Group *k* goes to |
| --- | --- |
| nucleated (villages) | the best-ranked free spot: villages stand apart, each on a good place. This is exactly what every group did before layouts |
| dispersed | the free spot farthest from the groups already placed, among the 8 best-ranked: farmsteads scatter |
| hamlet | the first hamlet takes the best free spot; the next ones stand 0.05-0.07 of a cell (about 450-650 m) from it, off water: a tight cluster |

A group's place depends only on the cell and the groups before it, so adding groups leaves earlier ones where they were. Only positions change: cell totals, group counts, ids, sizes and kinds are untouched (tested).
Bands, camps and glows are unchanged; `?sites=0` keeps the old random positions. **What the catalog actually says** (check against `public/settlements.json`, farming profiles): NW Europe, Rome and the Nile are
all villages/complex (EA030 7-8), so they look the same as before; the farming analogs are 64 % nucleated, 16 % hamlets and 8 % dispersed worldwide, 11 % mobile/impermanent. Hamlet country is the Sahel and Hausaland, parts of
SE Asia (Luzon) and Pacific islands; dispersed share peaks at about a third in tropical Asia, Melanesia and the Amazon (pure only for a few thinly peopled boxes). The task's expectation that NW Europe is dispersed
was a guess; the catalog does not say so.
Not done: street-zoom household spacing does not vary by layout (peopleGen.ts reads only the group's kind); each cell is capped at 4 farming groups, so "dispersed" is four marks spread over the cell, not twenty farmsteads.

**B. Largest settlement (hover card only, never map geometry).** `lib/rankSize.ts`, `hooks/useLargestSettlement.ts`. The card line reads "Largest settlement ≈ N in ~590 km", its hover text "a tail of bigger and
smaller villages, exponent *q* assumed (imagined) · modelled", where the block is the 64 x 64 cell block (5.3 degrees) round the cursor, aligned with the regional-group blocks and year-independent.
The model: the block's farming and town people P (HYDE way of life Farmer or Urban) live in n = P / m settlements, where m is the mean group size of the cell's region analogs (`profileAt`); settlement *r* has
size S1 / r^q, summing to P, so S1 = P / H(n, q) (generalised harmonic number, Euler-Maclaurin). The answer is never below the largest named city in the block (Reba et al. 2016, population interpolated by `cityPopulation`;
then the card names the city) nor below the largest HYDE town cell (drawn as one glow), so the card never calls a place smaller than the one under the cursor. No line before 10,000 BCE, with no farming people in the block, or fewer
than one analog village's worth of them.

**The exponent is an assumption.** Research 0012 found no pre-industrial value, and one finding against the idea (Europe's city sizes followed Zipf's law only after about 1500). What the sources support is the shape: archaeological
rank-size curves are usually convex, flatter at the top than z = 1, more so where places are loosely integrated (Johnson 1980; Drennan & Peterson 2004). So q is below 1 and ordered by integration: **0.6 dispersed, 0.7 hamlets, 0.8 villages and towns**
(`RANK_SIZE_EXPONENT`), mixed by the region's analog weights and rounded to 0.05 (`regionExponent`), one value per 5-degree region. I tuned the three numbers by eye so that, in NW Europe and Hausaland in 1500 CE, the tail's biggest place is of
the order of the biggest known cities (Paris, Kano), not a multiple of them: at 0.9 it was 350,000 and 120,000 people there. That is a calibration to two places, not a fit. Sample lines at 1 CE-1900 CE: Rome 800,000 (the named city), Nile
(Luxor block, 1000 CE) 22,000, NW Europe 1500 200,000, Hausaland 1500 71,000, Luzon 1500 5,400. Treat the figures as illustrative.

Tests: `settlementLayout.test.ts` (rank order, scatter vs cluster, no sea, prefix stability, totals and ids conserved through `buildSettlementUnits`), `rankSize.test.ts` (harmonic sum, bounds, exponent mix, city and town floors, block edges, null cases), `hoverCard.test.ts` (row text, height).

Browser check: `node footsteps-web/scripts/verify-layouts.mjs http://localhost:4444 /abs/evidence/dir` (production data proxied; headed) hovers Rome, the Nile, NW Europe, Hausaland, Luzon, New Guinea highlands and the Amazon at zoom 9-10 and records the card line, whether
"How we know this" explains the layouts and that the card fits the viewport; with `SUFFIX=-before` and the layouts temporarily forced to nucleated it takes the comparison shots.
## Holocene foragers far from recorded foragers (2026-11-28)

The regional mixes rank analogs by distance and way of life only (no climate), so where no foragers were recorded nearby a
forager cell borrowed analogs from far away: Mesolithic Britain and France got Greenland Inuit (snow houses) and 1840s Latvian
fishing villages of 150, the Natufian Levant and the Green Sahara got Congo forest Mbuti, Jōmon Japan got St Lawrence Island Yupik.
Each regional profile now carries `km`, the distance from the 5° cell's centre to its nearest analog (`settlements.py --regions`
rebuilds only the regions, keeping the shipped cities). From 10,000 BCE a forager cell whose `km` is over `FAR_FORAGER_KM`
(1,000) takes the climate-matched Binford mix for the year, exactly as deep time does (`lib/settlements.ts`), read from the
year's habitat tile (about 70 KB, now also fetched for HYDE years; without it the regional mix stays). Bands there drop from
150 to about 10-50. Near analogs keep the region (Arctic Inuit, Australia, the Kalahari, the Northwest Coast, California, the Amazon).
A modelling choice: climate is a better guess than a society 3,000 km away, still not the past.

Close-up shelters add dug types for Natufian, PPNA, Jōmon, European Mesolithic, Linear Pottery and Yangshao houses
(`ARCHAEOLOGICAL_TYPES` in `lib/dwellings.ts`, each cited), and keep snow houses to Arctic Canada and Greenland from 500 BCE
(`SNOW_HOUSES`): elsewhere a climate-matched Inuit analog's snow house is drawn as a hide tent (Ice Age France, Yakutia).

Herding camps: the herder mixes reach far too (the Andes drew Wayuu, Fulani and Maasai; upland Britain and the Alps drew Saharan
Chaambra tents). Two cited types cover them, Andean puna herders' stone houses with grass roofs (Flannery, Marcus & Reynolds 1989)
and European stone-and-turf shielings (Bil 1990). An analog's cloth tent becomes the tent of the place (`clothTent`, Faegre 1979):
felt yurt in Inner Asia, cloth lavvu in Sámi country, black goat- or yak-hair tent from the Sahara to Tibet (Bedouin-country
camps drew white yurts before). A camp with no house record outside those belts is a mat hut, not a yurt.

## Shelters in the close-up (2026-11-21)

Part of the close-up scene goal ("structures where groups live"). **On by default** since 2026-11-28 (`?shelters=0` off); it draws one dwelling per household at street zoom (11.5 and closer, on the flat map's 3D relief; not on the globe, with `?close3d=0` or `?settlements=0`).
Three layers, kept apart in "How we know this" and the hover line:

| What | Status | How |
| --- | --- | --- |
| The **type** (shape and material) | **modelled** | the house codes of the analog society the settlement model drew the group from: Ethnographic Atlas EA079 plan, EA081 walls, EA083 roof (`public/dwellings.json`); or, in two cases, a cited dug type |
| **Where** each dwelling stands | **imagined** | at its household's centre: the same places `layers/households.ts` puts the people (one dwelling per household of about 4-5, so a band of 30 has about 7) |
| Size, colour, how many roofs a town gets | drawing choices | `SHAPE_SIZE`, `MATERIALS` and `townRoofs` |

**Data.** `Units.society` (a `Uint16Array`, `NO_SOCIETY` = none) carries the analog society each group was drawn from through `buildSettlementUnits` → `sliceUnits` → `buildUnitMorph` (`info.society`) to the main thread, as an index into `public/dwellings.json`:
`[id, name, year recorded, plan, walls, roof]` rows for the 425 societies the catalog names, 15 KB, plus the Atlas's code labels. The catalog itself (4 MB) is unchanged. Regenerate with
`python3 footstep-generator/anthropology/settlements.py --dwellings` (reads the committed catalog and `ethnography.json.gz`; no raw Reba files needed; the full build writes it too). 53 of the 425 societies (Binford-only hunter-gatherers, mostly) have no house codes at all: their groups get a plain default for the kind of group (band: brush dome, camp: felt tent, village: thatched gable) and the hover line says so.

**Type rules** (`lib/dwellings.ts` `shelterSpec`, pure and unit-tested), first match wins:
1. An *archaeological type* covering the place, era and kind of group (`ARCHAEOLOGICAL_TYPES`, two of them, each a box, a date range and a source):
   mammoth-bone and hide huts for bands on the mammoth steppe (lat 44-62, lon 15-140, 45,000-10,000 BCE; Mezhyrich, Mezin, Kostenki: Pidoplichko 1998, Soffer 1985), and flat-roofed packed mud-brick houses for farmers in Anatolia and the Levant (lat 30-42, lon 25-50, 8500-5000 BCE; Çatalhöyük: Hodder 2006). One dug site stands for a region and era, which the hover line says.
2. The analog's codes: roof of ice or snow, a dome (igloo); semicircular plan, a windbreak; hide or fabric walls or roof, a yurt for herders and felt, a cone for foragers' hides, a ridge tent where rectangular;
   circular, elliptical or polygonal plan, a drum (solid walls) or a dome/cone (walls and roof one); rectangular or courtyard plan, a gable, or a flat-roofed block where the roof is clay or earth. The colour is the roof's material (else the walls').
3. Otherwise the kind of group's default.

Six shapes (windbreak, dome, cone, drum, gable, block; flat-shaded `SimpleMeshLayer` instances, one layer per shape, colour per instance) so it stays cheap.

**Towns and cities.** A glow cell (the model's urban way of life) or a named historical city (Reba) is a dense cluster of roofs round its spot: `townRoofs(people)` = 2.2 × √people, 8 to 900, on a jittered sunflower inside `townRadius` = 12 m × √people, at most 3 km, each roof standing for an equal share of the households (the hover line says how many).
A glow cell has a society and uses its type; a named city has none, so its roofs follow `townMix`, a four-row table over regions and eras (the Roman world: tiled gables among stone blocks; the Near East: flat-roofed mud-brick; East Asia: grey-tiled gables; the Americas: stone and mud blocks; elsewhere thatch and timber), labelled as guessed from region and era.
Nothing is drawn where the model puts no group: a zero-people endpoint, or a cell with no unit, city or glow, draws no roof. A thin cell's unit (under 15 people: one whole group with probability people ÷ group size, `units.ts`) *is* a group, so it gets the dwellings of a typical one of its kind (`nominalPeople`: band 30, camp 60, village 300), and since 2026-11-24 its members too (`nominalPeople`, now in `peopleGen.ts`): sparse deep-time cells (Ohalo II, Mezhyrich) show roofs and walkers, where before they showed roofs alone and a band seemed to vanish when zoomed right in. Roofs are read at the nearer data year, like the people.

**On the ground.** The roofs ride in `Close3DLayer` (its dwellings feature, `layers/close3d/shelterFeature.ts`, from `hooks/useCloseUp.ts`): each tile samples its Terrarium height under every dwelling (× the relief's exaggeration, on the highest of the four mesh vertices round it, 1 m up, so the 4-pixel-step relief does not cut the floor) and drops those the year's world (`lib/worldAt.ts`) calls sea, past water or ice.
A dwelling is never drawn under 6 px across (`lib/dwellingLook.ts`): at zoom 12 a 5 m hut is a fraction of a pixel, so it is enlarged (real size from about zoom 16). **At village zoom it still cannot be read**, mostly because the people marks cover it; `?dwellings=big,roofs,yard` previews three remedies for Will to judge ([research 0023](../research/0023-dwellings-village-zoom/research.md)); they fade in with the people (zoom 11.5-12.5). Hover one: the left column says "Modelled: ... like the X, recorded 19xx: circular plan; walls and roof one, of grass" (or the dug type and its source, or "no analog society was recorded for this city"), "Imagined: ..." and "The ethnographic present is not the past".

**Known, not mine:** with the flag off, Rome at 100 CE zoom 12 draws the ground as sea almost everywhere (only hilltops dry), so the city's roofs, which skip water, show on a few islands there; the relief, not the shelters, floods it (see the `rome-off` screenshot). A dwelling picked at zoom 16 in Mongolia was not drawn in one headed run (the ground tiles had not drawn after the scroll-zoom); at Mezhyrich zoom 15-16 the domes and the hover card were fine.

Tests: `lib/dwellings.test.ts` (type choice for each code family, the dug types, town mixes, the hover words), `layers/shelters.test.ts` (one per household, standing where the household's people stand, nothing for sparse or empty groups, determinism, prefix stability, town roofs, meshes), `settlementLayout.test.ts` (society through units, slice and morph), `test_settlements.py` (the table is the catalog's societies).
Browser check: `node footsteps-web/scripts/verify-shelters.mjs http://localhost:4444 /abs/evidence/dir [scene]` (production data proxied; headed) at Ohalo II 21,000 BCE, Mezhyrich 15,000 BCE, Çatalhöyük 7000 BCE, Rome 100 CE, the Mongolian steppe 1000 CE and the Amazon 1000 CE, with and without the flag.

## Towns and cities: lanes and walking people (2026-12-17)

Before this, a town (a glow cell) or a named city drew roofs and no people. Now each has an **imagined** plan (`lib/townPlan.ts`, pure, seeded by the town's spot):
a market square at the town's spot and a few straight lanes out of it (about 4 under 5,000 people, 6 under 50,000, 8 above), running past the last roofs
into the fields. Will chose this over region-and-era street plans and over no streets (2026-12-17).

From 2026-12-19 each town draws its **form** from its own seed (`TownForm`), so neighbouring towns no longer share one plan:
- **lanes all round** (4 in 10): 3 to 9 lanes at uneven gaps, each ending at its own distance;
- **one road through** (2 in 10): a road straight across the town, its two halves the long lanes, with 2 to 4 short side streets;
- **a cross** (2 in 10): two roads at right angles, with short diagonal lanes in a big town;
- **a fan** (2 in 10, towns under 20,000 only; a bigger city that draws one is radial instead): lanes on one side of the market only, over 200 to 260 degrees (a town against a river, a shore or a hill, imagined);
  its middle's roofs stay on that side.

The market's size, the share of roofs packed round it (20 to 35% in a town on one road, 35 to 55% otherwise) and how far each lane's roofs run (`reach`) are seeded too. Through roads run 400 m into the
fields; side streets stop 60 m past their last roofs. Lanes stay at least about 17 degrees apart, so the roofs between them fit. All imagined, none from a
plan of a real town.

- **Roofs** (`shelters.ts` `sheltersForTown`) are moved off the lanes and out of the square (`clearOfLanes`); count, order, types unchanged. Town gardens likewise.
- **On the ground** (`fieldShapes.ts` `townWays`): the lanes are 8 m worn paths and the square is trodden earth, drawn above the fields (paths, village tracks too, now sit a little higher in `fieldsDrape.ts` so they show over farmland).
- **People** (`peopleGen.ts`): a town shows a **thinned crowd**, `townPeopleDrawn` = everyone in a small town, then about 12 × √people, at most 3,000 (a town of 10,000 shows 1,200). Will chose this over drawing the full count near the viewer. The person card says so: "Trader in a town of about 120,000 people, 3,000 drawn". Person *i* lives at a doorstep on a seeded lane (longer lanes get more people), a seeded share of the way out (`doorstepOf`), so it never depends on how many are drawn and the morph contract holds. Named cities get people too (`layers/groupsInView.ts` `cityTowns`). Town roles are imagined (farmers 3 in 12, traders, artisans, potters, weavers, smiths, porters, water carriers, labourers); ages use the generic table.
- **The view's cap** (`MAX_PEOPLE`, 40,000): bands, camps and villages are drawn in full first and towns share what is left, each thinned by the same factor (`allotDrawn`), so a view full of towns draws every town thinner rather than dropping some, and towns never push a village out.
- **Build time and the cache** (2026-12-20): each group's people are kept from one build to the next (`PeopleCache` in `peopleGen.ts`), so a pan that leaves the view box generates only the groups new to it, and a kept person is the same object, day plan and all. A new data year, camp layout or river file starts again. 40,000 people in headless Chromium on an M5 Pro: about 15-30 ms from scratch, 4-10 ms after a pan that keeps most groups; with the CPU slowed 4×, about 50-90 ms and 12-25 ms. Time it with `node scripts/time-people.mjs` (in `footsteps-web/`), not in Jest, which runs this code several times slower (the 170 ms once written here was a Jest figure).
- **Their day** (`lib/routine.ts`, town way): every trip runs along the person's own lane, in to the market (they stand in the square), out past the edge to the fields, to water (the market's well or out past the edge), or to neighbours. Odds and hours are imagined (no pre-modern town in `time_use.yaml`); more adults go out on a day than in a camp (0.77 vs 0.62). A trip is still one distance and one bearing, so the footprint shader is unchanged.

- **Off the roofs** (2026-12-19): a doorstep is now inside the lane, 1.6 to 3.4 m from its middle (`DOORSTEP_SIDE_M`; the lane is 8 m wide and the roofs keep
  clear of it), and a town person's walk at home, at play and at the end of a trip is the same loop folded onto their lane: up and down it as far as before, with
  0.4 m of sway across it (`LANE_SWAY_M`, `gaitAt`'s `lane` in `lib/gait.ts`, the `instanceLane` attribute in the `PeopleLayer.ts` shader). Before, a loop of up to
  25 m round a doorstep beside the lane crossed the roofs.
- **One plan through a data-year pair** (2026-12-19): the people, the roofs and the lanes each blend a town's head count differently between two
  data years, and the plan depends on the head count (lanes, radius). All three now draw the plan for the larger of the pair's two years
  (`planPeople`, `planSize`), so a growing town's people stay on its drawn lanes; the plan changes only when the pair does.
- **At the market** (2026-12-19): a market trip ends a seeded way into the square along the person's lane, between its mouth and near the middle,
  so the square's people spread over it rather than heaping at its middle; water from the well still goes to the middle.
- **Their clothes** (2026-12-19): seen from above, a town's people wear dyed cloth (indigo, madder red, yellow, bleached linen, green) where the countryside wears
  earthy colours (`topClothes` in `PeopleLayer.ts`); in 3D (`?avatar=3d`) they take the wardrobe's town rows (docs/ops/avatar.md).

- **Out of the river** (2026-12-20): nothing of a town stands in a drawn river, but its lanes cross it ([close-up-scene.md](close-up-scene.md) "Rivers").

Not done: no Roman grid, no walls, no river front (quays, bridges), and the form ignores the real ground (a fan does not face a real river); a named city and a glow cell near it each draw their own lanes.
Tests: `townPlan.test.ts`, `shelters.test.ts`, `fields.test.ts`, `peopleGen.test.ts`, `routine.test.ts`, `gait.test.ts`, `wardrobe.test.ts`, `avatar.test.ts`.

- At street zoom (roof cells wider than about 6 px) the flat map's square grid of town roofs fades out, so the lanes, the 3D roofs and the people show; before, the grid ran straight across the lanes (seen in preview shots, 2026-12-18).

- From 2026-12-18 a town stands up to 2,400 roofs (was 900): about 45% (20 to 55% from 2026-12-19) packed round the market about 25 m apart, the rest in rows along both sides of every lane out to the town's edge (`townRoofSpot`, lib/townPlan.ts). Spread evenly over the whole radius, 900 roofs left a city of 450,000 with one roof per ~3 ha, and it read as woodland at street zoom. Gardens keep the old count. Hearths stay capped at 1,200.

## What changes

- **Named cities** (Reba et al. 2016, Chandler + Modelski, ≤1900 CE; from 1975 the GHS Urban Centre Database R2024A, see below) appear as cyan circles with
  a "modelled" population label from zoom 6. Each city takes its people from grid cells within
  100 km, nearest first; a city that cannot be filled shows "(budget limited)". Populations are
  interpolated only between observations ≤500 years apart and never extrapolated.
- **Regional mixes** (after 10,000 BCE): each 5° region and way of life draws group sizes from
  three nearest D-PLACE analogs (EA030 settlement pattern, EA031 community size).
- **Forager types** (before 10,000 BCE): the cell's climate (habitat WebP) picks a Binford
  climate bin; mobile bands, seasonal aggregation camps and settled groups are alternative
  shares of the same people. Mobility drives how much a mark roams. Storage is unknown.
- **Sizes** are long-tailed (truncated Pareto) draws, normalised so each cell's total is exact.

## Regenerate the catalog

`footsteps-web/public/settlements.json` is committed (a static model input, about 4.6 MB).

**Modern cities.** Reba stops at 1900. `footstep-generator/anthropology/modern_cities.py` merges the committed
`modern_cities.csv` (GHS-UCDB R2024A V1.2, JRC, CC BY 4.0: the 1,904 urban centres of at least 300,000 people in 2025,
populations 1975-2025 every 5 years) into the catalogue: a centre within 25 km of a Reba city, or of the same name
within 100 km, adds its figures to that city (588 do; Reba's 1900 figure then runs to 1975 at a constant growth rate, giving a 1950
figure: `cityPopulation` uses constant growth between two figures from 1900, `CONSTANT_GROWTH_FROM`, a straight line in people before; a straight line put
Dhaka at 6.0 M in 1950, constant growth gives 1.9 M, still unchecked against UN WUP), the rest are new `ucdb:` cities (1,316) with `fadeFrom: 1950`: they rise on a straight
line from 0 in 1950 to their 1975 figure (a fade-in, not a measured figure; the people stay in the cell grid until the city takes them) and have no figures
of their own before 1975. Only a Reba city with a 1900 figure is extended:
one whose figures stop earlier would be interpolated across the gap and gain people in years up to 1900. `settlements.py` runs the merge after a full
build; `python footstep-generator/anthropology/modern_cities.py` reruns it on the committed catalogue (idempotent);
`--extract GHS_UCDB_GLOBE_R2024A.gpkg` rebuilds the CSV. An urban centre is a whole conurbation: Shenzhen is inside
the Pearl River Delta centre GHS names Guangzhou (43 M in 2025). Research 0021.

```bash
python3 footstep-generator/anthropology/settlements.py --fetch   # pinned CSVs, MD5-checked
python3 footstep-generator/anthropology/settlements.py --check-sites /tmp/sites.json  # site probes
poetry run pytest footstep-generator/tests/test_settlements.py -q
```

Raw CSVs land in `data/raw/reba/` and are not committed. Rebuild after any change to
`deploy/budgie/api/ethnography.json.gz` or `analogs.py`; the catalog records the export's SHA-256. If the change only adds variables
the ranking does not read, check that `build_profiles` gives the same result with the old and new export and update only the recorded
hash (done on 2026-11-29). `--dwellings` also writes `public/groups.json` ([ethnography.md](ethnography.md#their-group-on-the-person-card)).

## Browser check

```bash
pnpm --dir footsteps-web dev
node footsteps-web/scripts/verify-settlements.mjs http://localhost:4444 /abs/evidence/dir
```

Captures Rome (flag on/off), Ohalo II at 21,000 BCE, and Grid/Dots with the flag, and, close in (zoom 9, flat map), the Nile near Luxor,
the Bay of Naples and Ohalo II with ranked spots (`*-ranked.png`) against the old positions (`sites=0`, `*-old.png`). It checks the placement line of "How we know this" too. It exits 0
against both `next dev` and a production build. (Until 15 Nov 2026 every `?mode=` deep link threw a
React hydration error, because `FootstepsViz` read the query string in its first render; it now
applies URL and cookie state after mount.) Any hydration error now fails the script.
