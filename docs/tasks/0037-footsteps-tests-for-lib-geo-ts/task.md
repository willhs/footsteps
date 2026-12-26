---
id: task-0037
type: spec
purpose: "Footsteps: tests for lib/geo.ts, the shared distances and grid cells"
tags: [offload]
steady_task_id: 24999665-9634-4a81-93cd-e9ca6e6972a5
offload: cloud
created: 2026-12-26
updated: 2026-12-26
size: S
compute: light
---

# Footsteps: tests for lib/geo.ts, the shared distances and grid cells

Sent to a Claude cloud session with `manager offload send --cloud`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/lib/geo.ts holds the shared geography: distanceKm, fiveDegreeKey, gridCellOf and lowerBound. Many modules use it (rankSize, settlements, waysOfLife, demography, regionalGroup, whoTheyKnew, grounding, the grid worker) and no test imports it directly.

Add one Jest test file for it, placed and named like the other lib tests in footsteps-web. Cover what callers rely on:
- distanceKm: zero, symmetric, a quarter and half of the globe, a pair either side of 180 degrees, near a pole, one known city pair within 1%.
- fiveDegreeKey: a cell's south and west edges belong to it, negative coordinates, longitude 180 and beyond wraps, latitude 90 stays in the top row.
- gridCellOf: both poles, 180 west and 180 east, a cell edge, and that row * width + col stays in range, for two cell sizes.
- lowerBound: empty, before the first, after the last, exact hit, repeated values, a length shorter than the array.

Each expected value is worked out in the test or known, not copied from what the function returns. For each function, break the code once and see a test fail.

If a test shows a real bug, fix it only when the fix is small and safe and say so in the commit message; otherwise write it down in the commit message and leave the code. No other files change, apart from the docs fragments the repo asks for.

First trial of a Claude cloud session through Manager (ADR 0152): do not dispatch it as a normal job.

## References

- Steady task: 24999665-9634-4a81-93cd-e9ca6e6972a5
