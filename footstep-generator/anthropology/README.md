# Anthropology atlas

Basic facts about how people lived, per 5° cell × era (100,000 BCE–1900 CE), for the person portrait and the
"Imagine their day" prompt. Served by the day API:

```
GET /api/anthropology?lat=-20&lon=21&year=-8000
```

Every field is `{"value", "source", "note"?}`. `source` is a dataset name (several joined by
`; `), `model` (gap-filled by Claude), `derived` (confidence only) or `none` (unknown).
The rules that turn data into fields live in `deploy/budgie/api/atlas_measured.py` and `atlas_modelled.py` (the record's
shape and source names in `atlas_record.py`, which this build imports too); this directory builds the data they read
(`deploy/budgie/api/anthropology.json.gz`, committed, ~0.3 MB).

`build.py` says which steps each command runs; the steps are in `atlas_build/`: `read.py` (images, zips, workbook),
`check.py` (what an input must be, and the message when it is not), `fill.py` (HYDE per cell, then what HYDE lacks from
D-PLACE and Seshat) and `write.py` (sources, version, the file).

Editing a fact file (the YAML here, `prehistory/arrivals.yaml`, `other_humans/bands.yaml`)? Run
`poetry run python footstep-generator/claims_check.py`: every claim needs a source, dates that make sense, a place with
land in it and no other entry contradicting it. `claims_baseline.json` holds what was already wrong on 27/12/2026
([the list](../../docs/tasks/0033-footsteps-script-glyphs-py-and-anthropology/findings.md)); fix a new finding in the
fact file, and delete a line from the baseline when you fix an old one.

## Cells and eras

- Cells: 5° squares keyed by their south-west corner (`"-20,20"`).
- Eras: 1,000-year buckets before 1 CE, 100-year after, floored (2500 BCE → 3000–2000 BCE,
  1850 → 1800–1899). These are exactly the 30 HYDE years, 10,000 BCE–1900.
- Coverage: 904 land cells (any HYDE people or land use in any era) × 30 eras. Open ocean and
  Antarctica return 404.
