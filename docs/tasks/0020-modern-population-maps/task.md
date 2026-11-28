---
title: Real maps of people for 1950-2025
status: done
steady_task: 1e9c9fd5-1320-4547-83a8-a7620d9e671d
created: 2026-11-29
---

# Real maps of people for 1950-2025

Vision alignment: On a new endeavour — Want to reach my potential with software (goal: Footsteps: extend the timeline to today)

## Why

The slider reaches 2025, but 1950, 2000 and 2025 are HYDE's 1900 map scaled per UN region to UN WPP 2024
totals (`footstep-generator/modern_population.py`). Regional totals are right; where people live is 1900's.
Today is the one year every visitor can check, so a wrong map costs the most trust there: cities that grew after
1900 (Lagos, Shenzhen, Phoenix, Brasília) are missing or tiny. The city catalogue
(`footsteps-web/public/settlements.json`) also stops at 1900, so no city is named after it.

## What

1. A research note (docs/research/0021) picking an open gridded population source for 1950-2025 that downloads
   with no login or bot check, with a fallback.
2. People images for every decade 1950-2020 plus 2025, in `grid_image.py`'s encoding, each scaled to UN WPP 2024
   regional totals. 1950, 2000 and 2025 keep today's totals exactly (world total unchanged).
3. Modern city figures in the catalogue, so big modern cities are named and placed after 1900.
4. Labels per docs/philosophy/vision.md; docs/ops/grid-images.md updated; publish steps written down and run if the
   job reaches budgie.

## Success criteria

- At 2025 Lagos, Shenzhen and Phoenix are large cities in the people image (top cells hold millions, not 1900's
  thousands), checked by reading the decoded image at their coordinates.
- World totals at 1950, 2000 and 2025 are unchanged: the UN targets stay 2508, 6152 and 8225 M. (Found while
  building: the old images decoded 0.2 % off those targets, to 2512, 6142 and 8207 M; the new ones decode to the
  targets, so the counter moves by at most 0.2 %, toward UN.)
- No cell is clipped at `MAX_PEOPLE` at any modern year (or the clip is measured and documented: 3 cells at 2025,
  0.53 M people).
- `cityPopulation` returns a figure for Lagos and Phoenix at 2025.
- Web tests and generator tests pass.

## Scope

- `footstep-generator/modern_population.py` (rewrite), its tests.
- `footstep-generator/anthropology/modern_cities.py` (new), a committed compact city extract, `settlements.py`.
- `footsteps-web/lib/constants.ts` (`MODERN_YEARS`), `lib/time.ts` (totals), `components/ui/TimeReadout.tsx` (label).
- `docs/ops/grid-images.md`, `docs/ops/settlements.md`, `docs/philosophy/vision.md` (one line), research note.

## Won't do

- Modern farmland and terrain years (the goal's separate step; land use stays a copy of 1900's).
- Dots-mode PMTiles for modern years.
