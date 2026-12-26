---
id: task-0039
type: spec
purpose: "Footsteps: close3d.ts, one clear set of steps from zooming in to the 3D close-up and back"
tags: [offload]
steady_task_id: ac5d3402-3364-4611-bdcc-f235801d2ceb
offload: work
created: 2026-12-26
updated: 2026-12-26
size: L
compute: standard
---

# Footsteps: close3d.ts, one clear set of steps from zooming in to the 3D close-up and back

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: footsteps-web/lib/close3d.ts is 22 KB with 28 edits in 60 days.

Do: write down every state between the flat map and the 3D close-up, what moves it on, and what happens when the user zooms back half way, jumps to another place or year, or the scene fails to load. Restructure so the states and moves are one small table and everything else follows from it. Delete what nothing uses, with evidence. Test every move, including fast back-and-forth zooming; nothing keeps running or holding graphics memory after leaving the close-up (measure ten times in and out). Pictures stay the same, no slower. Don't edit AGENTS.md, CLAUDE.md, .claude or .github/workflows. If the file is sound and only long, say so and land what holds up.

## Done when

- [ ] States and moves listed as one table
- [ ] Interrupted and failed moves are tested
- [ ] Memory is steady after ten times in and out

## References

- Steady task: ac5d3402-3364-4611-bdcc-f235801d2ceb
