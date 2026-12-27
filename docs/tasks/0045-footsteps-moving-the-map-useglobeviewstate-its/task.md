---
id: task-0045
type: spec
purpose: "Footsteps: moving the map (useGlobeViewState), its limits and WASD keys as plain functions with tests"
tags: [offload]
steady_task_id: ac54d625-ca58-43bd-b522-bb004d41b6b2
offload: cloud
created: 2026-12-27
updated: 2026-12-27
size: M
compute: light
---

# Footsteps: moving the map (useGlobeViewState), its limits and WASD keys as plain functions with tests

Sent to a Claude cloud session with `manager offload send --cloud`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/components/footsteps/hooks/useGlobeViewState.ts holds three things in one file: the limits on where the map can go, the "is zooming / is panning" flags, and the WASD keyboard pan with its easing. No test covers the limits or the keys.

What to do:
- Move the limits (zoom 0.5 to 20, latitude 85, the narrower longitude when zoomed out, default pitch and bearing) and the "did this count as a zoom or a pan" rule into plain functions with no React in them.
- Move the keyboard pan's arithmetic (speed, easing, degrees per pixel, when it comes to rest) into a plain function that takes the state and a time step and returns the next state. The hook keeps only the listeners and the frame loop.
- Tests for the plain functions: every limit from both sides, the longitude limit just below and at zoom 2, two keys at once are no faster than one, Shift is faster, it comes to rest after the last key, a long frame counts as 0.05 s, and one second of holding D moves the same distance at 30 and 60 frames a second, within a tolerance you state.
- Tests for the hook with fake timers and frames: keys typed in an input, textarea or editable element do nothing; Cmd, Ctrl and Alt do nothing; a quick tap still moves; a tap then a second press is not cut short by the first; leaving the window releases the keys; unmounting removes the listeners and stops the frames.
- The behaviour stays the same. If a test shows a real bug, fix it only when the fix is small and safe and say so in the commit message; otherwise write it down there.
- Break each function once and see a test fail.

Not in scope: arrow keys, touch, the time bar, FootstepsViz.tsx, MapCamera.tsx.

Done when: the hook file is mostly wiring, and every rule above has a test.

Fourth trial of a Claude cloud session through Manager (ADR 0152): do not dispatch it as a normal job.

## References

- Steady task: ac54d625-ca58-43bd-b522-bb004d41b6b2
