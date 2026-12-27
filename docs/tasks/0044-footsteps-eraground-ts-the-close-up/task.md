---
id: task-0044
type: spec
purpose: "Footsteps: eraGround.ts, the close-up ground's colours tested for the first time and split into clear steps"
tags: [offload]
steady_task_id: 9494514e-8c09-4267-8488-73fb82343447
offload: cloud
created: 2026-12-27
updated: 2026-12-27
size: M
compute: light
---

# Footsteps: eraGround.ts, the close-up ground's colours tested for the first time and split into clear steps

Sent to a Claude cloud session with `manager offload send --cloud`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/lib/eraGround.ts gives the close-up 3D ground its colour, biome, temperature and rain. It is called for about 17,000 points per ground tile, and no test imports it. `makeGround` is one long function holding a cache, scratch arrays and the blend of two era images with a photo.

What to do:
- Tests first, on small made-up images, committed before any refactor: `sampleEraInto` at a pixel centre, halfway between two pixels, at both poles and at both ends of the map (180 west and 180 east); `baseLook` on grey, black and a pure colour; `FLAT_SEA`; `makeGround` with f at 0, 1 and 0.5; biome, temperature and rain from a made-up habitat image, including the no-data value; the detail path with a photo, by the coast and inland; and that a ground reads new pixels when its era images are swapped.
- Say in a test what happens today at the 180 degree line. If the two sides do not meet, write it down in the last commit message with the smallest fix. Do not fix it here.
- Then split `makeGround` into named pieces: the photo weights with their cache, the colour of one point, and the lookups. Output stays exactly the same.
- Keep it quick: no new allocation per point on the plain path. Measure both versions on the same made-up tile, at least five runs each, and put the two numbers in the last commit message. If the new one is more than 5% slower, undo that part.
- Break each piece once and see a test fail.

Not in scope: any change in how the ground looks, landColours.ts, terrainDetail.ts.

Done when: the tests written against the old code pass unchanged on the new code, and the two timings are recorded.

Third trial of a Claude cloud session through Manager (ADR 0152): do not dispatch it as a normal job.

## References

- Steady task: 9494514e-8c09-4267-8488-73fb82343447
