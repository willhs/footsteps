---
id: task-0034
type: spec
purpose: "Footsteps: list every ?flag, delete the ones already decided, and say which still need Will"
tags: [offload]
steady_task_id: c2dae6d6-e2e9-4dbc-ace7-b72578fb2749
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: list every ?flag, delete the ones already decided, and say which still need Will

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Many Footsteps features were built behind address flags such as ?herds=1, ?shelters=1, ?pastwater=1, ?sheet=1 and ?tilt=1. Some are on by default now, some were turned down, and some were never decided. Each one doubles what the code and tests must handle.

From the flag registry, git history and docs, make one table: flag, what it does, on or off by default, since when, what was decided and where, and how much code depends on it. Then:
- **On by default and settled:** delete the flag and the old path.
- **Turned down in writing:** delete the flag and its code, naming the decision.
- **Undecided, or you aren't sure:** leave it alone and list it for Will, with a link that shows it and one sentence on what to look at.

Keep shared links working: an old link with a removed flag must still open the same place and year.

Add a check that a new flag needs a decide-by date, and fails with a clear message once that is 60 days past.

Nothing visible changes for a visitor without flags. Report lines and tests removed.

Limits: stay out of fields.ts, siteRanking.ts, routine.ts, avatarScene.ts and the grid hooks except for removing a dead flag's branch; if that would clash, list it instead. No data/ folder or live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: c2dae6d6-e2e9-4dbc-ace7-b72578fb2749
