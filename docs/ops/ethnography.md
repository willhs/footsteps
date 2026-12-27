---
id: ethnography
datasets: [dplace, seshat, hyde, krapp, beyer]
type: reference
purpose: "The D-PLACE ethnographic export and the 'nearest known analog' function: sources, variables, method, limits, and how the day API prompt uses them"
---

# Ethnography: the nearest known analog for a place and way of life

Many of the [constants of human life](../philosophy/human-constants.md) have cross-cultural data in
[D-PLACE](https://d-place.org). This is a first test of one idea: for a place, a year and a way of life,
name the three recorded societies that lived most like it, with a score. It is **a comparison, not a
reconstruction**. The day API reads it for "Imagine their day" ([below](#in-the-day-prompt)); the map and portraits do not.

Code: `footstep-generator/anthropology/ethnography.py` builds the export, `deploy/budgie/api/analogs.py` ranks it (in the API directory so the
day API image ships it; `ethnography.py` re-exports it). It extends the anthropology atlas, see below.
Tests: `footstep-generator/tests/test_ethnography.py`. The app reads it too, for [their group on the person card](#their-group-on-the-person-card).

```bash
poetry install
poetry run python footstep-generator/anthropology/ethnography.py fetch     # 5 zips (~17 MB) -> data/raw/dplace/
poetry run python footstep-generator/anthropology/ethnography.py           # -> deploy/budgie/api/ethnography.json.gz (0.2 MB, committed)
poetry run python footstep-generator/anthropology/ethnography.py coverage  # societies per world region, per constant (below)
poetry run python footstep-generator/anthropology/settlements.py --dwellings  # -> footsteps-web/public/dwellings.json, groups.json
poetry run pytest footstep-generator/tests/test_ethnography.py -q
```

`FOOTSTEPS_RAW=/some/dir` reads and fetches the raw zips somewhere else (a job workspace, where `data/raw` is a link to the primary
checkout). `fetch` takes each dataset's `main`; to reproduce the committed file, download `archive/<commit>.zip` for the commits in
`datasets.*.commit`.

## The ethnographic present is not the past

Every result carries this, and the function cannot return one without it (`CAVEAT`):

> The ethnographic present (about 1850-1950) is not the past. These societies were described by
> outsiders, often under colonial pressure and with trade goods, missions and guns already in play.
> They show one way a kind of life has worked somewhere, not what happened here.

Each analog also says how many years after the asked year it was recorded (`gap_years`; 7,900 for
foragers in the Kalahari in 6000 BCE). 1,355 of the 1,404 societies are from 1800 or later (8 have no year); 41 are
older records, mostly 16th-18th century accounts of contact (Aztec, Inca, Huron) and five ancient ones (Babylonians 2000 BCE, Ancient
Egyptians 1400 BCE, Hebrews, Indo-Iranian, Romans). They say `historical account` instead of `ethnographic present`. A way of life before it is known anywhere
(farming before 9500 BCE, herding before 8500 BCE, cities before 3500 BCE) still gets analogs, with a warning.

## What the premise got wrong, and what already existed

- **Licence.** The task said CC BY 4.0. D-PLACE's datasets are **CC BY-NC 4.0** (ecoClimate CC BY-NC-SA 4.0), as
  the atlas README already notes. The export is a derived work, so it is **CC BY-NC-SA 4.0**; fine for this
  non-commercial site, keep the attribution (the file carries it).
- **The atlas already did part of this.** `footstep-generator/anthropology/build.py` decodes the Ethnographic Atlas and
  `deploy/budgie/api/atlas_measured.py` picks, per 5° cell, the nearest society of the cell's way of life within 2,500 km, for
  dwelling, diet and settlement. It has no similarity score, no climate or biome matching, no SCCS or Binford, and ten
  variables. `ethnography.py` imports its zip reader and Ethnographic Atlas way-of-life rule (`atlas_build/fill.py`,
  `way_class`) so the two cannot drift (a test checks every society the atlas uses has the same way of life here), and
  its `fetch` (`atlas_build/read.py`) takes a download table. It does not touch the atlas data, the API or the app.

## Sources

| Dataset | Gives | Licence | Pinned |
|---|---|---|---|
| [Ethnographic Atlas](https://github.com/D-PLACE/dplace-dataset-ea) (Murdock et al. 1999), 1,291 societies | subsistence, settlement, houses, groups, politics, residence, high gods | CC BY-NC 4.0 | commit stamped in the file |
| [SCCS](https://github.com/D-PLACE/dplace-dataset-sccs) (Murdock & White 1969), 186 societies | war frequency, trade | CC BY-NC 4.0 | same |
| [Binford](https://github.com/D-PLACE/dplace-dataset-binford) (2001), 339 hunter-gatherer groups | mobility, camp size, moves per year, density | CC BY-NC 4.0 | same |
| [TEOW](https://github.com/D-PLACE/dplace-dataset-teow) (Olson et al. 2001) | biome at each society, present day | CC BY-NC 4.0 | same |
| [ecoClimate](https://github.com/D-PLACE/dplace-dataset-ecoclimate) (Lima-Ribeiro et al. 2015) | modelled 1900-1949 temperature and precipitation at each society | CC BY-NC-SA 4.0 | same |

`data/raw/dplace/*.zip` are GitHub `main` archives (the CLDF releases); `datasets.*.commit` in the export records the exact
commit read. Societies are merged across datasets by D-PLACE's `xd_id` (same society, possibly a different focal year), so
`!Kung` is one record with ids `EA Aa1`, `SCCS SCCS2`, `Binford B72`. 1,404 societies result: 1,289 of the Atlas's 1,291 (two have no usable subsistence data) plus 115 Binford
groups the Atlas lacks. Every society lists up to five of its source works (`sources`, resolved in `bib`; `n_sources` is the full
count) and every variable names its codebook entry (`variables.*.id`, with the code labels read from each dataset's `codes.csv`).

## The variables

41 columns. "Coverage" is societies with a value, of 1,404; the export records it too (`variables.*.coverage`). The subsistence mix is five
Atlas variables (share from gathering, hunting, fishing, herding, agriculture, as the middle of D-PLACE's percentage bands).

| Constant ([human-constants](../philosophy/human-constants.md)) | Key (D-PLACE id) | Coverage |
|---|---|---|
| Food, Gathering resources | `gathering` `hunting` `fishing` `herding` `agriculture` (EA001-005) | 1,404 |
| Gathering resources | `dominant_activity` (EA042), `agriculture_intensity` (EA028) | 1,289 / 1,187 |
| Food | `major_crop` (EA029) | 1,178 |
| Animals | `domestic_animals` (EA040), `milking` (EA041) | 1,181 |
| Habitat | `settlement_pattern` (EA030) | 1,186 |
| Habitat | `house_plan` (EA079), `house_walls` (EA081), `house_roof` (EA083) | 1,195 / 1,080 / 1,158 |
| Groups | `community_size` (EA031) | 610 |
| Groups | `descent` (EA043), `marital_residence` (EA012) | 1,272 / 1,265 |
| Groups | `levels_within_local` (EA032: independent families, extended families, clan-barrios) | 1,166 |
| Groups | `camp_size_aggregated` (B011), `cooperating_group` (B010): Binford foragers | 293 / 224 |
| Politics and philosophy | `levels_beyond_local` (EA033), `class_differences` (EA066) | 1,154 / 1,107 |
| Religion and ritual | `high_gods` (EA034) | 775 |
| War and conflict | `internal_war` (SCCS891), `external_war_attacking` (SCCS892), `external_war_attacked` (SCCS893) | 160 / 157 / 153 |
| Markets and trade | `trade_as_food` (SCCS1), `trade_share` (SCCS819, % of subsistence from trade), `trade_in_subsistence` (SCCS732) | 183 / 186 / 93 |
| Markets and trade | `market_within` (SCCS1733), `market_outside` (SCCS1734): market exchange in and beyond the community | 96 / 99 |
| Gender | `sex_*` (EA044-054): who did each task, by sex: metalwork, weaving, leatherwork, pottery, boats, houses, gathering, hunting, fishing, animal husbandry, agriculture | 575-976 each |
| Daily schedule | `mobility` (B009), `moves_per_year` (B013) | 334 / 258 |
| Place, time, density | `density_per_km2` (B008) | 334 |

Ways of life: `foraging` 378, `fishing` 111, `herding` 98, `farming` 713, `urban` 104 (an indigenous town over 5,000 people, EA031 of
7 or 8; the Atlas has no category for cities, so the `urban` pool is Aztec, Inca, Babylonians, Hausa, Punjabi, ...). Non-Atlas groups
take foraging or fishing from Binford's "most important activity".

SCCS's other resolved warfare ratings (SCCS1648-1650) are left out: their codes are quarter-point averages with "unclear" values mixed in,
and after those they cover no more societies than SCCS891-893.

## Groups, belief, trade, conflict: is there enough to show?

Societies carrying at least one variable for the constant, by world region (D-PLACE's `region` is a WGSRPD level-2 area; these are level 1).
The second number is among the 425 societies the settlement model draws groups from, which is all a person card can quote
(`ethnography.py coverage` prints the full table with each variable).

| | Africa | Europe | Temp. Asia | Trop. Asia | Australasia | Pacific | N. America | S. & C. America | Total |
|---|---|---|---|---|---|---|---|---|---|
| societies | 548 / 94 | 42 / 24 | 83 / 45 | 187 / 63 | 58 / 21 | 51 / 20 | 320 / 114 | 115 / 44 | 1,404 / 425 |
| Groups | 544 / 94 | 42 / 24 | 83 / 45 | 186 / 63 | 43 / 21 | 50 / 20 | 316 / 114 | 113 / 44 | 1,377 / 425 |
| Belief | 353 / 70 | 40 / 24 | 76 / 45 | 132 / 53 | 13 / 10 | 44 / 18 | 205 / 82 | 93 / 39 | 956 / 341 |
| Trade | 44 / 19 | 6 / 3 | 23 / 17 | 34 / 18 | 3 / 2 | 11 / 8 | 33 / 15 | 32 / 18 | 186 / 100 |
| Conflict | 38 / 18 | 6 / 3 | 22 / 16 | 29 / 17 | 3 / 2 | 11 / 8 | 33 / 15 | 31 / 18 | 173 / 97 |

- **Groups: yes, built.** Every drawn society has something. Taken one by one: marital residence 380, levels above the community 376,
  community size 355, Binford camp size 154. A card still needs "not recorded".
- **Belief: not on its own.** 73% of drawn societies, but it is one coarse code (a high god, and whether it cared about morals). Shown as
  "their belief" it would read as far more than that. Thinnest in Australasia (9 of 21). Needs another source (Pulotu, Seshat) first.
  Since 2026-12-09 the row is two codes (EA112 trance and possession added: 341 of 425), worded as the codes, never as "their belief".
- **Trade: no.** 100 of 425 (24%): three cards in four would say "not recorded". Europe 3, Australasia 2.
- **Conflict: no.** 97 of 425 (23%), the same shape. Borrowing a neighbour's code would put war on people nobody recorded it for.

## Their group on the person card

`?theirgroup=1`, off until reviewed ("What to draw", All options, "Their group"). A block on the clicked person's card (not the small featured card):

- **Household and group** here ("Household of 5 in a band of 21"): imagined and modelled (`layers/households.ts`, the settlement model). The
  line is left out when the card's head count is below the household size: thin cells show "Band of 2" while a band of 30 is drawn.
- **"Recorded for the X (region, year)"**, from the analog society the settlement model drew *that group* from: group size (Binford camp
  size when most gathered, else Atlas community size), moves a year (Binford), where couples lived (EA012), authority above the
  community (EA033). A missing value says "not recorded" (moves are left out instead).
- Labelled "Modelled · the ethnographic present is not the past"; the full caveat and the method are behind the card's ⓘ.
- No block for other kinds of human, or with `?settlements=0` (no analog). No map geometry or borders. No work by sex.

The analog travels `Units.society` → `buildUnitMorph` → `MorphGroupInView.society` → `Person.society`, an index into `dwellings.json`'s
order; `lib/theirGroup.ts` looks the society up by id in `public/groups.json` (29 KB, fetched when a person is first opened).
It comes from the group as drawn, corrections included, not from the anthropology atlas (built from the raw images), so it cannot
disagree with the map about which people are there. The analog is only as near as the settlement model's pool: regional mixes rank
distance and way of life, so farmers near Ulaanbaatar can be drawn from the Garo of north-east India.

Browser check, three example people: `pnpm --dir footsteps-web build && node footsteps-web/scripts/verify-their-group.mjs /abs/evidence`.

## Trials: who they knew, and how they lived (2026-12-06)

Two small trials of showing more about how people lived without cluttering the map. Both off until Will reviews them.

- **Who they knew** (`?knew=1`, `lib/whoTheyKnew.ts`, `layers/knewRings.ts`): click a forager band, or one of its people, and two faint,
  neutral rings appear round it: the nearest ~165 foragers (a gathering of several groups, usually a year or more apart) and the nearest
  ~840 (their wider world). Only forager cells are counted (Hamilton's levels are forager levels). The search reaches as far east-west as
  north-south at any latitude. One ring where both sizes are reached at the same distance.
  The sizes are Hamilton et al. 2007, Table 1 (doi:10.1098/rspb.2007.0564): geometric means over 339 recorded hunter-gatherer societies.
  Hill et al. 2014 (doi:10.1371/journal.pone.0102806) is behind the ⓘ: adults of different bands met often, so the wider world was people
  they could meet. Membership is a modelling choice (nearest foragers in the year's grid, outward from the click), so a ring is a distance,
  not a border. Rings past 600 km are left out. Foragers only. Nothing on the map until you click; the card names each ring.
  The hover card's "Regional group" line (`lib/regionalGroup.ts`) still counts square blocks, so its number can differ.
- **How they lived** (`?lived=1`, `lib/howTheyLived.ts`): belief, conflict and trade as one short row each (✨ ⚔️ 🔁), inside the person
  card's "Their group" block under its one "Recorded for the X" line (alone, the block is headed "How they lived"). Replaced the first
  trial's icon row (2026-12-09), which hid each line behind a tap and repeated "Recorded for" under Their group. Only the analog
  society's own codes; a row with nothing recorded is left out, never borrowed. `groups.json` columns 11-18:
  - Belief: EA034 high gods (after Swanson 1960, doi:10.3998/mpub.6484) and EA112 trance and spirit possession (Bourguignon 1973;
    the book is not in OpenAlex, only a review of it, so unverified here). Never worded as "their belief".
    EA034 code 1 ("absent or not reported") counts as nothing recorded: no words, no row.
  - Conflict: SCCS893 attacked by outsiders, SCCS892 attacking others, SCCS891 fighting within; continual, frequent, infrequent, said as
    "constantly", "often", "rarely" (Ember & Ember 1992, doi:10.1177/0022002792036002002).
  - Trade: SCCS1 food from trade (Murdock & Morrow 1970, doi:10.2307/3773028), SCCS1733 and SCCS1734 markets at home and beyond
    (D-PLACE codebook; source paper not checked).
  - Rows among the 425 drawn societies: belief 305 (high god 176 without code 1, trance 239), conflict 97, trade 99. Conflict and trade
    stay rare: three cards in four have neither.
  - EA112 was added with `ethnography.py refresh EA`, which re-reads one dataset's variables into the committed export (only that zip
    needed; it refuses a zip from another commit than the export pins), then `settlements.py --dwellings`.

## How analogs are ranked

`nearest_analogs(export, lat, lon, year, way, biome=, temp_c=, precip_mm=, k=3)`; `describe()` prints the result with its caveat.

- **Pool:** societies of the asked way of life (`forager`, `fisher`, `herder`, `farmer`, `mixed` (as the atlas, farming), `city`).
- **Score** (0 to 1, a weighted mean of the parts that apply; a part the place or the society lacks is dropped and the rest rescaled):

  | Part | Weight | 1 means | 0 means |
  |---|---|---|---|
  | subsistence | 0.30 | all of the society's food is the asked way's activities (foraging: gathering+hunting) | none of it |
  | proximity | 0.25 | same spot; falls to 1/e at 4,000 km | far |
  | temperature | 0.15 | same annual mean | 10 °C apart |
  | precipitation | 0.15 | same annual total | 10x apart in (mm + 100) |
  | biome | 0.15 | same coarse family (tropical forest, savanna, desert, temperate forest, temperate grassland, mediterranean, boreal, tundra); half for neighbours | unrelated |

  TEOW (societies) and BIOME4 (the app's Krapp biomes) names both map to those families (`BIOME_FAMILIES`). Climate and biome are
  **inputs for the place and year** (for the app, from [habitat-lookup](habitat-lookup.md)), so a place in an ice age is matched on
  its ice-age climate against each society's 1900-1949 climate. Without them the ranking is way of life and distance only, and says so.
- **Why proximity counts although the task asked for biome, climate and subsistence:** climate and biome alone rank the Zuni (11,000 km
  away) first for Anatolian farmers in 7000 BCE. Neighbours share crops, animals and history; the weight is the largest judgement call
  here and is one constant (`WEIGHTS`).
- **Weights are judgement, not fitted.** There is no ground truth for "most similar", so no accuracy figure; the checks below are plausibility.

## Sanity checks: three places (climate from Beyer 2020 / Krapp 2021 via the habitat lookup)

Full output: `evidence/sanity-places.txt` in the job workspace; the same cases are in `test_ethnography.py`.

| Place and year | Way | Environment given | Top three |
|---|---|---|---|
| Kalahari, 20.5°S 21.5°E, 6000 BCE | foraging | tropical xerophytic shrubland, 22.2 °C, 249 mm | /'Auni-Khomani 0.89, G/wi 0.89, !Ko 0.88: San peoples, all fully mobile, camps of 21-54 people |
| Kazakh steppe, 48.5°N 70.5°E, 1000 BCE | herding | desert, 3.3 °C, 252 mm | Kazakh 0.84 (67 km, seminomadic, 3 levels above the community, frequent internal war), Khalka 0.72, Hazara 0.65 |
| Southern Mesopotamia, 31.5°N 46.5°E, 2500 BCE | city | desert, 23.7 °C, 168 mm | Babylonians 0.83 (a 2000 BCE history, towns over 50,000), Ancient Egyptians 0.74, Punjabi 0.73 |

Reading them: the first two are the answers an anthropologist would give, for the right reason (same desert, same mobile way of life).
The third works because the Atlas happens to hold two ancient states; remove them and a 1950 Punjabi town would be the "city". Where a way
of life is not in the sample near a place, the best score is low and the warning says so.

## In the day prompt

`deploy/budgie/api/grounding.py` + `day_prompt.prompt()` (prompt version 4). The request is first reduced to a `page_requests.Day`
(`parse_day`: each field from a closed set or range, counts to two significant figures, age as a band, year and place floored
so they stay in the same atlas era and cell, the confidence note chosen by the server). The prompt is written from that and
the cache key covers every field of it. A new field the prompt should see goes on `Day`; a new role the page draws goes in
`page_requests.ROLES` (a test compares the two). For a click, the atlas record gives the cell, era and way of life
(HYDE rule; "mixed" is farming); `Atlas.environment` gives the climate (modelled years: Krapp biome and Beyer temperature and rain, so an
ice-age cell is matched on its ice-age climate; HYDE years: only the present-day TEOW biome). The ranking runs at the cell centre, so one cell
and era always get the same societies, which keeps the day cache valid.

- `nearest_recorded_societies`: the top 3, each with `cite_as` ("like the Hadza (recorded 1910s)"), region, distance, score, how many years after
  the day it was recorded, and up to 6 recorded traits (settlement pattern, community or camp size, moves per year, dominant activity, crop,
  livestock, house walls). The caveat is included once. The system prompt asks the model to cite each society it used in `grounded_in`, to say in
  the uncertainty note that the analog is a later record, and not to copy named customs or events. The day stays labelled speculative.
- `typical_adult_time_use`: measured hours from [time_use.yaml](../../footstep-generator/anthropology/time_use.yaml) (research 0005), for foraging
  and farming only, with the study range, scope and sources. Herding, fishing and cities have no figure, so the key is left out and the model is
  told to give no hours. Only `read` and `secondary` figures and no `sex_note` reach the API (`time_use.py` filters them; `recalled` and `unverified` ones stay in the yaml). The Agta figures
  are shares of daylight time in the paper, turned into hours by the yaml's named `daylight_hours` (12.0, computed for ~17°N, not from the paper). The farming row is from Agta
  foragers who took up farming and says so.
- **No work is assigned by sex.** Neither source passes a sex difference to the prompt (the export's `sex_*` variables are not in
  `grounding.TRAIT_KEYS`, which a test checks; the YAML's `sex_note` is dropped), and the system prompt forbids it.
- **Token budget.** The facts (user message) are held to `PROMPT_TOKEN_BUDGET` (`limits.py`: 2,000, estimated at 4 characters a token). Typical prompts are
  900-1,100 tokens; the largest modelled-era cells reach about 2,150 with three societies, so `fit_budget` drops the lowest-ranked society
  (keeping at least one) until it fits. A test samples 300 cells and eras.
- Deploy: push to `main` (the API image is built by `.github/workflows/deploy-budgie.yml`). The Dockerfile copies every `.py` beside it, `ethnography.json.gz` and `time_use.json`
  (a test starts the server from only what it copies). Old cached days are not served (`PROMPT_VERSION` 4).

## Limits

- **Climate is a model of 1900-1949.** ecoClimate's CCSM run against Beyer 2020 BIO1 and BIO12 at the same 1,274 societies:
  temperature mean difference -0.7 °C (sd 2.3 °C, r = 0.97); precipitation about 16% high (log ratio +0.15, sd 0.37, r = 0.86 on logs). The unit is
  ml/m²/month, converted to mm a year (x12/1000); individual societies can be off by 2x (the !Kung read 1,044 mm; the real figure is nearer 500).
  Good enough to separate desert from forest, not to separate 400 mm from 600 mm. (`evidence/ecoclimate-vs-beyer.txt`.)
- **Most coded variables are coarse codes** ("Frequent", "Three levels"), one value per society, from one period and one community.
- **Sampling.** The Atlas is good for Africa and western North America and thin elsewhere; no society is recorded for much of Europe's
  deep past and none is a Paleolithic forager. Binford's foragers are 19th-20th century people pushed to marginal land.
- **SCCS values are matched by `xd_id`**, which can pair a different community or year than the Atlas coded.
- **Coverage varies** by variable (above); a missing code is left out, never zeroed.
- **Exported but shown nowhere:** the Atlas's sex-difference variables (EA044-054, until gender is shown with care), and the belief, trade
  and conflict variables (above). **Not used:** games (EA035), the SCCS's other ~1,700 variables, and Pulotu (Pacific religion). See
  [human-constants](../philosophy/human-constants.md#what-d-place-can-ground).
