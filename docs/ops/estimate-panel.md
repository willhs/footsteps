---
id: estimate-panel
datasets: [hyde, krapp, beyer, spratt, terrain-tiles]
type: ops
purpose: "The 'Sources for this place and year' lines of the How we know this panel: what they say, where the words come from, and how to add one"
updated: 2026-12-25
---

# Sources for this place and year

One way of answering "how sure is this?": instead of drawing uncertainty on the map, the **?** in the map controls opens "How we
know this" ([hud.md](../design/hud.md)), and these lines unfold at its foot. The place card says what is here; these say how we know, for the year on the slider and the place under the cursor (else the clicked
spot, else the map centre). One line per part of the map, in the order it is built (people, where in the region, between data
years, way of life, groups close in, coasts and land, climate): an icon, a short label, the source in a few words and one
trust word (its meaning on hover). Click a line for the method and why. Known problems at the place show as 📍 lines.

It was a panel of its own (`?explain=1`) until 2026-12-25. It draws nothing on the map.

## Where the words come from

`footsteps-web/lib/estimatePanel.ts` is pure and tested (`lib/estimatePanel.test.ts`); `components/footsteps/overlays/HowWeKnow.tsx` lays it out.
How its numbers are rounded and what each trust word means are `lib/estimate.ts`'s ([numbers-shown.md](../design/numbers-shown.md)).

| Line | Source | Confidence from |
|---|---|---|
| People | HYDE 3.5 from 10,000 BCE; the pre-HYDE model ([prehistory-population.md](prehistory-population.md)) before | spread of published world totals for the year (`lib/population_estimates.json`, research 0005): high/low under 1.5 fair, under 3 rough, else very rough. Before HYDE always very rough, with the model's low–high |
| Which cells | HYDE allocation weights | one step below the world total; notes modern borders before 1 CE and the doubtful continental split before 4000 BCE (research 0015, the human-timeline thread) |
| Between data years | the two people images either side | rough, very rough when they are over 500 years apart; hidden on a data year |
| Way of life | HYDE cropland and grazing, the domesticates gate | very rough before 1500 (land use is per-capita allocation), rough after |
| Groups close in | settlement model ([settlements.md](settlements.md)) | always "Illustrative" |
| Land and sea | Spratt & Lisiecki 2025 (with its 1σ), Krapp 2021, Terrain Tiles | rough while the sea is over 5 m from today's, fair after |
| Climate | Beyer, Krapp & Manica 2020 | rough |

📍 lines list, for the place and year, the corrections Footsteps makes (`correctionsAt`: islands before first settlers and ice-age abandonments from `firstSettlement.ts`, "no towns yet" from `firstCities.ts`, islands HYDE misses from `missingIslands.ts`), then known HYDE problems (`HYDE_CAVEATS`, research 0015). 13,000–3000 BCE adds a 🌍 "Continent totals" line for the Holocene re-weighting (`holoceneShares.ts`, research 0016).

## Adding a line or a caveat

Add a row to `HYDE_CAVEATS` (a rough box and years, the text, the source), or a function to `estimateLines`, and a test.
Keep the panel text-only: no bars, colours or numbers for confidence.

Screenshots of the lines in their old panel (1280 × 800): [1000 CE, first line open](estimate-panel/rome-1000.webp), [20,000 BCE](estimate-panel/lgm-20000bce.webp), [Australia 1500 CE with a place caveat](estimate-panel/australia-1500.webp).
