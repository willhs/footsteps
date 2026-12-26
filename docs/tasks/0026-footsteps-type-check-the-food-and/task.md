---
id: task-0026
type: spec
purpose: "Footsteps: type-check the food and anthropology Python in the test suite"
tags: [offload]
steady_task_id: adc17ff5-c84a-47c6-86a2-936e75e25bb5
offload: work
created: 2026-12-26
updated: 2026-12-26
size: S
compute: light
---

# Footsteps: type-check the food and anthropology Python in the test suite

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

First Deep Footsteps job on the work machine, so keep it small.

mypy is already a dev dependency but nothing runs it. Add footstep-generator/tests/test_types.py, which runs mypy over footstep-generator/food and footstep-generator/anthropology with settings in pyproject.toml, so the normal pytest run fails on a type error. Fix what it finds in those two folders with real types. No blanket ignores; a single-line ignore needs a reason. Don't change what any generator writes: generated output must stay byte-identical.

Prove the check works: plant one type error, see the test fail, undo it.

Done when: pytest passes, the new test takes under 30 s, and docs/guides/common-mistakes.md or the testing guide has one line on it.

Limits: no data/ folder and no live site here, so tests that need them skip. Don't edit .github/workflows (the token can't push it). No secrets, no deploys.

## References

- Steady task: adc17ff5-c84a-47c6-86a2-936e75e25bb5
