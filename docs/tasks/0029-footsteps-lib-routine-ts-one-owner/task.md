---
id: task-0029
type: spec
purpose: "Footsteps: lib/routine.ts, one owner per rule for what people do at each hour"
tags: [offload]
steady_task_id: ceffe469-aa2b-49bf-a772-0a1f0299f9d8
offload: done
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: lib/routine.ts, one owner per rule for what people do at each hour

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/lib/routine.ts (24 KB) decides what a person is doing at each hour, by season, era, age and place. Find which of its rules are repeated or second-guessed by its callers (person card, people on the map, close-up scenes), using the callers and git history, not guesses.

Pin today's behaviour first: a table test over many people, hours, seasons and eras. Then move each repeated rule to one owner, make the interface smaller, and delete what is left over. If a caller disagrees with routine.ts today, don't quietly pick a winner: keep both behaviours, write down the disagreement with an example, and leave it for Will. Add one static check that stops the repeated rule coming back, proved by planting it.

Done when: jest, lint, tsc and build pass; the note gives lines before and after, the disagreements found, and what could not be checked.

Limits: stay out of peopleGen.test.ts, terrain, fields.ts, FootstepsViz.tsx and docs/research/0035-step-change. No data/ folder and no live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: ceffe469-aa2b-49bf-a772-0a1f0299f9d8
