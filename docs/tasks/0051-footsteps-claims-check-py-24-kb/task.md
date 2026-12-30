---
id: task-0051
type: spec
purpose: "Footsteps: claims_check.py (24 KB): each kind of claim check stands alone, and its errors say how to fix them"
tags: [offload]
steady_task_id: 11ccf701-8016-4afb-ad1b-b577c21e37b9
offload: done
created: 2026-12-30
updated: 2026-12-30
size: M
---

# Footsteps: claims_check.py (24 KB): each kind of claim check stands alone, and its errors say how to fix them

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

footstep-generator/claims_check.py checks that what the site says is backed by a source. It is one 24 KB file.

1. Split it so each kind of check is one small unit with its own tests, listed in one table that also gives its plain-English purpose. Keep the command and its exit codes as they are.
2. Each failure names the file and claim, says what is missing and what a valid fix looks like, so an agent can fix it without reading the checker.
3. It must pass and fail exactly the same claims as today. Prove it by running old and new over the whole repo and over a set of deliberately broken claims, one per check.

Don't change any claim, source, wording or world data. No population-data builds or large downloads. The repo is public: nothing private in it. Don't edit AGENTS.md, CLAUDE.md, .claude, .gent or .github/workflows.

## References

- Steady task: 11ccf701-8016-4afb-ad1b-b577c21e37b9
