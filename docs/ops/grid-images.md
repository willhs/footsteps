---
id: grid-images
datasets: [hyde, ghs-pop, un-wpp]
type: reference
purpose: "Define population and land-use grid PNG encodings and publication checks"
---

# Grid images

`footstep-generator/grid_image.py` reads ASCs from `data/raw/hyde-3.5/`
and writes images to `data/tiles/grid/`. Both directories are gitignored.
Each image is 4320 × 2160, one pixel per 5 arc-minute HYDE cell, north to
south and west to east, starting at 90N / 180W. Use decoded bytes directly,
without colour correction or lossy resizing.

Population (`humans_{year}.webp`, lossless WebP, RGB): compute
people = density × spherical cell area in km² (Earth radius 6371.0088 km).
Encode level `q = round(log1p(people) / log1p(5000000) * 1023)`, clipped to
1..1023 where people > 0 and 0 where there are none. R is the high byte of `q`,
G the low byte, B zero. Decode with `expm1((256*R+G) / 1023 * log1p(5000000))`
(zero stays zero). Negative source values become zero.

Why 1023 levels, not 65535: the 16-bit PNGs were ~3 MB each because their low
byte was noise. Lossless WebP alone only reaches ~75% of that (2.2 MB for year 0);
1023 levels give ~35% (about 1 MB) with every cell within ±0.76% of HYDE
(cells under 0.008 people round up to the first level, ~0.015 people). A year's
decoded total is within 3×10⁻⁴ of the HYDE total (worst
year measured in `docs/log.md`). `--verify` checks all of this per pixel.
HYDE's own uncertainty is orders of magnitude larger. Land use below is unchanged.

Land use (`landuse_{year}.png`): R = `cropland`, G = `grazing`,
B = `tot_irri`. HYDE inputs are **km² per cell**, not percentages.
`grazing` already totals pasture and rangeland; do not add those again.
Irrigation is a subset of cropland, so RGB channels do not sum to one.
Divide each area by the spherical area of the full cell (not land-only area),
clip to [0,1], and round `share * 255` to the nearest integer (ties to even).
Decode `share = byte / 255`, or `area_km2 = share * cell_area_km2`.
Maximum error is half a step: 0.5/255 of cell area (about 0.196 percentage
points). Values smaller than half a step disappear. NODATA becomes zero,
indistinguishable from no recorded land use. Invalid/misaligned grids fail;
only overshoots within half a step are clipped. RGB does not encode uncertainty.

## Generate and verify

Source ASCs for the 30 slider years are on the NAS. Copy just the required
land-use grids (no population downloads needed for land-use generation):

```bash
mkdir -p data/raw/hyde-3.5
rsync -az --include='cropland*.asc' --include='grazing*.asc' --include='tot_irri*.asc' --exclude='*' admin@192.168.69.217:/volume2/deep-footsteps/data/raw/hyde-3.5/ data/raw/hyde-3.5/
YEARS=$(sed -n '/TARGET_YEARS = \[/,/\];/p' footsteps-web/lib/constants.ts | grep -v '//' | grep -oE -- '-?[0-9]+')
python3 footstep-generator/grid_image.py --landuse $YEARS
python3 footstep-generator/grid_image.py --landuse --verify $YEARS
# Population images (needs popd_*.asc too):
python3 footstep-generator/grid_image.py $YEARS
python3 footstep-generator/grid_image.py --verify $YEARS
```

Run these commands in bash (zsh does not split `$YEARS`). Dependencies: NumPy
and Pillow. The verifier checks all pixels/channels against the ASCs, dimensions,
RGB mode, and a 5 MB per-file ceiling. Positive years use `AD`, negative years
use `BC`, and year zero uses `0AD` in source filenames.

## Publish

```bash
GRID_ONLY=1 scripts/deploy-budgie.sh
scripts/smoke.sh https://footsteps.willhs.me
```

The regular deploy also syncs both image types. Grid publishing adds/updates
generated images without deleting existing years; superseded `humans_*.png` are
removed after sync. This allows a land-use-only checkout to publish safely.
Caddy serves the files at `https://footsteps.willhs.me/grid/` with a one-day cache. Smoke checks file
signatures (WebP/PNG) for all 30 population and land-use images, plus the
app checks. The client loads each HYDE year's `landuse_{year}.png` beside its `humans_{year}.webp` and classes
every populated cell as foraging, farming, herding or urban (below).

## Way of life (how the client reads land use)

