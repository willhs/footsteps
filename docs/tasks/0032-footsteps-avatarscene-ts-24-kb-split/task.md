---
id: task-0032
type: spec
purpose: "Footsteps: avatarScene.ts (24 KB), split building a person from moving and drawing them"
tags: [offload]
steady_task_id: a0bad7fd-0436-499b-bac5-4ea76bc423f4
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: avatarScene.ts (24 KB), split building a person from moving and drawing them

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

avatarScene.ts loads a person's body and clothes, paints them, fixes hidden parts, poses them, animates them, lights the scene and runs the draw loop, mostly inside one function (mountAvatar).

Pin what can be tested without a graphics card first: which parts load for a person, which are hidden, the colours used, the pose at set times, and that everything is released on close. Then split it into building the person, moving them, and drawing, each with a small interface, leaving mountAvatar as the join. Closing and reopening quickly must never leave a loop, a listener or graphics memory behind; prove it with a test that opens and closes 20 times.

Same look: if a browser with software drawing works here, attach before and after pictures of six people at a fixed time; if not, say so and leave the picture check to home.

Add one check that everything created is registered for release, proved by planting a leak.

Limits: stay out of routine.ts and FootstepsViz.tsx. No data/ folder or live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: a0bad7fd-0436-499b-bac5-4ea76bc423f4
