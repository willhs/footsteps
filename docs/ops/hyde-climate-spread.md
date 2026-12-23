---
id: hyde-climate-spread
datasets: [hyde, tallavaara, krapp, beyer, spratt, etopo1, natural-earth, p3k14c]
type: reference
purpose: "Method, choices and limits of the climate-adjusted spread of HYDE 3.5 people (Green Sahara, exposed shelves), and how the app shows it (on by default, ?spread=0 off)"
---

# HYDE, adjusted for the climate then

HYDE 3.5 spreads early people with **today's** land suitability. It keeps the Sahara thin through the African
Humid Period (the Nile and the Maghreb hold most of what is there) and puts almost nobody on ground that is
sea now: Doggerland, Sundaland, Beringia, the Sahul shelf. The terrain images show all of those as dry (and the
Sahara as green). `footstep-generator/hyde_climate_spread.py` writes an **adjusted** copy of HYDE's people for
10,000–4,000 BCE. HYDE's own images and files are untouched. The app reads the adjusted set **by default**
(`?spread=0` turns it off; see "In the app" below). It is a model on top of a model: every screen that shows it says
"Adjusted spread (modelled on HYDE)".

```bash
poetry run python footstep-generator/hyde_climate_spread.py --verify     # 7 years, ~1 min -> data/tiles/grid_adjusted/
poetry run python footstep-generator/hyde_climate_spread.py --strength 0.5 -8000
poetry run python footstep-generator/evidence/sahara_share.py            # radiocarbon check (needs p3k14c built)
poetry run pytest footstep-generator/tests/test_hyde_climate_spread.py -q
```

Inputs are the ones `prehistory-population.md` and `terrain-images.md` already list (Beyer 2020, Krapp 2021, ETOPO1,
Natural Earth rivers and lakes, HYDE 3.5, Spratt sea level). Output: `humans_{year}.webp` in `grid_image.py`'s
encoding at HYDE's 4320 × 2160 (same decoder, ~0.9 MB each), and `spread_report.json`.

## Method

Per HYDE year, per macro-region (ten continent-scale boxes, `REGIONS`; Sundaland sits with mainland Southeast Asia,
Sahul with Wallacea, Doggerland with Europe, Beringia with North America), on the 0.5° grid:

1. **Capacity then and now.** The modelled pre-HYDE capacity (`prehistory_population.Model`: Miami NPP from Beyer
   climate → Tallavaara forager density × habitat rules × ice-free land, shelf exposed by low sea level counts as
   land) at the HYDE year and at 1950. Both are scaled by the share of each block the map draws dry (ETOPO1 above
   Spratt sea level, the coast the terrain image uses), so no one is put on the sea.
2. **Green Sahara.** Beyer's climate and Krapp's biomes leave the Sahara a desert at every step (Krapp: 90% desert
   biome at 8 ka BP), which is why `terrain_image` paints it green by hand. The spread does the same with the same
   weight and extent (`sahara_weight`, `sahara_extent`): NPP is raised toward that of today's rain belt moved
   `SAHARA_SHIFT_DEG` = 8° north, at the humid period's strength. It only ever raises NPP.
3. **Shift.** `shift = Q·then/Σthen − Q·now/Σnow` per cell, where Q is the region's HYDE total.
   Where `shift ≥ 0` the cell gains it: `new = hyde + STRENGTH·shift`. Where `shift < 0` the cell loses in proportion
   to how its share of the capacity fell: `new = hyde·(1 + STRENGTH·(share_then/share_now − 1))`. Then everything is
   rescaled so the region keeps Q exactly. (Until Nov 2026 losses were subtracted, `max(0, hyde + STRENGTH·shift)`, which
   emptied whole 0.5° blocks wherever HYDE had fewer people than the capacity model's share, as square holes in central
   and southern Africa around 5000 BCE.) A cell is moved only by what
   changed in the climate and coast, since HYDE's own pattern (rivers, cities) is in `hyde` and cancels in `then − now`.
4. **Back to 5′.** A block that lost people loses the same share in every HYDE cell in it. A block that gained
   spreads the gain evenly over its dry 5′ cells at that year's sea level, so new people look like 0.5° tiles.

