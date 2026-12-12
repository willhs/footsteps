# Plan: cited timeline-audit gaps

Task: [task.md](task.md). Research: [0028](../../research/0028-siberia-greenland-australia-sourced/research.md).
Trail: [decisions.tsv](decisions.tsv).

## Current state

- `footsteps-web/lib/regionTotals.ts`: `REGION_TOTALS` rows `{boxes, targetPeople, weights}`; a region's HYDE total is
  moved toward ONE `targetPeople` by a weight curve. Applied per cell in `gridDataFrom`; the place notes read `note`.
- `footstep-generator/world_corrections.py` ports it (reads `lib/worldCorrections.json`, exported by
  `lib/worldCorrections.test.ts`); `tests/test_world_corrections.py` checks the committed atlas
  (`deploy/budgie/api/anthropology.json.gz`) carries the tables' digest.
- Measured on the served images (`measure.py` in research 0028): HYDE's Siberia (the 1795 empire's Asian part) is
  1.32 M at 1600, 1.49 M at 1700, 3.79 M at 1800, 12.1 M at 1900; the counts are 236,000 (17th c.), ~0.5 M
  (1719-22), 1,188,200 (1795), 5,758,800 (1897, a larger area). Greenland's Norse zone has 1,150-1,200 at 1100-1300;
  Lynnerup 1998 puts the Norse peak at ~2,000.

## Data shape

`RegionTotal.targets: readonly [year, people][]` replaces `targetPeople: number`: ascending anchor years, the target
linear between them and flat outside. `weights` stays (0 = HYDE, 1 = target). Invariants: at least one anchor;
anchor years ascending; boxes of different regions never overlap (existing test). A one-anchor row is the old
single target, so Australia, the Congo and Samoa keep their behaviour exactly.

Design twice: (a) one Siberia row anchored only at 1800, (b) per-year targets. (a) leaves HYDE's 3x-high 1700 and
1900 on either side of a corrected 1800, so Siberia would shrink 1700→1800 then grow tenfold to 1900, a pattern
worse than HYDE's uniform error; (b) is a small type change and follows every count read. Picked (b).

## Phases

### Phase 1: the target curve
- [x] `regionTotals.ts`: `targets` + `regionTargetAt`; `regionTotalAt` uses it; existing rows become one anchor.
- [x] `world_corrections.py`: `region_target_at` from `targets`; JSON export writes `targets`.
- [x] Tests: one-anchor rows unchanged; a multi-anchor target interpolates and holds flat outside.

### Phase 2: the rows
- [x] `siberia` row: boxes of the 1795 empire east of the Urals, anchors 1600/1700/1800/1900 from Dmochowski 2019 p.225.
- [x] `norse_greenland` row: the Eastern and Western Settlements' box, Lynnerup 1998's ~2,000 peak, 1200-1300.
- [x] Tests for both (cities in/out, weights, targets inside the sources' ranges).

### Phase 3: evidence and docs
- [x] Before/after per region and year (measure.py prints before and after), into research 0028.
- [x] `UPDATE_WORLD_CORRECTIONS=1` export; rebuild the atlas digest with `build.py people` (or name why not).
- [x] Log and index fragments; AGENTS.md line if the shape changed.

## Assumptions

- Dmochowski 2019's 1795 and 1897 totals are of both sexes and include the indigenous (yasak) people: the page sets
  them beside the 1719-22 "male souls (i.e., around 0.5 million people)", so its totals are people, not souls.
- The 1897 figure (Siberia and the Far East) covers Amur, Primorye and Sakhalin, which the boxes leave out (China or
  Japan in 1795), so as a 1900 target it is a slight overestimate for the boxes. Still half of HYDE's.
- The 17th-century 236,000 (Dolgikh 1960 via Dmochowski) counts native peoples over a larger area; used at 1600, when
  Russians were a few thousand. Before 1600 HYDE is left as it is (no count); the ramp 1500→1600 is the cost.
- After 1900 HYDE's own figure by 1950 (the next image year; the 1950+ maps are a different source).
- Greenland 800: Late Dorset reached NW Greenland ~500 CE (Holly & Friesen 2025), HYDE has nobody there, but no source
  gives a number and the region-total row cannot scale empty cells. Left out.
- Australia 1000-1500: research 0017's row stands; Will chose not to follow Williams' 1450 peak. No change.
