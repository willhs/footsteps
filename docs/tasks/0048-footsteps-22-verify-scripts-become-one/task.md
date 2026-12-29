---
id: task-0048
type: spec
purpose: "Footsteps: 22 verify scripts become one command that knows which checks a change needs"
tags: [offload]
steady_task_id: 963fb697-623e-4023-9029-49ad9ce4a00d
offload: done
created: 2026-12-29
updated: 2026-12-29
size: M
---

# Footsteps: 22 verify scripts become one command that knows which checks a change needs

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footsteps-web/scripts has 22 verify-*.mjs files and about 30 more that take pictures or measure. Most start their own browser and repeat the same setup. An agent changing the map has to guess which to run, so they get skipped or run for nothing.

Go through every script: what it proves, whether it still runs, how long it takes, and whether a unit test already proves the same. Delete the ones that no longer prove anything (say why for each). Give the rest one shared browser start-up and page-ready wait, a one-line description and the paths they cover. Then one command that takes the changed files, says which checks apply, and runs them one after another in one browser, with --list to only print them.

Do not change the app. Pictures and measurements stay separate commands, found through the same list. If the machine has no browser or graphics, say which scripts you could not run: never call them passing.

Done when: the command is described where the current scripts are, a test covers which paths pick which checks, and the report has the table with time and lines before and after.

## References

- Steady task: 963fb697-623e-4023-9029-49ad9ce4a00d
