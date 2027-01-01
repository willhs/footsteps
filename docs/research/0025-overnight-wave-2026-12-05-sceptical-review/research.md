---
id: research-0025-overnight-wave-2026-12-05-sceptical-review
type: research
purpose: "Sceptical review of the 5 Dec overnight Footsteps wave (05c70e4, 868b36e, 7841ff6, e61561f) and the seven commits landed after it, checked in code, tests and against prod"
date: 2026-12-06
status: done
tags: [review, settlements, modern-cities, first-load, firelight, sky, person-card, prod]
related: ["research/0024-later-landings-2026-11-29-sceptical-review/research.md", "ops/settlements.md", "ops/first-load.md"]
---

# Sceptical review of the 5 Dec overnight wave

**Question.** Do the four overnight commits (e61561f, 7841ff6, 868b36e, 05c70e4) and the seven landed since (4a5ebb1, 6a92a3d,
ae15fab, e1e5e89, abc88ae, 16a2a96, 8a1a437) do what their messages say? What could they break? Is prod running main?

**Answer.** Yes. All eleven do what they claim, and none broke anything I could find. Prod serves main's tip (`8a1a437`). One small defect
was found, and it is a gap 7841ff6 left rather than a regression: EA012 code 4 still says "uncle" where the codebook means the
husband's mother's brother (Steady task d3787672).

## Prod matches main

- `https://footsteps.willhs.me/version.txt` = `8a1a437b3c1c7fe7f30d7c9178765a294ac37a7b` = `main`. The last deploy run (47500388545) built
  that SHA and succeeded. `origin/main` had nothing newer.
- Prod's `settlements.json` has the same sha256 as main's (a915eef0…). It has 1,316 `fadeFrom: 1950` cities, Rotterdam runs to 2025
  and Delft stops at 1900.
- `scripts/smoke.sh https://footsteps.willhs.me` passes: HTML, API, PMTiles, grid, land use, terrain, terrain detail, adjusted spread
  and habitat.
- In headless Chromium (Metal), the 9 views below loaded with **no console errors and no 4xx/5xx responses**: default, Dhaka 1950/1960,
  India 1960, Rotterdam 1950, 6000 BCE spread, Alps zoom 13, Rome zoom 5, and the sky tilt. The only failed requests were
  `ERR_ABORTED`, which are requests cancelled when the page closed.

## How before/after was done

I built two static exports, the pre-wave tree `57f8765` and main `8a1a437`. Each was loaded at the prod URL with Playwright. The
app's own files (HTML, JS, `settlements.json`) came from the local build, and everything else (the data) came from prod, read-only.
So both builds drew the same data, and only the code and catalogue differed.

## Per commit

**e61561f: modern cities, bracketed names and the 5× rule.** The diff of `settlements.json` changes exactly two cities: Rotterdam
gains the 2025 figures and Delft loses them. The `BIG_FACTOR` rule only applies inside `MATCH_KM` (25 km), and centres are read
biggest first, so a large neighbour is rarely stolen. The Hague (236 k in 1900) still stops at 1900, because the "Rotterdam
[The Hague]" conurbation is one centre. That was already true before this commit and is the documented one-city-per-centre rule.

![Rotterdam 1950, before | after](evidence/compare-rotterdam-1950.webp)

**05c70e4: constant growth from 1900; GHS-only cities fade in.** The code matches the message. No figure from 1900 onward is 0, so
`previous * (count/previous) ** along` cannot divide by zero. The 1,316 `ucdb:` cities all carry `fadeFrom: 1950`. At 1960
Dhaka's and Calcutta's glows shrink, and about 60 GHS-only names appear in Bengal where there were 4. Groups, whole map at 1950:
2,485,070 before, 2,542,522 after. The people a smaller city no longer takes stay in the cells as groups.

![Dhaka 1960, before | after](evidence/compare-dhaka-1960.webp)

Not a defect, but worth knowing: Dhaka at 1.9 M in 1950 is still well above the UN's figure (about 0.4 M), because GHS's 1975 urban
centre (8.9 M) is a conurbation. The commit and `settlements.md` both say it is unchecked against UN WUP. Every city with people
gets a full-size name, so a city that is 4% faded in at 1951 is labelled like one at 1975. That is the existing label rule.

