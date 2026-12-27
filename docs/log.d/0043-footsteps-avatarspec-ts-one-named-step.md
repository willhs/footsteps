## [2026-12-27] refactor | The 3D person is worked out in named steps

`avatarSpec()` was one function of about 100 lines whose random draws all come from one generator, so adding or moving one changed every
later part of every figure, unseen. It is now named steps (body and height, beard, colours, hair, ornaments and paint, work) in the same file, and
`DRAW_ORDER` lists every draw in order, held by a test ([from a person to a figure](ops/avatar.md#from-a-person-to-a-figure)). Each step's rules
have their own tests. No figure changed: the whole spec of 98 made-up people was pinned before the split and passes unchanged.
