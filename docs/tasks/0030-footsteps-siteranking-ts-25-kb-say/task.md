---
id: task-0030
type: spec
purpose: "Footsteps: siteRanking.ts (25 KB), say why each dated site is shown and make the rule small"
tags: [offload]
steady_task_id: df36a637-e17b-4cc0-ab57-6fce7542eeef
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: siteRanking.ts (25 KB), say why each dated site is shown and make the rule small

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/components/footsteps/layers/siteRanking.ts chooses which dated sites get a mark at each zoom and year. At 25 KB it is hard to say why one site shows and another doesn't.

Pin today's choices with tests over several places, zooms and years, using the fixtures already in the repo. Then rewrite it as a few named rules applied in one order, each a small function with its own test, plus a debug function that returns the reason for one site. Delete special cases that change no pinned result, and say which. If a special case looks wrong but does change a result, keep it and list it for Will.

Nothing may look different. Aim for clearly fewer lines. Add one check that stops a new special case being added outside the ordered list.

Done when: jest, lint, tsc and build pass, and the note gives lines before and after.

Limits: stay out of terrain, fields.ts, routine.ts, FootstepsViz.tsx and docs/research/0035-step-change. No data/ folder and no live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: df36a637-e17b-4cc0-ab57-6fce7542eeef
