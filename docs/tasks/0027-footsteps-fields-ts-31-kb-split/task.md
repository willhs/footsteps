---
id: task-0027
type: spec
purpose: "Footsteps: fields.ts (31 KB) split so each field rule has one owner"
tags: [offload]
steady_task_id: 30d912c0-146d-457f-b78b-b0609e6962d7
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: fields.ts (31 KB) split so each field rule has one owner

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/components/footsteps/layers/fields.ts is the biggest web file outside the terrain code and mixes where fields go, their shape, what grows in them and how they are drawn. Agents editing one part have to hold all of it.

Read AGENTS.md, docs/guides/common-mistakes.md and the callers first. Pin today's behaviour with tests before moving code (same inputs, same polygons, colours and counts). Then make a few modules, each owning one kind of rule behind a small interface, and delete what that makes unnecessary. Fewer lines overall is the aim, not more files. Add one static check (lib/guards or lint) that stops the most likely slip, and prove it by planting the slip.

Nothing may look different. The first-load rule stands: fields code must not enter the first chunk (guards/firstLoad.test.ts).

Done when: jest, lint, tsc and build pass; the note in the task folder gives lines before and after and what could not be checked here.

Limits: stay out of terrain, FootstepsViz.tsx and docs/research/0035-step-change; other sessions are working on peopleGen.test.ts and one other web module. No data/ folder and no live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 30d912c0-146d-457f-b78b-b0609e6962d7
