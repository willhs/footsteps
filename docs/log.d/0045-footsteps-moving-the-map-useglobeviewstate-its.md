## [2026-12-27] refactor | The map's limits and the WASD pan are plain functions with tests

`useGlobeViewState` held the limits, the zooming and panning flags and the keyboard pan in one file, and nothing tested the limits or the keys.
The limits and what counts as a zoom or a pan are now `footsteps-web/lib/viewLimits.ts`; one frame of the WASD pan is
`footsteps-web/lib/keyboardPan.ts`; the hook keeps the view, the listeners and the frame loop. The hook's tests were written against the old
file first, and a random run of keys, zooms and pans gave the same views and flags from both, frame by frame. The old longitude limit had a
floor of 10 degrees that no allowed zoom could reach; it is gone. The pan goes about 1% further in its first second at 30 frames a second than at 60.
