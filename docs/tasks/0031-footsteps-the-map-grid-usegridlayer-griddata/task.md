---
id: task-0031
type: spec
purpose: "Footsteps: the map grid (useGridLayer, gridData, gridWorker), one clear path from request to picture"
tags: [offload]
steady_task_id: 6855371d-30b6-42b0-8c6c-33791f933cc1
offload: work
created: 2026-12-26
updated: 2026-12-26
size: L
compute: light
---

# Footsteps: the map grid (useGridLayer, gridData, gridWorker), one clear path from request to picture

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

These three files changed 98 times between them in 45 days, more than anything except the main map component. They fetch, decode, mix and hand over the people grid as the year and zoom change, and rules about stale answers, cancelling and what to show while waiting are split across all three.

Read the git history for the bugs that kept coming back. Draw the path from 'the year changed' to 'the picture changed' in the note, with who decides each step. Pin today's behaviour with tests: fast scrubbing, answers arriving out of order, a failed fetch, a worker error, going back to a year already loaded. Then give each rule one owner and make the hook a thin join. Delete what can't be reached, showing why.

The picture must stay the same for the same inputs: compare the layers' data arrays before and after over at least 20 years and zooms from the fixtures. No slower: report jest timing or a small benchmark before and after.

Add one check that stops the most common returning bug, proved by planting it.

Limits: stay out of fields.ts, siteRanking.ts, FootstepsViz.tsx and terrain. No data/ folder or live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 6855371d-30b6-42b0-8c6c-33791f933cc1
