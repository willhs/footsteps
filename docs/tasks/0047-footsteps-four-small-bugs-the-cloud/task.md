---
id: task-0047
type: spec
purpose: "Footsteps: four small bugs the cloud builds found (hair under a cap, body paint, the 180 degree line, a stuck pan key)"
tags: [offload]
steady_task_id: 98f89377-0192-4e56-8c0d-28f23c32fd26
offload: work
created: 2026-12-28
updated: 2026-12-28
size: S
compute: light
---

# Footsteps: four small bugs the cloud builds found (hair under a cap, body paint, the 180 degree line, a stuck pan key)

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Found on 27 Dec 2026 while other work kept behaviour the same, so left alone then. Prove each with a failing test before fixing it. If one turns out not to be real, say so and leave it.

1. Hair under a cap (avatarSpec.ts, hairFor). A hood turns covered hair into cropped hair; a cap does not. hairIsWrap then stays true and avatarBuild.ts paints the close-cut hair in the clothes' colour. Pinned example: "Amazon, 1000 CE: boy". Read in the code.
2. Body paint (avatarSpec.ts). Where the wardrobe row is firm, the atlas's modelled hair and ornaments are ignored, but its body paint still decides, because looks.paint does not ask whether the row is firm. Read in the code.
3. The 180 degree line (eraGround.ts, sampleEraInto). It stops at the image's edge instead of wrapping, so the ground's colour does not meet across the line. A test already states today's behaviour. Suggested fix is in commit 58256efb's message.
4. A stuck pan key (useGlobeViewState.ts). If a browser sends no key-up for a letter released while Cmd is held (known on macOS), the map keeps panning. Not reproduced.

1 and 2 change the pinned figures on purpose: update only the people they affect, and list them. Keep the order of the random draws.

## References

- Steady task: 98f89377-0192-4e56-8c0d-28f23c32fd26
