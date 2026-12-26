---
id: task-0040
type: spec
purpose: "Footsteps: the time bar and time navigator share one idea of time, on touch, mouse and keyboard"
tags: [offload]
steady_task_id: 98b52dcb-2206-488b-a095-ec50c730e9d4
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: standard
---

# Footsteps: the time bar and time navigator share one idea of time, on touch, mouse and keyboard

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: TimeBar.tsx and TimeNavigator.tsx (16.5 KB each) in footsteps-web/components/ui were edited 23 times between them in 60 days. Both turn a position into a year and back.

Do: find what they each work out for themselves (position to year, snapping, year labels, BCE and CE, the jump over year zero, limits) and where they disagree. Put it in one tested module. Test that position to year and back lands on the same year across the whole range. Then use both at 390 and 1440 wide by touch, mouse and keyboard: drag past the ends, tiny moves, holding an arrow key, a screen reader's label. Fix what is wrong, with a test. The look stays the same: compare screenshots. Don't edit AGENTS.md, CLAUDE.md, .claude or .github/workflows.

## Done when

- [ ] One tested module for position and year
- [ ] Touch, mouse and keyboard checked at two widths
- [ ] Same look before and after

## References

- Steady task: 98b52dcb-2206-488b-a095-ec50c730e9d4
