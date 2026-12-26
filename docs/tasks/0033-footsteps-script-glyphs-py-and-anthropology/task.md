---
id: task-0033
type: spec
purpose: "Footsteps: script_glyphs.py and anthropology/build.py, smaller steps and a check that every claim has a source"
tags: [offload]
steady_task_id: 7253993e-adb9-4d89-9853-64dbfc4ed30a
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: script_glyphs.py and anthropology/build.py, smaller steps and a check that every claim has a source

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

script_glyphs.py (28 KB) and anthropology/build.py (26 KB) are the two largest generator files that people edit by hand. They read hand-written facts, check them, fill gaps and write what the site shows.

Pin their output from the repo's own inputs first: byte-identical before and after. Then split each into read, check, fill and write, with one owner per rule, and delete unused paths, showing why.

Then strengthen the check on the hand-written files: every claim needs a source, a date range that makes sense, a place that exists, and no two entries that contradict each other for the same people and time. Run it over today's files and list what it finds in a note for Will. Don't change any fact yourself and don't add sources from memory. If there are many findings, record today's number and fail only when it grows.

Error messages must name the file, the entry and what to fix, because agents edit these files.

Limits: no web lookups needed. No data/ folder here, so say which steps couldn't run. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 7253993e-adb9-4d89-9853-64dbfc4ed30a