`footsteps-web/lib/waysOfLife.ts` decides, per populated 5′ cell, in this order: people ≥ 40,000 → urban
(a glow); cropland share ≥ 2% → farmer; grazing share ≥ 10% → herder; otherwise forager, except that a
cell with ≥ 600 people is settled (farmer) because nobody forages at ~7 people/km². Foragers are drawn
as bands (~30 people), farmers as villages (~300), herders as camps (~60); far out, each firelight mark
takes its cell's colour. Years before HYDE (the modelled images) have no land use, so everyone forages.
The class is a display reading of HYDE, not a record of any one group. If `landuse_{year}.png` is missing
the people still load and are classed by head count alone (console warning). Shares of the world's people
by class at 10,000 BCE, 1000 BCE and 1900 CE, and the threshold choices, are in `docs/log.md`.

**Gated by what had arrived** (2026-11-28). HYDE allocates land use and people from per-capita rules, so a cell can show
cropland before any crop reached it. `classifyCell` takes two more inputs from `lib/domesticatesGate.ts`: whether any crop,
and any herd animal (sheep, goat, cattle, zebu, horse, donkey, camels, llama, water buffalo), had reached the 1° cell by
that HYDE year, from the food table's dated claims (`footstep-generator/food/gate.py` → `lib/domesticatesGate.json`, 9 KB,
regenerate when `crops.py`/`animals.py` change; `test_food_gate.py` checks it is current). Without a crop, cropland is not
read as farming; without a herd animal, grazing is not read as herding; a crowded cell with neither stays foragers (the
Northwest Coast, the Calusa and Jōmon villages were dense foragers). Reindeer are not in the table, so Arctic herding reads
as foraging. Checked on the served images: HYDE's grazing is already 0 in Australia before 1900 and in eastern North
America before 1700, so the gate mostly changes trace cropland and the crowded-cell fallback.

**Herders are sparse; a little land use is still farming** (2026-11-28). On the served images Germany at 1000 CE had 2,331
cells (31%) with grazing ≥ 10%, no cropland and a median of ~350 people, drawn as herder camps; the steppe's grazing cells hold
13 (Mongolia) to 44 (Sahel). A grazing cell with ≥ 150 people (`PASTORAL_MAX_CELL`, ~1.8/km²) where crops are known is now
mixed farming. Below the old thresholds, grazing ≥ 2% is herding and cropland ≥ 0.5% farming, so Poland and England at
1000 CE (46% and 35% of cells "foragers" with some land use) and Tibet at 1400 (95%) are no longer foragers. Counts per
region are in research 0015.

**Islands before their first settlers** (2026-11-28). HYDE spreads each modern country's people over its land at every
date, so the served images put people on Iceland and the Faroes from 10,000 BCE, on Galápagos (never settled before 1535),
the Canaries, Madagascar, Hawaii and the Caribbean before their first settlers. `lib/firstSettlement.json` lists those islands
with a cited first-settlement year (read by `lib/firstSettlement.ts` and by the climate-adjusted spread, which moves nobody
into or out of them: [hyde-climate-spread.md](hyde-climate-spread.md)); `gridDataFrom` leaves their cells empty before it. Counts per island and year are in
`docs/research/0015-world-model-audit/research.md`. The grid has no cells on the Azores or East Polynesia (Tahiti) even in
1900: `lib/missingIslands.ts` spreads a rough, cited head count over a few 5′ cells of the Society Islands, the Marquesas, Rapa
Nui and the Azores from their settlement, only where the image has none (modelled; the counts are approximate). HYDE has no
land use there either; their way of life comes from the next rule. Not fixed:
Greenland is empty in 800 CE though Dorset people lived there.

**Islands first settled by farmers are never foragers** (2026-12-12). Way of life is how food was got, not how many people
there were. Density alone read Samoa (0-1200 CE), Tahiti and the Marquesas (1200), Rapa Nui (1200-1400) and, after their
collapse, the Marquesas and Rapa Nui (1900) as foraging, although the settlers carried their crops with them: only tropical
taro cultivars "reached tropical Polynesia at 1000 BCE-1200 CE, where taro became the staple crop of most islands"
(Prebble et al. 2019, PNAS 116:8824, doi:10.1073/pnas.1821732116), introduced aroids turn up at a ~2,700 BP Lapita site in
Vanuatu (Horrocks & Bedford 2005, Archaeol Oceania 40:67), and yam, sweet potato, taro and gourd were gardened at Te Niu on
Rapa Nui (Horrocks & Wozniak 2008, J Archaeol Sci 35:126). Early settlers also leaned hard on birds and fish, and direct
evidence for the first gardens is thin on some islands (Samoa most of all); neither makes people who brought tubers, pigs or
hens into foragers.

