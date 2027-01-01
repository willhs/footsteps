---
id: task-0058
type: spec
purpose: "Footsteps: a visitor can use the map, time bar and cards with a keyboard or screen reader, and a check keeps it so"
tags: [offload]
steady_task_id: f2145a0a-5c5d-42da-8b7b-993b831e378b
offload: work
created: 2027-01-01
updated: 2027-01-01
size: M
---

# Footsteps: a visitor can use the map, time bar and cards with a keyboard or screen reader, and a check keeps it so

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: footsteps.willhs.me is public and has no accessibility check (no jsx-a11y or axe in the repo on 1 Jan 2027). The time bars already take keys (4ee85fd7) and the map has WASD panning; what the rest does is unknown. Verify first.

Do:
1. Add static rules (eslint-plugin-jsx-a11y or equivalent) to footsteps-web's lint: controls without a name, click handlers a keyboard can't reach, images without alt text.
2. Test and fix, in the shared component where there is one: every control has a name; Tab order follows the screen; cards and panels that open can be closed with Escape and give focus back; the time bars say the year in words; the one readout is announced when a change settles, not on every frame of a drag or while time plays; the about and not-found pages have sensible headings.
3. Respect prefers-reduced-motion where motion is decoration. Do not stop time playing when a visitor presses play.

Limits: the look stays exactly as it is (focus outlines only on keyboard focus), no new visible text, no new features, and first-load bytes must not grow beyond 2 KB. The map canvas itself stays a picture: give it a short name, don't try to describe every group. Don't edit .github/workflows.

Done when: the rules run in the existing lint command with no blanket disables; each new test was seen to fail with its fix removed; all tests, lint, types and the build pass; the report lists what was fixed and what is left.

## References

- Steady task: f2145a0a-5c5d-42da-8b7b-993b831e378b
