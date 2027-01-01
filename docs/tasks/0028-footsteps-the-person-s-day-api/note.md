---
id: note-0028
type: note
purpose: "What the person's-day API does when the model or the store fails: each case, its result, the limits and what is unproven"
tags: ["api", "limits", "faults"]
related: ["./task.md"]
created: 2026-12-26
updated: 2026-12-27
---

# The person's-day API under a failing model or store

Spec: [task.md](task.md). Tests: `footstep-generator/tests/test_day_api_faults.py` (the real server over HTTP, a fake
model server on localhost, a real sqlite file). No real model was called.

## The one path

`day_api.py` (receive, check) → `answers.py`: stored answer? → join the call already being made for it, or count one
against the caps → `openrouter.py` (call) → check it is whole (`day_prompt.usable`, `gapfill.usable`, over `shape.py`)
→ `store.py` (keep) → reply. Only a whole answer is kept or served, on the way in and on the way out of the store.

## Limits

All set in `deploy/budgie/api/limits.py`. Spend values are unchanged (150 days, 50 gap-fills a UTC day, 30 per visitor
per hour).

| Limit | Value | Enforced in |
|---|---|---|
| Spend | the caps above | `budget.reserve_generation` |
| Time: receiving a request | 30 s in all, and per wait | `day_api.Handler` |
| Time: one model call | 90 s start to last byte (was 90 s per wait, so unbounded) | `openrouter._reply` |
| Time: store lock | 10 s | `store.db` |
| Time: turned-away visitor | 1 s (new) | `day_api.Server` |
| Threads | 32 served, 32 being told "busy" (new); past that, told without waiting | `day_api.Server` |
| Connections queued to be accepted | 64 (was the library's 5) | `day_api.Server` |
| Size | request 8 KB; prompt 2,000 tokens; model 4,000 tokens; reply read 512 KB (new) | `Handler`, `fit_budget`, `call_model` |
| Retries | none here: one paid call per request, shared between identical ones | `answers._new_answer` |

## Cases

"On main" is the same test file run against `origin/main`'s code, with only its hard-coded limits pointed at
`limits.py` so the tests could turn them down: 35 failed, 26 passed (before the burst test and later cases were added). On this branch
all 68 pass. "Not available" means
502 `Couldn't imagine this day right now.` for a day, and for an atlas record the sourced fields with `gapfill: failed`.

| Case | On main | Now |
|---|---|---|
| Slow, inside the limit | held | served and stored |
| Hangs mid-answer | held (silent for 90 s) | not available at the limit |
| Trickles (body or headers) | **never gave up** | not available at the limit |
| Empty reply or message | held | not available, not stored |
| Half a reply, half a JSON answer | held | not available, not stored |
| Answer marked as broken off by an error | **stored and served** | not available, not stored |
| Refusal; error body with a 200 | held | not available, not stored |
| Wrong shape, missing field | **stored as a real day**; a bad gap-fill broke its record on every later request | not available, not stored |
| Right shape, nothing in it | **stored as a real day** | not available, not stored |
| Reply too large | **read and stored** | not available |
| 429, 500 | held | not available, not stored |
| Keeps failing | held: stops at the caps | same |
| Budget used up part way; many at once | held | 429 for new ones, stored ones still served |
| Disk full when saving | **no reply**, after paying | the paid-for answer is served, not kept; asking again counts against the caps |
| Disk too full to count a call | **no reply** | no call; 503 for a new day, stored days still served |
| Store file corrupt, unopenable or locked | **no reply** | no call; 503 for a day, the sourced record for the atlas |
| A stored row unreadable or not whole | **no reply, or served as it was** | replaced by a new answer, within the caps |
| Any other fault | **no reply** | 503 |
| Two ask for the same day or place at once | **two paid calls**, also when failing | one call; both get its answer or its failure |
| The first of those two is over their own hourly limit | (no sharing) | the second is still answered |
| One day stalls | held | others are not held up |
| Visitor leaves early | **traceback in the log** | one log line; the answer is kept for next time |
| Request trickles in | **thread held for as long as it trickled** | cut off after 30 s |
| No thread free, request still being sent | **empty 503 or broken connection** | 503 `Busy right now.` |
| No thread free to serve or to wait on the visitor | not run (main had no thread limit) | 503 `Busy right now.`, sent without waiting |
| Turned away, then sends more | not run | not reset while the turned-away wait lasts |
| A burst of connections at once | not run; the queue was 5, and 8 at once were reset on macOS | 64 at once each get an answer or `Busy right now.` |

## Choices

- A corrupt store is not repaired or replaced. A new file would reset the day's counts, so the API says "not available"
  until someone moves `days.db` aside. That also drops the cached answers.
- A really full disk stops calls, even when today's count row exists: `reserve_generation` raises, so no call is made
  and a new day gets 503. Stored days are still served.
- A failed call still counts against the caps, as before. A long model outage can therefore use up a day's budget.
- A call given up at the time limit may still be billed by the provider. It was counted.

## Unproven

Suspicions with no failing test, and what was not tried:

- A request body over 8 KB is refused unread, so a client still sending it might see a broken connection instead of
  the 400. The page never sends one near that size.
- A model reply whose headers trickle: the visitor is answered on time (tested), but the reading thread lives until the
  other end stops. Spend caps limit how many there can be in a day.
- A gap-fill with almost nothing in it (one non-blank string, the rest empty) passes `gapfill.usable`, so it is stored.
- With no thread free even to wait on a visitor, one whose request is still arriving when the 503 is sent might see a
  reset connection instead of the reply. Only a request already received is tested.
- A burst of more than 64 connections, and the burst behaviour on Linux (only macOS was run).
- The per-visitor hourly counts are in memory: never pruned, and reset by a restart.
- `CF-Connecting-IP` is trusted from any caller. Reached without Cloudflare, the hourly limit could be sidestepped; the
  daily cap would still hold.
- Nothing was run against the real OpenRouter, Caddy or Cloudflare, or the server's `days.db`. A row there that fails the
  new check is asked for again (counted).
