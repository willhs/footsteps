---
id: task-0043
type: spec
purpose: "Footsteps: avatarSpec.ts, one named step per part of the 3D person, each with its own test"
tags: [offload]
steady_task_id: 0195c42a-b63e-431c-bebc-2bc6df24d4e1
offload: cloud
created: 2026-12-27
updated: 2026-12-27
size: M
compute: light
---

# Footsteps: avatarSpec.ts, one named step per part of the 3D person, each with its own test

Sent to a Claude cloud session with `manager offload send --cloud`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/lib/avatarSpec.ts decides everything about the 3D figure of a person. `avatarSpec()` is one function of about 100 lines that works out the body, clothes colours, hair, ornaments, paint, tool and work in turn, with every random draw taken from one shared generator. Adding or moving one draw silently changes every later part of every figure, and nothing says so.

What to do:
- First pin today's answers: a test over a spread of made-up people (child, adult, elder; both sexes; forager, farmer, herder, town; another kind of human; with and without an atlas record; with and without a routine state; at least 60 people over several years and places) that compares the whole spec with a stored result generated from the code before you change it. Commit that before any refactor.
- Then split `avatarSpec()` into named steps in the same file or a small folder beside it (body and height, colours, hair, ornaments and paint, work). Make the order of the random draws visible in one place, with a short comment on why it must not change.
- Every figure stays exactly the same: the stored result must not be regenerated after the first commit.
- Add tests for each rule on its own: natural materials keep their colours, a hood or cap hides the hair, a head cloth wins over the hair style, the atlas's hair beats the row only where the row is not firm, at most two ornaments, metal accents only after 2500 BC, a child uses the man's body.
- Break each step once and see a test fail.

Not in scope: the look of any figure, the wardrobe table, the SVG portrait, avatarScene. If you find a real bug, write it in the last commit message and leave the behaviour alone.

Done when: the pinned test passes unchanged from its first commit, each step has a test, and no step is longer than about 40 lines.

Second trial of a Claude cloud session through Manager (ADR 0152): do not dispatch it as a normal job.

## References

- Steady task: 0195c42a-b63e-431c-bebc-2bc6df24d4e1
