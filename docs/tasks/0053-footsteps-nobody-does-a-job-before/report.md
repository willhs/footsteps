---
id: task-0053-report
type: note
purpose: "Nobody does a job before it existed: the one dated list of roles, what changed for whom, what is still unsourced, and how it was checked"
updated: 2026-12-31
---

# Nobody does a job before it existed (31/12/2026)

Spec: [task.md](task.md).

Before this change only two roles were guarded: the potter before pottery, and the village herder before herd animals. Now
one list, `footsteps-web/lib/roleFacts.ts`, says what each role needs and where that date comes from, and
`layers/peopleGen.ts` reads it.

## The list

| Role | Needs | Date from |
|---|---|---|
| farmer | a crop | `lib/waysOfLife.ts` `arrivedAt` (the food model's dated claims) |
| herder | a herd animal | the same |
| shepherd | sheep (drawn beside the role) | `keptAt`: sheep claims; where a cell has none, goat, then cattle claims |
| milker | an animal people milk: any herd animal but the llama | `keptAt`; D-PLACE (below) |
| potter | pottery | `lib/avatarWork.ts` `potteryFrom`, by region |
| every other role | nothing dated | |

A role that is not possible yet is swapped in the group's list for one that is: a herder for a shepherd or milker, a farmer for
a village herder or potter, an artisan for a town potter. The draw itself is untouched, so the same place and year shows the
same people, and everyone whose role was possible keeps it.

Not the llama for milking: D-PLACE's [Ethnographic Atlas](https://github.com/D-PLACE/dplace-dataset-ea) (`cldf/data.csv`,
read 30/12/2026) has the Inca keeping camelids (EA040) with milking "absence or near absence" (EA041).

The narrower questions have their own grid, `lib/livestockGate.json`, written by `footstep-generator/food/gate.py`. Population
data was not rebuilt, and the card atlas and its gate file are unchanged.

## What follows from a role

- **Tack.** A camp with no animal to ride or harness (horse, donkey, camel, reindeer) now says "mending ropes", not "mending tack".
- **The weaver's picture.** Before 7000 BCE the drawn (SVG) portrait held a spindle; it now holds a basket. The 3D figure already did.
- **The herder's card icon.** It was a goat everywhere. It is now a goat only where one had arrived, and a paw print elsewhere.
- **Which claims date a sheep or a goat.** Each uses its own animal's claims. A cell with none uses the other's, then the cattle
  claims: South India, New Zealand and South-East Asia have no sheep or goat claim, and that gap is not evidence of none.
  Horses, donkeys and camels never count, so a place with only those (Japan, Korea, southern Siberia in these tables) has no
  shepherd and no goat. So the Sahara and Egypt get both from 5000 BCE, not with the earlier cattle, and the North American
  plains from 1800, not with the horse in 1700.
- **Tools, trips and the day plan.** Walked by the test below; nothing else was early.

## Who changed

Counted on a 3° lattice of 1,717 land points, every year with a people image (129 of them, 100,000 BCE to 2025), one group of 60
for each way of life the map allows there: 19,197,720 made-up people. These are counts of that sample, not of the map's people.

| Way of life | Role | Before | After |
|---|---|---|---|
| herding camp | herder | 515,183 | 554,959 |
| herding camp | milker | 171,655 | 166,857 |
| herding camp | shepherd | 172,880 | 137,902 |
| every other | every other role | unchanged | unchanged |

39,776 people changed role. A second comparison, person by person and field by field, put all four kinds of group on a 9°
lattice (18,576,000 people, land or not): only roles differ, apart from the two new flags, and only herders, shepherds and
milkers have a new one.

| Region | Was → is | People | First year | Last year |
|---|---|---|---|---|
| Andes | milker → herder | 4,278 | 4000 BCE | 1500 |
| Andes | shepherd → herder | 3,454 | 4000 BCE | 1500 |
| Americas | milker → herder | 520 | 0 | 1500 |
| Americas | shepherd → herder | 1,485 | 0 | 2025 |
| Arctic | shepherd → herder | 10,660 | 0 | 2025 |
| Steppe | shepherd → herder | 6,154 | 4000 BCE | 2025 |
| East Asia | shepherd → herder | 3,844 | 1000 BCE | 2025 |
| Africa | shepherd → herder | 1,940 | 6000 BCE | 2025 |
| Nile | shepherd → herder | 14 | 6000 BCE | 6000 BCE |
| Mesoamerica | shepherd → herder | 2 | 1500 | 1500 |
| Other (mostly Siberia) | shepherd → herder | 7,425 | 1000 BCE | 2025 |

