---
id: task-0052
type: spec
purpose: "Footsteps: prove-guards.mjs (17 changes in ten days): each guard brings its own proof"
tags: [offload]
steady_task_id: 7f4b7b45-9023-4842-a59a-b4380ca88978
offload: work
created: 2026-12-30
updated: 2026-12-30
size: M
---

# Footsteps: prove-guards.mjs (17 changes in ten days): each guard brings its own proof

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/scripts/prove-guards.mjs shows that each automatic check really fails when its rule is broken. It is the most changed file of the last ten days (17 times), because every new check has to be added to it by hand.

1. Let each check keep its own broken example beside it, and have the script find them. A check with no example fails the run with a message saying what to add and where.
2. The same checks must be proven as today, with nothing dropped: compare the full list before and after.
3. Try to make it quicker without proving less: measure the run before and after, and run independent proofs side by side only if that is safe.
4. Update the one page that tells agents how to add a check.

Don't weaken or remove any check. No change to the site, world data or wording. The repo is public: nothing private in it. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows.

## References

- Steady task: 7f4b7b45-9023-4842-a59a-b4380ca88978
