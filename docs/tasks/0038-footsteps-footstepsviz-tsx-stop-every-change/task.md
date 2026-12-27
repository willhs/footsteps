---
id: task-0038
type: spec
purpose: "Footsteps: FootstepsViz.tsx, stop every change going through one file (118 edits in 60 days)"
tags: [offload]
steady_task_id: 9dcc386a-f200-46f5-9e3a-a388a21291e1
offload: work
created: 2026-12-26
updated: 2026-12-26
size: L
compute: standard
---

# Footsteps: FootstepsViz.tsx, stop every change going through one file (118 edits in 60 days)

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: footsteps-web/components/footsteps/FootstepsViz.tsx was edited 118 times in 60 days, three times more than any other file. Almost every feature has to touch it, so changes clash and break each other.

Do: go through those 118 edits and group them by why they had to touch this file. Design the smallest change that lets the common ones (add a layer, add a control, add a piece of shared state) be made in one new place, without editing this file. Build it and move the existing layers and controls over. Show it works by redoing two past features and counting the files touched, before and after.

Pictures and behaviour stay the same: compare screenshots at several places, years and zooms, and check loading time, frame rate and re-draw count are no worse. Tasks 0031 (map grid), 0034 (flags) and 0035 (globals.css) own their files. Don't edit AGENTS.md, CLAUDE.md, .claude or .github/workflows.

## Done when

- [ ] Why 118 edits had to touch this file, grouped
- [ ] Layers and controls are added in one place without editing it
- [ ] Two past features redone, with files touched before and after
- [ ] Same pictures, no slower

## References

- Steady task: 9dcc386a-f200-46f5-9e3a-a388a21291e1
