# Plan: real maps of people for 1950-2025

Task: [task.md](task.md). Research: [0021](../../research/0021-modern-population-source/research.md).
Vision alignment: On a new endeavour — Want to reach my potential with software

## Current state

- `footstep-generator/modern_population.py` scales `humans_1900.webp` per UN region box (`region_of`) to
  `UN_TOTALS` for 1950/2000/2025 and copies 1900's land use and habitat use to those years.
- `footsteps-web/lib/constants.ts` `MODERN_YEARS = [1950, 2000, 2025]`; `lib/time.ts` `HYDE_TOTALS` carries their
  world totals; `TimeReadout.tsx` labels every year after 1900 "rough".
- `settlements.json` cities come from Reba et al. 2016 with observations up to 1900 (`settlements.py`
  `read_cities` drops later years); `cityPopulation` returns 0 after a city's last observation.

## Data shape

- People grid: `float64[2160, 4320]`, people per 5′ cell, row 0 at 90° N, column 0 at 180° W (as `grid_image.py`).
- A modern year is one row of a table: `year → (source, UN regional targets)`, with source either
  `ghs` (GHS-POP R2023A epoch of that year) or `blend` (HYDE 1900 → GHS 1975, per cell in log1p space).
  Invariants: each region's sum equals its UN target; a cell with nobody in the source stays empty; no cell over
  `MAX_PEOPLE`.
- City: the catalogue's `{id, name, lon, lat, observations: [year, people][], source}`. Modern observations are
  GHS-UCDB urban-centre populations at 1975…2025 by 5 years; a centre within `MATCH_KM` of a Reba city adds to it,
  otherwise it is a new `ucdb:` city.

## Phases

### Phase 1: research note
- [x] Probe HYDE 3.5 (Yoda + DOI), GHS-POP, WorldPop, GPW v4 for licence, years, resolution, scripted download.
- [x] Write docs/research/0021-modern-population-source/research.md with the pick and the fallback.

### Phase 2: people images
- [x] Rewrite `modern_population.py`: read GHS-POP 30″ GeoTIFFs from their zips (`tifffile`), sum 10×10 blocks to 5′,
      blend 1950-1970, scale to UN regional targets, encode with `grid_image.quantise`, copy 1900 land use.
- [x] Tests in `footstep-generator/tests/test_modern_population.py`: block sum keeps totals, blend endpoints, region
      scaling hits targets, empty cells stay empty.
- [x] Build all nine years; check Lagos/Shenzhen/Phoenix cells, totals, MAX_PEOPLE.

### Phase 3: app
- [x] `MODERN_YEARS` → 1950…2020 by 10 plus 2025; `HYDE_TOTALS` gets the new years' decoded totals.
- [x] `TimeReadout`: "rough" only for 1900-1975 (the blend); from 1975 the tooltip names GHS-POP.
- [x] Web tests pass.

### Phase 4: modern cities
- [x] `anthropology/modern_cities.py`: UCDB gpkg → committed `modern_cities.csv` (centres ≥ `MIN_PEOPLE` in 2025),
      and a merge into the catalogue; `settlements.py` calls the merge so a rebuild keeps it.
- [x] Tests; `cityPopulation` gives Lagos and Phoenix at 2025.

### Phase 5: wrap
- [x] Docs: grid-images.md, settlements.md, vision.md line, AGENTS.md line, log fragment.
- [x] Screenshot of the app at 2025 near Lagos (UI label changed).
- [ ] Publish to budgie with `GRID_ONLY=1 scripts/deploy-budgie.sh` (after the code commit; see the job summary for whether it ran).

## Assumptions

1. GHS-POP R2023A is the source (CC BY 4.0, 1975-2030 by 5 years, scripted download from the JRC FTP). HYDE 3.5's
   own 1910-2025 grids would be the better match but the Yoda portal and its DOI still sit behind Anubis (checked
   2026-11-29), so it is the fallback for when Will downloads it by hand.
2. 1950, 1960, 1970 have no open gridded source reachable here: they are a per-cell log1p blend of HYDE 1900 and
   GHS 1975, scaled to UN totals, and keep the "rough" label.
3. 1950/2000/2025 keep the existing `UN_TOTALS` so the world total is unchanged; the new years take UN WPP 2024
   medium-variant figures from `WPP2024_TotalPopulationBySex.csv.gz` (downloaded 2026-11-29). The old three differ
   from that file by ≤ 0.3 %; aligning them is a one-line follow-up, not this task.
4. Region boxes stay as they are (`region_of`); GHS's own country split is finer, but the boxes are what the counter
   and regional totals already use.
5. Land use and habitat use for the new years are copies of 1900's (modern farmland is the goal's next step).
6. Shenzhen sits inside GHS-UCDB's Pearl River Delta centre (named Guangzhou), so it is named as part of that centre;
   the grid shows it as its own dense cells.
7. Grid images are served with a 1-day cache plus 7-day stale-while-revalidate; replaced 1950/2000/2025 images can
   show the old map to a repeat visitor for up to a week. Accepted: no versioned URL.