**7841ff6: EA031 codes 6-8; EA012 code 3.** Both are checked against the D-PLACE codebook (`codes.csv` in the EA zip): EA031 6-8
describe towns or cities that existed, not a community size, and EA012-3 is "optionally uxorilocal or avunculocal". Correct. **Gap:**
EA012-4 ("Optionally patrilocal (or virilocal) or avunculocal") still reads "the husband's father's or uncle's family". Plain "uncle"
suggests the father's brother, which is just patrilocal again. Filed as task d3787672 (XS).

**868b36e: spread note reads the early grid.** At 6000 BCE the note left "loading" at **9.0 s** before and **3.2 s** after, on the
same data. This closes research 0024's finding 2 (task ef9d6dd9). `loadGridData` joins the year's existing request, so there is no
extra decode. "Groups, whole map" still reads 0 until the whole-map units finish. That count reads the units, not the grid, and is
unchanged by this commit.

**4a5ebb1: firelight warm-up, grid only, 6 years.** In 40 s, a default visit fetched 18 people years before and 5 after (plus
-4000, from `/grid/adjusted/`). I patched the minified warm-up step to log each pick. It warmed exactly -2000, -3000, -1000, -4000,
0 and 100, then stopped. Small nuance: the window is centred on the lower year of the pair on screen (`warm(y0)`). At the default
1000 BCE that is -2000, not "the time".

**6a92a3d: terrain detail waits for the zoom.** Prod default view: 0 `/terrain/detail/` requests. Zoom 5: 26 requests. Close-up: 4.
Holds.

**ae15fab: fields.ts out of the first chunk.** It is in its own chunk (`809`), and the page chunk no longer holds it. A default
visit still fetches `809` after the first people, because `Close3DLayer` imports `BLOCK_M` from fields and Close3D is prefetched
after the first people. The first-chunk claim holds. The comment in `useLand.ts` ("loaded when the flag is on and groups are in
view") overstates it.

**e1e5e89: no "Band of 1".** `groupPeople` is now `nominalPeople(kind, people)`, as drawn. The tests pass, and the one test that
needs a size of 1 sets it by hand.

**abc88ae: Alps seam hypothesis.** Docs only. The open look is already task e88ec89b.

**16a2a96: verify-time-of-day.mjs.** It runs green on main's build with real data: night/day 0.18-0.43 in all five looks and
consoles clean. It also fails when it should: with `--ratio 0.1` it fails 3 checks and exits 1. This restores the check research
0024 found lost (task d74b3712).

**8a1a437: hand-tilt cap 80° with the sky.** The same right-drag gave 53.9° before and 66.3° after. A longer drag reached **80.0°**
on prod with the sky in frame, and the 900 ms re-anchor left it at 80°. Zooming out of the close-up clamps the pitch back to 60°
with no errors. The sky is on by default, so this is live for every visitor, not only with `?sky=1`.

![Tilt: pre-wave (53.9°, capped) | prod (80°, horizon and sky)](evidence/sky-tilt-before-53deg.webp)
![](evidence/sky-tilt-prod-80deg.webp)

## Verdicts

| Commit | Claim | Verdict | Notes |
|---|---|---|---|
| e61561f | Rotterdam, not Delft, takes the centre | Holds | Only those 2 cities change |
| 7841ff6 | EA031 6-8 and EA012-3 wording | Holds, one gap | EA012-4 "uncle" left: task d3787672 |
| 868b36e | Spread note reads the early grid | Holds | 9.0 s → 3.2 s |
| 05c70e4 | Constant growth from 1900; GHS cities fade in from 1950 | Holds | Dhaka 1950 still above UN (documented) |
| 4a5ebb1 | Warm-up grid only, 6 years | Holds | 18 → 6 years; centred on y0 |
| 6a92a3d | Terrain detail waits for the zoom | Holds | 0 requests at the default view |
| ae15fab | fields.ts split out of the first chunk | Holds | Still prefetched with Close3D after first people |
| e1e5e89 | No "Band of 1" | Holds | Tests |
| abc88ae | Docs: Alps seam hypothesis | Holds | Docs only |
| 16a2a96 | Time-of-day browser check | Holds | Green, and fails when tightened |
| 8a1a437 | Hand tilt to 80° with the sky | Holds | 80° on prod, clamps back on zoom-out |

Tests run: jest on the six touched suites (50 passed) and `pytest footstep-generator/tests/test_modern_cities.py` (11 passed).