Rows flagged `settled_by_farmers` (`firstSettlement.json`) or `settledByFarmers` (`missingIslands.ts`): Iceland, the Faroes,
Hawaii, the Canaries, Vanuatu, New Caledonia, Fiji, Tonga, Samoa, Madeira, Cape Verde, Bermuda, St Helena, Seychelles, the
Society Islands, the Marquesas, Rapa Nui and the Azores. On their cells `classifyCell` (the map; the hover card's land use
reads the same gate, `cellGate`) and `world_corrections.settled_people` (the atlas) apply one rule: crops count as arrived, and whoever would be a forager is a
farmer; HYDE grazing still reads as herding. The flag stands in for the crop gate too, because the food table's boxes miss
some of these islands (no Polynesian crop claim reaches Rapa Nui, so its gate opened only in 1500; Cape Verde's never does).
`lib/farmerIslands.ts` builds the cells; the hover card's ground picture follows the map's class.

Not flagged: New Zealand (kūmara failed in much of the South Island, where Māori foraged; the North Island still reads
foraging where HYDE has no cropland), the Antilles (foragers first), Madagascar (first settlers debated), the Marianas (early
crops unproven), and the Bahamas: Lucayans farmed, but that box also holds northern Cuba, which it also empties before 700 CE
although Cuba was settled thousands of years earlier. Splitting the box would fix both.

## After 1900 (modern years)

HYDE stops at 1900. `footstep-generator/modern_population.py` writes `humans_<year>.webp` for 1950-2020 by 10 and
2025 (`MODERN_YEARS`), each scaled per UN region (six lon/lat boxes, `region_of`) to UN WPP 2024 totals
(`UN_TOTALS`). Research 0021.
**Exception:** 1950, 2000 and 2025 keep the older UN figures shown since the slider first reached 2025 (2,508 / 6,152 /
8,225 M). They are not WPP 2024: WPP 2024 Medium gives 2,493 / 6,172 / 8,232 M (research 0022, §6), so these three maps
are scaled to an earlier UN revision. The gap is under 1%. Re-running with WPP 2024 would change the shipped images and
the pinned tests in `footstep-generator/tests/test_modern_population.py`.

- **1980-2025: GHS-POP R2023A** (JRC, CC BY 4.0): the epoch's 30″ grid summed to 5′ cells (each pixel to the cell
  holding its centre). The UN factors are 0.95-1.03, so the map is GHS's. Measured counts per census unit, placed
  by built-up area; the app shows no label on these years.
- **1950-1970: rough.** No open gridded source a script can fetch (GHS starts 1975; HYDE 3.5's modern grids are
  behind a bot check). Each cell is a log1p blend of HYDE 1900 and GHS 1975 at the year's share of 1900→1975, then
  scaled to UN. The app labels 1900-1980 "rough". Places founded after 1900 (Brasília) grow too early.
- `MAX_PEOPLE` (5 M per cell) holds to 2020 (densest 4.6 M). At 2025 three cells pass it (Dhaka 5.3 M, Karachi 5.2 M,
  Kinshasa 5.1 M) and are clipped: 0.53 M people of 8.2 B, kept rather than re-encoding every year. Images are 1.5-1.7 MB,
  not ~1 MB, because GHS has people thinly in far more cells than HYDE.
- Land use and `habitat/use_<year>.webp` are copies of 1900's (modern farmland is not built yet).

To rebuild and publish (~3 min per GHS year; ~3.4 GB of downloads, kept out of git):

    mkdir -p data/raw/ghs-pop && cd data/raw/ghs-pop && for y in 1975 1980 1990 2000 2010 2020 2025; do \
      curl -fO "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E${y}_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E${y}_GLOBE_R2023A_4326_30ss_V1_0.zip"; done; cd -
    python footstep-generator/modern_population.py   # reads data/tiles/grid/humans_1900.webp and data/raw/ghs-pop/
    GRID_ONLY=1 scripts/deploy-budgie.sh

The grid images are cached for a day plus a week's stale-while-revalidate (`deploy/budgie/Caddyfile`), so a
repeat visitor can see the old 1950/2000/2025 maps for up to a week after publishing, so the app asks for every HYDE
people and land-use image with `?v=HYDE_GRID_VERSION` (`lib/constants.ts`, same idea as `MODELLED_GRID_VERSION`).
**After regenerating any of them, bump `HYDE_GRID_VERSION`**; `smoke.sh` and the first-load preload read the same constant.
The old bare URLs may still sit in Cloudflare (a cached 404 for `humans_1950.webp` was seen on 2026-11-29): purging them is
harmless but no longer needed for visitors.
