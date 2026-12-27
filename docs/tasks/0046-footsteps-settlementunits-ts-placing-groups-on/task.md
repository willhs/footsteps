---
id: task-0046
type: spec
purpose: "Footsteps: settlementUnits.ts, placing groups on the map as named steps, with the same map to the last number"
tags: [offload]
steady_task_id: eb86c7a0-791e-4146-a199-1d6633a7c013
offload: cloud
created: 2026-12-27
updated: 2026-12-27
size: M
compute: standard
---

# Footsteps: settlementUnits.ts, placing groups on the map as named steps, with the same map to the last number

Sent to a Claude cloud session with `manager offload send --cloud`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/components/footsteps/layers/settlementUnits.ts turns each cell's people into the bands, camps, villages and towns drawn on the map. `buildSettlementUnits` is one function of about 140 lines with two passes over every cell of a year (hundreds of thousands), and it was edited 15 times in 60 days.

What to do:
- First pin today's answers, before any refactor: made-up grids of a few hundred cells covering all four kinds, thin and full cells, with and without ranked sites, wet town centres, cells shut off by ice and by water, all the farming layouts, and with and without the dwelling table. Compare every output array exactly with a stored result (a hash per array is fine, if a failure says which array changed). Commit that first and do not regenerate it later.
- Then split the function into named steps: how many groups each cell holds, which cells are left out and why, each group's size and way of moving, and where each group goes. The order of each random stream stays visible, with a short comment on why it must not change.
- Tests for each step on its own, including: people in a full cell add up to the cell's count, a thin cell holds a whole group or none, groups never sit in the sea when a dry spot exists, and ids stay unique within a year.
- Keep it quick: time old and new on the same made-up grid of 200,000 cells, at least five runs each, and put both numbers in the last commit message. If the new one is more than 5% slower, undo that part.
- Break each step once and see a test fail.

Not in scope: gridData.ts, gridWorker.ts, siteRanking.ts, settlementLayout.ts (other work is changing the grid files), and any change to what the map shows. If you find a real bug, write it in the last commit message and leave it.

Done when: the pinned test passes unchanged from its first commit, every step has a test, and both timings are recorded.

Fifth trial of a Claude cloud session through Manager (ADR 0152): do not dispatch it as a normal job.

## References

- Steady task: eb86c7a0-791e-4146-a199-1d6633a7c013
