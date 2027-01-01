---
id: task-0057
type: spec
purpose: "Footsteps: a check finds code nothing uses, and the dead code it finds is removed (web and Python)"
tags: [offload]
steady_task_id: 7d7b5e06-89a8-4036-84b6-2ee238a0deac
offload: work
created: 2027-01-01
updated: 2027-01-01
size: M
---

# Footsteps: a check finds code nothing uses, and the dead code it finds is removed (web and Python)

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Why: December's refactors removed a lot by hand (for example lib/countSource.ts, found dead days after its last caller went), and no check looks for it. Agents read and copy dead code. Verify first.

Do:
1. Add a check for footsteps-web that lists unused files, exports and dependencies. Use knip if it installs from the npm registry; otherwise a small script. Add one for footstep-generator and deploy/budgie/api (vulture or a small script). Cover entry points that only scripts, tests, Docker or CI start.
2. Remove what is really dead. Before each removal, search for dynamic use: flags in lib/flagRegistry.js, lazy imports, workers, scripts/, docs that tell a person to run it. Code behind a flag that is off is NOT dead: leave it.
3. Make the checks part of test commands CI already runs, with a message that says how to fix a failure. Don't edit .github/workflows.
4. Exceptions sit in one list with a reason; a stale exception fails the check.

Limits: nothing a visitor sees may change, and first-load bytes must not grow. Don't regenerate population or map data, and don't delete data files. Leave docs/research scripts alone.

Done when: the checks pass on a clean checkout under existing CI commands; recorded trials show each fails on a planted unused export, file and Python function; all tests, lint, types and the build pass; the report gives files and lines removed and lists anything you were unsure about.

## References

- Steady task: 7d7b5e06-89a8-4036-84b6-2ee238a0deac
