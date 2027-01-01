---
id: task-0056
type: spec
purpose: "Footsteps: one shared tool for breaking, replaying and timing code, so each job stops writing its own"
tags: [offload]
steady_task_id: 58ed20d2-4e6a-4a13-ad9b-fd4e93208404
offload: work
created: 2026-12-31
updated: 2026-12-31
size: M
---

# Footsteps: one shared tool for breaking, replaying and timing code, so each job stops writing its own

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

The check of agents' work since 20 December found that 13 sessions each hand-wrote a throwaway script to break the code on purpose, replay old against new, or measure speed. Three judged speed by the wrong measure: Node instead of a browser, and 16 spots a cell when the app asks for 1 to 8. In four sessions jest.mock('@/...') failed to resolve although imports of the same path work.

Verify first what already exists: scripts/checks, first-load.mjs, the visual comparison, and the verify scripts merged in spec 0048. Extend those; don't add a parallel set.

1. Break: given a file and a list of small edits, run the tests that cover it for each edit and say which edits nobody caught. It always restores the file, also when stopped half way, and refuses to start on a file with uncommitted changes.
2. Replay: compare a function's answers between main and this branch over a grid of places and years, and print counts and the first differences. Same input, same order, every time.
3. Speed: time the layers in a real browser with the numbers the app really uses, main against branch, with enough repeats to state the spread. It says "no clear difference" when that is the truth.
4. Make jest.mock resolve the same paths as imports, or fail with a message naming the form that works.
5. Try each tool on a real past change and give the command in one line in the doc where agents look when they test.

Each runs in about a minute by default. No app code changes, and the app's first load stays the same size. This repo is public: no private notes, session text, addresses or names. Pushing main deploys. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows; suggest wording for them in the report.

## References

- Steady task: 58ed20d2-4e6a-4a13-ad9b-fd4e93208404
