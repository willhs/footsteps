---
id: task-0049
type: spec
purpose: "Footsteps: routine.ts, one table of what people do through the day, checked for every era"
tags: [offload]
steady_task_id: 1771030a-65ed-4a4f-b1fb-7b488f256ae0
offload: work
created: 2026-12-30
updated: 2026-12-30
size: M
---

# Footsteps: routine.ts, one table of what people do through the day, checked for every era

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Maintenance, to make footsteps-web/lib/routine.ts (24 KB) safe to edit. Read it and everything that calls it first.

1. Separate the facts (who does what, when, in which era and place, and the source) from the code that picks an activity. Facts become typed rows; the picking becomes small pure functions.
2. Add one test that walks every era, hour and kind of person the map can show and checks: exactly one activity is chosen, no gaps or overlaps in the day, and nothing appears before its era.
3. No visible change: record the old answers for a fixed set of made-up people and hours, compare after, and report the count and any difference.
4. If a real bug turns up, fix it in its own commit with a test that fails first. Never change a historical fact or add a source from memory: list doubts in the report instead.

Stop and say so if the file is already in good shape. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent, .github/workflows or any population data.

## References

- Steady task: 1771030a-65ed-4a4f-b1fb-7b488f256ae0
