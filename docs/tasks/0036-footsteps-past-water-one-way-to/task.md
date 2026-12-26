---
id: task-0036
type: spec
purpose: "Footsteps: past water, one way to describe an old lake or coast instead of a script for each"
tags: [offload]
steady_task_id: 94772f6e-8966-4428-b57b-0a4e1b4a4639
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: past water, one way to describe an old lake or coast instead of a script for each

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

Past lakes and coasts (Mega-Chad, the Basin of Mexico, ice age Europe, Mesopotamia) are each built by their own Python: past_water.py (405 lines), past_water_texcoco.py (289 lines), past_water_lgm.py and others. Adding another place means copying one.

Read them all with docs/ops/past-water.md. Say what they share and what really differs. Pin each one's output from inputs in the repo: byte-identical before and after. Where a step needs data that isn't here, pin the function on a small made-up input and say so.

Then make one small pipeline, where a place is described by a short data entry (dates, water levels, sources, how sure we are) and only truly different modelling keeps its own function. Delete the copies.

Prove it helps: add one made-up lake in a test using only a data entry.

Add a check that every place names its sources and its uncertainty. List any existing place that lacks one for Will; don't invent sources.

Limits: don't change any level, date or shape visitors see. No web lookups, no data/ folder. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 94772f6e-8966-4428-b57b-0a4e1b4a4639
