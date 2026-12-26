## [2026-12-26] test | The shared distances and grid cells have their own tests

`footsteps-web/lib/geo.test.ts` covers `distanceKm`, `fiveDegreeKey`, `gridCellOf` and `lowerBound`, which many modules use and
no test imported directly ([spec](tasks/0037-footsteps-tests-for-lib-geo-ts/task.md)): the poles, 180 degrees, cell edges, repeated
values and a length shorter than the array. Each function was broken on purpose and a test failed. No bug found.
