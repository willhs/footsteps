## [2026-12-27] refactor | The close-up ground's colours, tested and in clear steps

`lib/eraGround.ts` gives the close-up 3D ground its colour, biome, temperature and rain, and no test imported it. It now has 29, on made-up
images, written against the old code. `makeGround` is then split into the photo weights (which own their cache, one per ground tile), the colour of
one point, and the habitat lookups ([how the ground streams in](ops/close-up-scene.md#how-the-ground-streams-in)). The tests pass unchanged.
One fault is written down and left alone: the era colours do not join up at the 180 degree line, where each side keeps its own edge pixel.
