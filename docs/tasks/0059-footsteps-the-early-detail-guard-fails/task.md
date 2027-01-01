---
id: task-0059
type: spec
purpose: "Footsteps: the early-detail guard fails in prove-guards.mjs (check it still does, then fix)"
tags: [offload]
steady_task_id: 182ed124-4ae1-4362-a1f1-e70e1ad2b998
offload: work
created: 2027-01-01
updated: 2027-01-01
size: S
---

# Footsteps: the early-detail guard fails in prove-guards.mjs (check it still does, then fix)

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Moved from director notes 1 Jan 2027. Seen 28 Dec 2026 in session local_6b20f946. Not re-checked since.

1 Jan 2027, how to do it. Run footsteps-web/scripts/prove-guards.mjs on current main (it breaks each guarded rule on purpose and expects that guard's test to fail). Find the guard for early detail (close-up detail loading too early) and say whether it still fails to catch its break. If it does: work out whether the break no longer breaks anything (fix the break) or the test no longer looks (fix the test), and say which. Then run every other guard too and repair any that fail the same way. If all pass, say so, change nothing else and finish. Limits: nothing a visitor sees may change; don't weaken or delete a guard; don't edit .github/workflows. Done when: every guard in prove-guards.mjs is proven, and all tests, lint and types pass.

## References

- Steady task: 182ed124-4ae1-4362-a1f1-e70e1ad2b998