- **Deep past:** 100,000–11,000 BCE, 90 more eras with the same 1,000-year buckets (`-11000` = 11,000 to 10,001 BCE),
  over 1,415 5° cells that have land or modelled people in any of them (so the exposed Ice Age shelf is covered). See
  [Before HYDE](#before-hyde-100000-11000-bce).

## Sources, in priority order

| Source | Gives | Licence |
|---|---|---|
| [HYDE 3.5](https://landuse.sites.uu.nl/hyde-project/) population + land use (`data/tiles/grid/humans_*.webp`, `landuse_*.png`) | way of life (shares of cropland, grazing, irrigation), people, typical settlement | Open data; cite Klein Goldewijk et al. |
| [D-PLACE Ethnographic Atlas](https://github.com/D-PLACE/dplace-dataset-ea) (1,291 societies, mostly 1850–1950) | settlement pattern, house walls/roof/plan, staple crop, livestock, milking | **CC BY-NC 4.0** |
| [D-PLACE TEOW](https://github.com/D-PLACE/dplace-dataset-teow) | present-day biome at the nearest society | CC BY-NC 4.0 |
| [Seshat Equinox 2020](https://zenodo.org/records/6629022) (35 sites, per century) | polity names, language family, settlement hierarchy, largest settlement, metals, writing, markets | **CC BY-NC-SA 4.0** |
| [Glottolog 5.4](https://glottolog.org) (`languages.py`, pinned sha256) | `languages` per cell: families with language counts and the nearest few languages, eras 1500-1900 only, as a baseline for about 1500 CE ([ops/languages.md](../../docs/ops/languages.md)) | CC BY 4.0 |
| Claude Haiku via OpenRouter | clothing, hair and adornment, tools by role, skin and hair palettes, and anything above that is missing | generated; speculative |

The atlas is a derived work of CC BY-NC and CC BY-NC-SA data, so it is **CC BY-NC-SA 4.0**:
fine for this non-commercial site; keep the attribution in `sources` (the API returns it).
The task notes called D-PLACE CC-BY; the current D-PLACE datasets are CC BY-NC.

## How the rules use the data

- **The map's corrections first** (`footstep-generator/world_corrections.py`): before any rule below, the people and land use
  get the same cited corrections the map draws with, as the same named steps in the same order (`correct_world`,
  `CORRECTION_STEPS` in `correctWorld.ts`): islands empty before their first settlers and the ice-age abandonments, the
  islands HYDE misses, Australia and the Congo moved toward published totals, the continental shares of 13,000-4,000 BCE,
  and no cropland or grazing before a crop or herd animal had arrived. A cell counts as settled on the people the map
  classifies, before the shares' world total is scaled back. The tables are the app's
  own (`footsteps-web/lib/`; `worldCorrections.json` is exported from the TS ones), so the person card's way of life and
  head count agree with the map. The atlas stores a digest of those tables and a test fails when they change without a
  rebuild. After changing one, refresh the counts without the D-PLACE or Seshat downloads:
  `poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me`.

- **Way of life** (HYDE): farming when the cell has ≥ 0.1 ha of cropland per person; herding
  when ≥ 5% of its land is grazed and grazing is ≥ 20× cropland; both → mixed. With neither, the map's rule for crowded
  cells: **farming** when at least half the cell's people live in 5′ cells holding ≥ `SETTLED_MIN_CELL` (600) people where a
  crop had arrived (`classifyCell`; the record's note says so), else foraging. On islands first settled by farmers
  everyone counts, however thin the population (`docs/ops/grid-images.md`): that is how Polynesia, with no HYDE land use,
  reads farming. The density rule also covers places where HYDE records only a little cropland for many people
  (Japan, the Nile). Eras ≥ 1800 with a D-PLACE fishing society within 500 km turn foraging into fishing.
- **Settlement** (HYDE): from way of life and the *lived* density (people-weighted: the people
  per km² the average person lives among, so empty desert does not dilute it). Eras ≥ 1800 with a
  same-way-of-life D-PLACE society within 500 km use its recorded settlement pattern instead.
- **Ethnographic analogue** (D-PLACE): the nearest society with the cell's way of life, within
  2,500 km, gives dwelling and (for farmers and herders) diet. Before 1800 the note says it is an
  analogue from the 19th–20th c.; confidence is low or medium.
- **Climate** (TEOW): biome at the nearest society within 1,000 km; flagged as present-day, and
  colder/drier before 8000 BCE.
- **Seshat**: the cell holding a Seshat site gets polity and technology for eras the site covers.
- **Model gap-fill**: on the first request for a cell × era without `fill=0`, if a key is set and
  the gap-fill daily cap allows (`DAY_GAPFILL_DAILY_CAP`, apart from the days' `DAY_DAILY_CAP`), one
  Haiku call fills the `none` fields from the real facts. Cached in the API's SQLite (`anthro` table);
  data always wins over the model; polity is never model-filled. The page's portraits and hover card
  pass `fill=0`, so they show cached gap-fills and start none.
- **Confidence** (`derived`): high for a Seshat site in CE eras or a recent nearby ethnography;
  medium for CE eras with an analogue; low otherwise.

## Before HYDE (100,000-11,000 BCE)

Everyone is a forager. A record for these eras has `evidence: "modelled"`, `confidence: low`, and every
field names its source; **`model` appears only where the day API's gap-fill filled a field** (clothing, skin and
hair, diet, and anything the tables lack), never in the data. `deep.py` adds a `deep` section to
`anthropology.json.gz` (`poetry run python footstep-generator/anthropology/deep.py`, ~20 s; a full `build.py` run
does it too). Inputs are gitignored: habitat WebPs (`habitat_lookup.py`), modelled population WebPs
(`prehistory_population.py`) and `data/fauna/fauna.json.gz` (`fauna/phylacine.py build`).

| Field | Rule | Source |
|---|---|---|
| `subsistence` | `foraging` where H. sapiens is present or the model draws people; else `uninhabited` | Footsteps prehistory model |
| `hominins` | H. sapiens `absent` / `arriving` / `established` against the region's central arrival date (`prehistory/arrivals.yaml`, with its early-late range and whether the citation was checked). Neanderthals, Denisovans and *H. floresiensis* listed where their box holds the cell and their last date is not yet passed; their toolkit is named, never given to the person | Footsteps prehistory model |
| `technology`, `dwelling`, `tools_by_role`, `hair_adornment` (ornaments), `art` | the technocomplex in `deep_past.yaml` made by H. sapiens that holds the cell centre and overlaps the era most (ties: smaller box); others that overlap are named under "Also in this period". Each note says how the entry was checked | Footsteps technocomplex table |
| `climate` | biome and annual mean temperature and rain, averaged over the cell's land at the 1 ka step inside the era; "Mostly under an ice sheet" where half the pixels are ice | Krapp 2021; Beyer 2020 |
| `settlement` | `typical_settlement` for foragers from the modelled head count and land area | Footsteps prehistory model |
| `prey` | large game and predators whose PHYLACINE range holds the cell (3 of its 25 one-degree cells) and not yet extinct there, most widespread first; plus the biome's typical game | PHYLACINE 1.2; Footsteps biome-prey table |

`deep_past.yaml` carries 34 technocomplexes (Middle and Later Stone Age, Aterian, Iberomaurusian, Levantine
Mousterian to Natufian, Mousterian, Aurignacian, Gravettian, Solutrean, Magdalenian, Epigravettian, Siberian, East Asian,
Japanese, South Asian, Wallacean, Sahul, Clovis, pre-Clovis, Western Stemmed, South America and more). Each is `verification: checked` (papers found, DOI in `source`, dates
confirmed against the abstract or text) or `could_not_verify`, and a `could_not_verify:` sentence says which details no paper was found for;
the record's note passes it on, and the UI must not present an unverified detail as sourced (research 0013). To refresh the committed atlas
after editing the two yaml tables without rerunning the model: `poetry run python footstep-generator/anthropology/deep.py --tables-only`.
Spans are regional and coarse. Clovis (c. 13,050-12,750 years ago) is shorter than one era, so it appears as "also in this period" beside the
best fit.

Choices and limits:
- An era's hominin and culture logic uses the whole 1,000-year window; climate uses the 1 ka step inside it; people are the image at the era's first year.
- The population model leaks a few people onto cells the arrival table calls empty (it assigns the nearest region to islands outside every box, e.g. the Azores).
  The record says "foraging" there (a person is drawn) but marks the cell as a model artefact in the hominins note.
- Fauna ranges are today's natural ranges, not Ice Age ranges: mammoths cannot stand south of where their modern-range raster put them, and extinction dates are mostly regional guesses (docs/ops/fauna.md).
- Cells are assigned one arrival region by the cell centre.

## Rebuild

```bash
# HYDE images: generate with grid_image.py, or copy the published ones from budgie
rsync -az --include='humans_*.webp' --include='landuse_*.png' --exclude='*' \
  will@budgie:projects/deep-footsteps/deploy/budgie/app/grid/ data/tiles/grid/
poetry run python footstep-generator/anthropology/build.py fetch   # D-PLACE + Seshat zips -> data/raw/
poetry run python footstep-generator/anthropology/build.py         # -> deploy/budgie/api/anthropology.json.gz
poetry run pytest footstep-generator/tests/test_anthropology.py -q
API_ONLY=1 scripts/deploy-budgie.sh
```

No version bump is needed to retire old gap-fills. The cache key (`cache_key` in `gapfill.py`) hashes what the
model is asked, so a changed fact or prompt asks again. Head counts and land shares are not hashed: a people
refresh keeps a gap-fill unless the way of life or settlement type changes.

Not in the atlas: D-PLACE's Binford hunter-gatherer and SCCS datasets. They are in a separate export with a
similarity-scored "nearest known analog" (`ethnography.py` builds `deploy/budgie/api/ethnography.json.gz`; `analogs.py` ranks it). The day API reads it, and
`time_use.yaml` (via `time_use.py` -> `time_use.json`, rerun after editing the YAML), to ground "Imagine their day"; see
[docs/ops/ethnography.md](../../docs/ops/ethnography.md#in-the-day-prompt).

## Life-course research priors (not integrated)

`demography.yaml` contains modelled living-age shares, life expectancy at birth and at
15 (remaining years), and fertility scenarios for foragers, early farmers, established
agrarian populations and urban residents. Each metric has a range and source IDs;
editorial scenarios are distinguished from reported analogue summaries. These are not
jointly calibrated life tables and must not drive births, deaths or population totals.
The builder, API and frontend do not read this file yet.

See [life-course research](../../docs/research/0006-life-course/research.md) for evidence,
limitations, an age-sampling follow-up proposal and the life-course visual idea.
Validate with `poetry run python docs/research/0006-life-course/validate.py` from the repo root.
