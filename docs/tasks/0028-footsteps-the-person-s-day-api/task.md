---
id: task-0028
type: spec
purpose: "Footsteps: the person's-day API survives a slow, broken or over-budget model, proved by tests"
tags: [offload]
steady_task_id: 99bc63e6-6e0b-40dc-b081-c2a496247132
offload: work
created: 2026-12-26
updated: 2026-12-26
size: M
compute: light
---

# Footsteps: the person's-day API survives a slow, broken or over-budget model, proved by tests

Sent to the work machine with `manager offload send`. Build it as written: plan from
this spec as you would from a job's task.md, and follow the project's own instructions
and tests.

## Notes

The API behind a clicked person's day (deploy/budgie/api: day_api.py, day_prompt.py, openrouter.py, budget.py, store.py, gapfill.py, page_requests.py) calls a paid model on a public site. Read it end to end and make the path from request to stored answer one clear flow: each limit (spend, time, threads, size, retries) set and enforced in one place.

Use a fake model server on localhost. Cover: slow, hangs mid-answer, empty, half a JSON, wrong shape, 429, 500, budget used up part way, the store's disk full or its file corrupt, two people asking for the same day at once, and a client that leaves early. A visitor must always get a plain usable answer or a clear 'not available', and a failure must never be stored as a real day or cause a paid call to repeat without limit. Write each failing test first, then fix it; a suspicion with no failing test goes in the note as unproven.

No real model calls, no keys. Don't change prompts' wording or the spend limits' values.

Done when: pytest passes, the limits have one owner, and the note lists each case with its result.

Limits: no data/ folder and no live site here. Don't edit .github/workflows. No secrets, no deploys.

## References

- Steady task: 99bc63e6-6e0b-40dc-b081-c2a496247132