**Islands nobody had reached take no part.** The app empties the islands in `footsteps-web/lib/firstSettlement.json`
before their first settlers ([grid-images.md](grid-images.md)). The generator reads the same file and the same cell-centre
rule (`unsettled_cells`): those cells keep HYDE's own pixel values, their land holds no capacity, and nobody is moved into
or out of them. So the app takes the same people from both images. Without this the spread put 39,206 people (against
HYDE's 2,217) on them at 10,000 BCE, mostly in the Greater Antilles, New Zealand and the Bahamas. **After changing a box or
year, regenerate, republish and bump `adjustedSpread`'s version in `footsteps-web/lib/dataFiles.json`**, then run the real-data decoder test (below).

## How strong (the open call)

`STRENGTH` = 1.0, the full climate-implied shift (`--strength 0..1`; 0 is HYDE). Why not less: the radiocarbon
check (`evidence/sahara_share.py`, p3k14c, one count per site per millennium) puts 28–47% of dated African sites
in the Sahara box from 9,000 to 3,000 BCE, against 12% at 0 CE. HYDE gives that box 8–10% of Africa's people;
the adjusted spread gives 15% (9,000 BCE) rising to 22–23% (8,000–4,000 BCE). Dated sites are not people
(research effort, deflated surfaces), so the radiocarbon share is an upper bound on the shift, and even the full
shift stays well under it. This is a choice, not a fit: the strength is not set per region from a radiocarbon curve
(the optional step in the task), because dates per region confound population with survey effort.

| Place (people) | HYDE 10,000 BCE | adjusted | HYDE 8,000 BCE | adjusted | HYDE 5,000 BCE | adjusted |
|---|---|---|---|---|---|---|
| Sahara box (15–30°N, 17°W–35°E) | 17,600 | 18,500 | 38,400 | 101,500 | 131,300 | 335,200 |
| North Sea floor (Doggerland) | 800 | 10,500 | 1,200 | 9,900 | 4,000 | 17,200 |
| Sundaland shelf | 2,700 | 24,300 | 4,300 | 22,600 | 8,300 | 26,900 |
| Beringia shelf | 80 | 450 | 90 | 1,900 | 130 | 1,200 |
| All shelf (mostly sea today) | 150,800 | 558,600 | 249,600 | 626,700 | 665,800 | 968,200 |
| People moved (of the world) | 17% | | 13% | | 10% | |

Before reading these: at 10,000 BCE ~17% of the world's people move, and the number is lower later, but it never
falls to zero while the climate differs from 1950's. Most of the 10,000 BCE movement is the capacity model's pattern
(Beyer's glacial-end climate vs 1950's), not the Sahara.

## Which years

10,000 to 4,000 BCE (7 images). The humid period ends ~3,500 BCE and Spratt sea level is within a few metres of
today's by 6,000 BCE, so later the shift is the capacity model's own noise: at 1,000 BCE 5.5% of people move and at
0 CE 4.5% with no Sahara or shelf to explain it. `--years` makes any HYDE year (1900 CE moves 0.1%: the climate is 1950's), but the default stops where the signal does. The people in HYDE's later years are
historical estimates, not a land-suitability spread, and are not adjusted.

## Known limits

- **A model of a model.** HYDE's early spread is itself an allocation. The adjustment says "capacity moved, so did people",
  at the NPP-fit's resolution (0.5°, ~55 km): new people look blocky next to HYDE's 5′ detail.
- **Sahara shift is set by hand.** `SAHARA_SHIFT_DEG` = 8° (rain reached ~23°N vs ~15°N now, Kuper & Kröpelin 2006;
  from memory, not checked against the paper). No palaeo-lakes, rivers or oases beyond today's courses (Lake Mega-Chad
  is drawn on the terrain but gives the spread nothing).
- **The Nile is not boosted.** Present-day rivers stand in for the past; the Nile cancels in `then − now`, so its
  people only lose share as the desert gains.
- **Doggerland has ~10,000 people at 10,000 BCE** (about 3% of Europe's HYDE total). Published Mesolithic figures for
  it are a few thousand; the capacity model does not know Doggerland was a wetland, only that it was land.
- **Regions are boxes.** Moves stay inside a box; the Arabian Peninsula west of 52°E sits with Africa
  (west Asia's box takes the rest) and Central America with South America.
- **No ice-sheet or Lake-Agassiz detail** beyond Krapp's ice mask; the Americas lose little because HYDE already has them small.
- **Totals match HYDE exactly** (regional totals are kept to float rounding; the WebP quantisation is within `grid_image.TOTAL_RTOL`).
- **Other empty islands still get people.** Only the islands in `firstSettlement.json` are closed. HYDE leaves some others
  empty, so they are in no list, and the spread moves people onto them: at 10,000 BCE about 620 in the Maldives, 460 on the
  Chathams, 80 on the Azores and a few dozen on South Georgia, Kerguelen, Tahiti's group and Mauritius. Totals are unaffected.

## In the app

On by default since 2026-11-28 (`?spread=0` off). The grid worker reads `/grid/adjusted/humans_{year}.webp` instead of `/grid/humans_{year}.webp`
for the seven years above (`ADJUSTED_SPREAD_YEARS` in `footsteps-web/lib/provenance.ts`, whose `yearSource` decides when a year's people are the adjusted spread and holds its label; `lib/adjustedSpread.ts` owns the images and the counter's note).
Everything downstream of the decoded grid follows: Units, Grid, the year cross-fade and unit morph, the hover card and the
empty-view note. Every other year, and every year with `?spread=0`, shows HYDE's own images.

- **Served from `grid/adjusted/`, not `grid_adjusted/`.** budgie already mounts `./app/grid` and Caddy caches `/grid/*`, so a
  subfolder needs no compose or Caddyfile change. The local build folder stays `data/tiles/grid_adjusted/`; `pnpm visual`'s static
  server maps one onto the other (`scripts/visual-lib.mjs`). For `pnpm dev`, copy the images to `footsteps-web/public/grid/adjusted/`.
- **The world total is HYDE's.** The counter shows `populationAt` (HYDE's totals) in Units and Grid, so it cannot move. The decoder
  also checks each adjusted image against `HYDE_TOTALS` (within 1%, `spreadTotalOk`) and draws HYDE's image instead, with a warning,
  if it does not match. `components/footsteps/hooks/adjustedSpread.real.test.ts` (`FOOTSTEPS_SPREAD_REAL=1`) decodes both sets with the
  browser's decoder: after the island exclusions, world totals agree to 1e-4 every year (tolerance 9e-4).
- **Labels follow what is drawn, not the flag.** `GridData.adjusted` is set only when the adjusted image was read and passed the total
  check. The counter's note says "Adjusted spread (modelled on HYDE)"; outside 10,000–4,000 BCE "10,000–4,000 BCE only; unchanged
  here"; with a missing file "unavailable: showing HYDE's". The legend's notes toggle and data note say it in Units; the hover card's
  people row reads "modelled · adjusted spread (modelled on HYDE)" (the way-of-life row still reads HYDE land use, so moved people on
  cells with no farmland are foragers); the grounding panel's confidence line and the empty-view note name it.
- **The -4,000 → -3,000 step is smoother with the flag, not jumpier.** HYDE's own Sahara box goes 242,000 → 627,000 people across
  that step; with the flag it goes 538,000 (adjusted) → 627,000 (HYDE). The existing cross-fade and morph carry it.
- **Britain thins at 8,000 BCE.** Moves stay inside the Europe box, so the people put on Dogger Bank and the dry southern North Sea
  come partly from Britain (the capacity model rates glacial-end Britain below 1950's). Worth a look in review.

Publish (home network): `GRID_ONLY=1 scripts/deploy-budgie.sh` rsyncs `data/tiles/grid_adjusted/humans_*.webp` and
`spread_report.json` to budgie `app/grid/adjusted/` (never `--delete`). `scripts/smoke.sh` checks -10000, -8000 and -4000: WARN while
unpublished, FAIL if present but not a lossless WebP.

## Publication follow-up, 2026-11-29

Regenerated all seven images with `--verify` using the proportional-loss method from e586635 and published with
`GRID_ONLY=1 scripts/deploy-budgie.sh`. All regional totals in `spread_report.json` agree. Raw decoded image totals
match the deployed HYDE images within 0.0086%; all seven public `?v=2` responses and origin responses match the
generated files byte-for-byte. Base population and land-use checksums are unchanged. Full production smoke passed
with an unrelated warning for the -6000 past-water terrain image.

`ADJUSTED_VERSION` is now 2; the running app adopts it through the normal code deployment after this commit lands.
The old `?v=1` response for -8000 was still cached, so publishing alone does not update existing cached requests.

The v2 images failed `adjustedSpread.real.test.ts` at -10000 (relative difference 0.007989089, tolerance 0.0009):
redistribution had moved people onto islands the app then emptied. Fixed in v3, below.

**v3, 2026-11-29: islands before their first settlers.** Regenerated all seven with `--verify` after closing those islands
to the spread (Method above). `ADJUSTED_VERSION` is 3. The real-data test passes against the live HYDE images (worst
relative difference 0.000096), the island cells are pixel-identical to HYDE's in all seven years, and every regional total
in `spread_report.json` agrees. Published before the code landed, by rsyncing only `data/tiles/grid_adjusted/` (the same
options as `deploy-budgie.sh`); the new files keep HYDE's raw totals too, so the running v2 app can read them. All seven
images and the report match byte-for-byte at the origin and publicly, including under `?v=3`.
