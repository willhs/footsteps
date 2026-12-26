---
id: task-0041
type: spec
purpose: "Footsteps: every estimate shows how sure we are, from one rule (estimate.ts)"
tags: [offload]
steady_task_id: 09cdffb4-0aa4-44a8-81c8-3e31c33f1e50
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: standard
---

# Footsteps: every estimate shows how sure we are, from one rule (estimate.ts)

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: footsteps-web/lib/estimate.ts (18 KB, 11 edits in 60 days) decides the numbers people read. A number that looks more certain than its evidence is the worst mistake this app can make.

Do: list everywhere the app shows a number or date to a visitor, where it comes from, and how it says how sure we are. Give rounding, ranges and wording one owner, and make other places use it. Add a check that fails when a component prints a raw estimate without it. Test the edges: tiny populations, very old dates, ranges that cross zero, no data. List any wording that should change as suggestions for Will rather than rewriting the voice. Task 0028 owns the person's-day API. Don't edit AGENTS.md, CLAUDE.md, .claude or .github/workflows.

## Done when

- [ ] Every number shown is listed with its source and certainty
- [ ] One owner for rounding, ranges and wording
- [ ] A check catches a raw estimate

## References

- Steady task: 09cdffb4-0aa4-44a8-81c8-3e31c33f1e50
