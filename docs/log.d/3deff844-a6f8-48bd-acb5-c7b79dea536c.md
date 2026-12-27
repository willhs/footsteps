## [2026-12-28] refactor | Every URL flag listed; `?settlements` and `?sites` deleted; a new flag now needs a decide-by date

All 46 flags are in one table ([audit](tasks/0034-footsteps-list-every-flag-delete-the/audit.md)) with their default, since when,
what was decided and how much code depends on each. Two were on by default and settled, `settlements` and `sites`, so they
and the old Units builder (even groups of 30, 60 and 300 at random spots) are gone. Old links that carry them open at the same
place and year. Nothing turned down in writing was still in the code. 33 flags wait for Will: 17 behind one question (should
"What to draw" keep a switch for each finished feature?) and 16 never decided.

A new flag needs `decideBy` in `lib/flagRegistry.js`; `lib/guards/flagDecideBy.test.ts` fails once that date is 60 days past.
View parameters need none, and the flags that existed before are exempt.

App and Python source (tests, proof scripts and docs apart): 62 lines added, 171 removed. `units.test.ts` (98 lines, five
cases, all for the old builder) is deleted. Web tests went from 2,888 to 2,854: 41 cases went with the two switches and the
old builder, 7 were added for the new check and old links. The built app before and after matched pixel for pixel on three
views with made-up population images (there is no real data on the machine that did this).
