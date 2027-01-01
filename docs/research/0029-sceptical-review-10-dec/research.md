---
id: research-0029-sceptical-review-10-dec
type: research
purpose: "Sceptical cross-repo review of what landed 9-10 Dec 2026 (Footsteps atlas islands, herding gate, gap-fill cache, data-drift check, Samoa; Steady done-view images; screenquote shared-invite Sent shelf): one verdict per change with evidence"
date: 2026-12-10
tags: [research, review, atlas, food, day-api, screenquote, steady]
related: ["research/0025-overnight-wave-2026-12-05-sceptical-review/research.md", "research/0026-timeline-audit-gaps/research.md", "ops/food.md"]
---

# Sceptical review of 9-10 Dec 2026

Each commit was read against its intent. The review then looked for what the tests miss by running the code, opening the
committed data, and making light, read-only requests to prod (footsteps.willhs.me and screenquote's public `/api/version`).
Steady and screenquote were reviewed read-only. A defect found there is filed as a task in that project.
The evidence is in the review job's workspace `evidence/` (atlas/, herding/, cache-drift/, sq-steady/ and prod-mobile.png).

Confidence words: **confirmed** means run or observed; **plausible** means read in the code or data but not shown to matter on prod.

## Verdicts

| Change | Verdict | Evidence | Action |
|---|---|---|---|
| deep-footsteps 8473791: atlas island cells, uninhabited deep cells, world-total renormalisation | **Plausible issue** | The 6 new cells are present at HEAD and match the missing-islands table. Prod serves them: Tahiti 17,500, Rapa Nui 3,180 and Azores 100,000 in 1700, and Britain at 20,000 BCE reads "uninhabited, 0". The renormalisation matches `gridDataFrom` (`world_corrections.py:245-252` against `gridData.ts:336,361-365`). Every one of the 7,843 uninhabited cell-eras is a cell the map draws empty. **But** the Polynesian cells read "foraging, seasonal camp" at 35-59 people/km², while the map's `classifyCell` draws farmers there: its 5′ cells hold 1,590-5,000 people, above `SETTLED_MIN_CELL`=600, and the crop gate is open. The atlas's `way_of_life` uses only HYDE land use, and the islands have none. The log's "Azores ×2" should read "Marquesas ×2". | Task filed (deep-footsteps, M) |
| deep-footsteps 63357ab: herding gate (Sahara, Horn, Russia, Scandinavia, Hawaii, NZ) | **Plausible issue** | Rebuilding the committed gate from source gives the committed `domesticatesGate.json` exactly, and prod's bundle carries all 65 changed rows. Hawaii (1800) and NZ (1900) herding start only after contact, which is correct. **But** the reused `CAUCASUS` box (`regions.py:20`) at 8 ka moves 88 cells, including the Kuban, Kalmykia and Mangyshlak (42-45N), to -6000, about 1.5 ka before herding is attested north of the mountains. `RUSSIA_NORTH` and `RUSSIA_VOLGA_URALS` are also broad. The text at `animals.py:53` says "~800 CE", but its claim is 0.8 ka BP, about 1150 CE. | Task filed (deep-footsteps, S) |
| deep-footsteps 133502d: gap-fill cache key includes way of life | **Plausible issue** (fix correct but narrow) | Prod `GET /api/anthropology?lat=5&lon=15&year=-3000&fill=0` returns `gapfill: skipped`, way `foraging`, so the old farming row no longer matches. The key still leaves out the counts, shares and society the gap-fill prompt is written from. `atlas_version` has been 1 through at least 8 rebuilds. `merge_gapfill` only fills empty fields, which limits the harm. | Task filed (deep-footsteps, S) |
| deep-footsteps a5c55cb: prod verification of the above | **Confirmed defect next to it (pre-existing)** | The verification shows the gap-fill row missing. It does not cover **cached day cards**. `cache_key(day)` hashed only the request, although `prompt()` writes `known_facts(record)` into the day prompt, and the `Day` docstring claimed the key covered everything the prompt is written from. A day card cached while cell 5,15 was "farming" would still be served. | **Fixed here**: `cache_key(day, record)` adds the atlas facts, with a test |
| deep-footsteps 3295b00: data-drift exit codes | **Cleared** (one small gap) | 6 tests pass. A real run exits 1 on drift (food and dated sites are behind prod). An unreachable base exits 2. An exception at import time would still exit 1 and read as drift, but the script imports only the standard library. | None |
| deep-footsteps a747f99: drift workflow fails on any code other than 0 or 1 | **Cleared** | `set +e` captures `$?`. Run 48503522467 (2026-12-10 08:19Z) went green and opened issue #195 "Prod data is behind main". | None |
| deep-footsteps 36756ca: Samoa correction starts at 0 CE | **Confirmed defect (small)** | The weights are the same in Python and TS, and the atlas holds 0 at -1000 and 3,440 at 0 CE. But the map draws the nearest image year (`nearestDataYear`, `time.ts:82`), so from 500 BCE the raised 0 CE image is on screen. `correctionsAt` checked the weight at the slider year, so the "Raised" note was missing from -500 to -1. | **Fixed here**: the note also follows the drawn year, with a test |
| steady 06e7ea68 (job ec0ecf38): done-view images | **Not landed** | It is only on branch `done-view-show-images-inline-instead-of-ec0ecf`. Local main, origin/main and `ls-remote` are all at a045adec. A read of the diff found no XSS path (`http(s)` plus an image extension, React escaping, SVG refused). Two low risks: full-size attachments in a 110×200 box on mobile, and third-party image hosts seeing Will's IP. | None filed |
| screenquote c6de821: shared invites keep no Sent shelf | **Plausible defect** (the code is sound, but nothing switches it on) | The premise was inverted: this commit *removes* the shelf for shared invites. Every reader of the sent store goes through `Invite.from_row`, and counting leaks nothing. **But** `shared` defaults to 0, and nothing records `invites shared work` or `shared friends` being run on prod, the two shared invites research 0036 F1 found. Prod runs c6de821 (`/api/version`). It could not be confirmed against the prod DB, because this review made only public, unauthenticated requests. | Task filed (screenquote, attended) |

## Fixes made in this job

- `footsteps-web/lib/estimate.ts`: `correctionsAt` shows a region note when the slider year **or** the image year the
  map draws has a weight above 0. This only adds notes and never removes one. `estimate.test.ts` checks that Samoa's note shows at -400 and 0 but not at -600.
- `deploy/budgie/api/day_api.py`: the day cache key adds `known_facts(record)`, and the record is read before the cache
  lookup, so `generate` gets the same record. `test_anthropology_deep.py` checks that a changed grazing share with the same way of
  life gives a new key and that an unchanged cell keeps its key. **Cost:** every cached day card is orphaned once and
  regenerates on demand within the existing cap of 150 a day. A later atlas refresh that changes a cell's facts regenerates
  that cell's cards. This is intended: the card should agree with the record it is grounded on.

## Not checked

- screenquote's prod invite flags, which need prod DB access.
- The Steady done view on prod, because it has not landed.
- No paid model calls were made, so no day card was regenerated on prod.