Rows that run to 2025 are cells with no sheep, goat or cattle claim: Alaska and the Arctic (reindeer), Japan, Korea, Manchuria,
southern Siberia and part of central Africa (horses or other pack animals). Real flocks or cattle are kept in some of these
today; the tables do not say so.

One case is outside that sample. The map classes groups by data year while roles read the year on the slider, so between two
data years a camp can be on screen a little before its herds' date. Its herders, shepherds and milkers are then gatherers.

Not in those counts: 591,060 people of the sample are in a camp that now mends ropes where it mended tack; 467 of 434,789
weavers lived before 7000 BCE, so their drawn portrait changed; and 162,506 of 705,705 herders show a paw print where they
showed a goat.

## One place, before and after

![Before and after: an Andes camp in 1000 CE, and a weaver's portrait in 8000 BCE](before-after.webp)

The same man in the same camp near Lake Titicaca, 1000 CE: a shepherd before, a herder after. The people field under it is made
up (`scripts/made-up-world.mjs`), so this shows the code, not real population data. The stick held differently is the figure's
animation, not a change. Below, the drawn portrait of one weaver in 8000 BCE.

## Unsourced, left as they were

No source was opened and checked for these, so none is gated. PubMed, doi.org and Crossref were blocked on the build machine,
and nothing seen only in a search result was used.

| What | The doubt |
|---|---|
| smith, and bronze on the farmer's drawn blade and on ornaments | Towns can have a smith before their region worked metal, most likely in the Americas. `METAL_AFTER` is already labelled a chosen date. |
| milker | An animal to milk being kept does not show when milking began there. |
| sheep and goats | Where a cell has neither claim (South India, New Zealand, South-East Asia), the shepherd's sheep and the herder's goat are dated by the cattle claims. No source for either animal there. Where only one is claimed (much of West Africa has goats only), it dates both pictures. |
| horse-only places | Japan, Korea and southern Siberia now have no shepherd at all, because no claim there names sheep, goats or cattle. Milkers stay where horses are claimed (mare's milk), undated like other milking. |
| fisher's harpoon | Older than every group on the map in most places, not checked. |
| baskets (forager, gatherer, child, builder) | The same. |

Papers to open next, neither read nor used: Evershed et al., Nature, doi:10.1038/nature07180 and Dunne et al., Nature,
doi:10.1038/nature11186 (milking); Aldenderfer et al., PNAS, doi:10.1073/pnas.0710937105 (Andean metal).

## Limits

- A card opened by a click keeps the person as clicked while the year is moved, role included, as it did before. The card
  shown without a click is re-read, the two new flags included (`lib/featuredPerson.ts`).
- The food claims are 1° cells and coarse. "Mending ropes" also shows where the tables have no riding or pack animal (much of
  central and southern Africa, South India, South China and South-East Asia), including places that yoked cattle.
- `potteryFrom` is one date for each of a few large regions; it is reused as it was.
- Town farmers in seven named cities still have no crop in the arrival table, as
  [task 0049's report](../0049-footsteps-routine-ts-one-table-of/report.md) lists.

## Checks

- `lib/routineEras.test.ts` walks one place for each region and mix of what had arrived, every year with a people image, and
  fails on a role, tool, animal (the card's goat included), trip or hearth word before what it needs. It keeps its own list of needs, so editing the app's
  list cannot quietly pass. `lib/roleFacts.test.ts` checks places either side of each rule.
- With the milker row removed, the walk fails: "has a row in the list of roles" reports `milker`, and llama herders are
  milkers again (`andes -4000: herder milker the role needs milk`). `lib/routineEras.proof.mjs` keeps that broken example
  one for the tack and one for the goat:
  `node footsteps-web/scripts/prove-guards.mjs role-row-dropped tack-unguarded goat-on-any-herd`.
- **Speed.** `peopleForGroups` timed in plain Node, one version per process, main and the change alternating, 40,000 people in
  400 groups, 16 cores, load 6 to 9. The change against main, median: Near East camps and villages -3.0%, Andes -0.7%,
  Europe -13.4%; main against itself: +1.8%, -1.8%, -2.7%. So it is not slower; the negative figures are within the scatter of
  repeated runs, not a speed-up claimed. The first of the two such runs (load 9 to 17) was noisier: Near East median +14.0%
  with main against itself at -9.8%, and every 10th percentile within 4.3% of main. Runs that read the change from its
  worktree directory were thrown out, as a copy of the same code beside main's matched main.
  These runs came before the sheep and goat dates were split, which adds one grid lookup per group and none per person.
- First-load JavaScript stays within its budget.
