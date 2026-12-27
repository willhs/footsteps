## [2026-12-27] refactor | Placing groups on the map runs in named steps

`buildSettlementUnits` was one function of about 140 lines. It now runs five steps in the same file: how many groups each cell holds, which cells
ice or past water leaves out, each group's size and way of moving, the cell's people over its groups, and where each group goes
([the steps](ops/settlements.md#the-steps-in-code)). A cell's three streams of random numbers are named in one place, with why their order must
not change. The map is the same: every output array over a made-up world of 384 cells was pinned before the split and passes unchanged, and
200,000 made-up cells give the same bytes, in about a fifth less time.
