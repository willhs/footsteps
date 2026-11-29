---
title: Sceptical review of the 29 Nov landings (their group, 1950-2025 maps, phone check, close-up refactor)
date: 2026-11-29
status: done
tags: [review, modern, cities, d-place, phone, close-up, cloudflare]
---

# Sceptical review of the 29 Nov landings

**Question.** Four jobs landed on 29 Nov after a gate bug held them: "their group" (2f39f30, ce34e78), real 1950-2025 maps
(287f5cd, 713b9fb, 1906526), the phone check (928b3ac, 769d595) and the close-up layer refactor (ef1b629, then c71fcc2 and
0b7fda0). Are they sound, and were the two addenda (a class typo, pre-1900 city interpolation) really fixed?

**Answer.** The phone check and the refactor hold up. Both addenda are fixed. Five real problems were found, and one is live
on prod for every visitor: **Cloudflare is serving a cached 404 for the 1950 map and the old 2000/2025 maps.** The modern
city catalogue makes 1901-1974 cities far too big, and gives the Rotterdam/The Hague urban area to Delft. The their-group card
reads EA031 codes 6-8 as community sizes. The ice counter shows ~9,000 "groups unplaced" for ~2,700 people. One Steady task
was filed per problem (below).

How it was checked: each diff was read (three in parallel by reviewer agents; each of the six findings was then re-traced,
and the "found sound" notes that rest on an agent's reading alone say so). The
real app was driven with the local build of `0b7fda0` on real data, with prod's new 1950-2025 images (fetched with a
cache-buster) in place of the primary checkout's stale ones. The published images were decoded, and the UN figures were
checked against the WPP 2024 CSV. Evidence lives in the job workspace's `evidence/` folder (paths below are relative to it).

Confidence tags: **confirmed** = traced in code and reproduced or measured; **plausible** = traced, not reproduced.

## Findings

| # | Finding | Severity | Confidence | Task |
|---|---|---|---|---|
| 1 | Prod edge serves a cached 404 for `/grid/humans_1950.webp` and the OLD 2000/2025 images | High, live now | confirmed | 70d2801a |
| 2 | City sizes 1901-1974 follow a straight line from Reba 1900 to GHS 1975: Dhaka 6.0 M in 1950 | High (visible) | confirmed | 7f6f2b5f |
| 3 | Delft takes the "Rotterdam [The Hague]" centre; Rotterdam and The Hague are 0 after 1900 | Medium | confirmed | e4bedb13 |
| 4 | Their group: EA031 6/7/8 shown as "Communities of over 50,000 people" (94 of 425 societies) | Medium (behind a flag) | confirmed | da611d46 |
| 5 | Ice note says 9,135-9,354 groups unplaced at 1950-2025, for ~2,700 people | Low | confirmed | 54686147 |
| 6 | 1950/2000/2025 totals are an older UN revision, though docs say WPP 2024 (−20 M to +15 M) | Low | confirmed | 76fd5f1e |

### 1. Cloudflare serves a cached 404 and stale maps (live)

`curl -I https://footsteps.willhs.me/grid/humans_1950.webp` → `404`, `cf-cache-status: HIT`, `age: 59179`,
`cache-control: public, max-age=86400, stale-while-revalidate=604800`. The same URL with `?cb=…` → `200`, 1,733,216 B
(the new map). `humans_2000.webp` and `humans_2025.webp` → `HIT` with the old 1900-scaled files (1,571,994 / 1,571,494 B,
last-modified 28 Nov 03:00 UTC); the origin has the new ones (1,501,856 / 1,508,248 B). The 404 was cached before 3f8d757 made
error responses `no-store` (a fresh 404 now comes back `no-store`, `BYPASS`). So at that edge, nobody sees a 1950 map at all,
and 2000/2025 show the old maps. That is worse than the "repeat visitors for a week" note in `docs/ops/grid-images.md` admits.
The modern publish reused URLs without the purge `docs/ops/prehistory-population.md` asks for. A purge needs Cloudflare access
(Will); the task also asks for reused grid URLs to be purged by `deploy-budgie.sh` or versioned.

### 2. 1901-1974 city sizes are a straight line (addendum check included)

The addendum's pre-1900 problem **is fixed** by 1906526: no Reba city has a figure after 1900 without a 1900 figure, and
catalogue totals at 1500, 1800, 1850, 1899 and 1900 equal the pre-713b9fb catalogue's. But `merge()` joins Reba 1900 straight to
GHS-UCDB 1975, and `cityPopulation` (`footsteps-web/lib/settlements.ts`) interpolates linearly over gaps of up to 500 years.
Recomputed from `public/settlements.json` with the app's own rule:

| City | 1900 | 1950 (app) | 1950 (rough real, **unchecked**) | 1975 |
|---|---|---|---|---|
| Dhaka | 0.09 M | 5.97 M | ~0.4 M | 8.92 M |
| Jakarta | 0.12 M | 8.84 M | ~1.5 M | 13.20 M |
| Seoul | 0.20 M | 7.31 M | ~1.0 M | 10.86 M |
| Lagos | 0.04 M | 1.92 M | ~0.3 M | 2.86 M |
| Karachi | 0.11 M | 3.14 M | ~1.0 M | 4.65 M |

The "rough real" column is from model memory: UN WUP's city tables could not be fetched, so treat it as a sense of scale,
not a source. The straight line itself is confirmed from the code and data.

Catalogue total: 140 M (1900), 505 M (1950), 663 M (1970), then 1,045 M (1975), when the 1,316 GHS-only cities (Kinshasa,
Phoenix) switch on in one step. On screen: Dhaka at 1950 is one big city glow in a ring emptied of villages
(`modern-dhaka/dhaka-sheet.png`), because city people are drawn from cells within 100 km.

### 3. Delft holds the Rotterdam/The Hague urban area

The merge prefers a same-name city, otherwise the nearest. The GHS centre "Rotterdam [The Hague]" sits at 4.36 E 51.99 N,
~2 km from Delft. `settlements.json`: Delft 0.03 M (1900), 1.21 M (1950), 2.17 M (2025); Rotterdam (0.37 M in 1900) and
The Hague (0.24 M) are 0 from 1901 on. Other bracketed or conurbation names may have the same fault; only this one was traced.

### 4. Their group reads "has towns" as "community size"

`lib/theirGroup.ts:77` maps EA031 6/7/8 to "1,000–5,000", "5,000–50,000" and "over 50,000", and `sizeRow` prints
"Communities of … people". In D-PLACE's codebook (`dplace-dataset-ea`, `cldf/codes.csv`), 7 and 8 mean the society has
indigenous towns of 5,000-50,000 or cities over 50,000, and 6 means over 1,000 people with no town over 5,000. `ethnography.py` already reads 7-8 as "urban". In
`public/groups.json`, 94 of 425 societies have one of these codes and no Binford camp size, so they show this line (13 are
code 6, 24 code 7 and 57 code 8: Aztec, Inca, Ganda, Zapotec…). Minor: residence code 3 says "the husband's uncle"
where the codebook means his mother's brother. A reviewer agent also reported, from reading only, that variable codes, missing
values, gating, the caveat and the column order are right; those were not re-traced. It is behind `?theirgroup=1`.

Driven in the browser (`scripts/verify-their-group.mjs` against the local build): the block shows for all three scenes. The
southern Africa foragers get the /Xam ("camps of about 24 each year"), the Yellow River farmers at 3000 BCE the Puyuma
("Communities of 400–1,000 people"), and the East Africa herders the Samburu. On a 390 px phone it shows too. With the flag
off, 0 blocks (`their-group/*.png`, `their-group/their-group.json`). The first run timed out opening the person under load; the
rerun passed.

### 5. The ice note counts GHS dust as groups

`settlementUnits.ts` counts `max(1, round(people/size))` groups per populated cell. GHS-POP leaves fractions of a person on
Greenland's ice. The encoding rounds any value above 0 up to ~0.015 people, so in 2025, 6,400 ice cells hold 216 people in
North America, plus 31 cells with 1,043 people in Eurasia and 148 with 1,420 in Patagonia (`ice-people.txt`). The panel says
1,221 groups at 1900 and 9,135-9,354 at 1950-2025 (`modern/world-sheet.png`). Related: from 1970 to 1980, 312 k cells that
held 0.1 M people in total go empty, as the blend's thin 1900 cells drop out (`modern-decoded-totals.txt`). Too few people to
notice on the map.

### 6. Three UN years are not WPP 2024

Against `WPP2024_TotalPopulationBySex.csv.gz` (Medium; regions 903/935/908/904/905/909), 1960-1990, 2010 and 2020 match to
1 M. The three years kept from before do not: 1950 is 2,508 M against WPP's 2,493 M, 2000 is 6,152 M against 6,172 M, and
2025 is 8,225 M against 8,232 M. The docs say the maps are scaled "to UN WPP 2024 totals". The gap is under 1%.

## Checked and found sound

- **Class typo (addendum): fixed.** 769d595 restores `cursor-pointer items-start`. A sweep of every static `className` token
  in `components/` and `app/` against the built CSS finds no other class that Tailwind did not generate (`class-check.txt`; the
  checker flags the old typo when tested on it).
- **Close-up refactor: 0 px on the map.** `ef1b629^` and `ef1b629` were built side by side and shot with `pnpm visual`'s
  close-up scenes. `doggerland-10000bce-3d` and `rome-1000bce-person` differ by 0 px. In `nile-3000bce-3d`, 39,988 px differ,
  all in the year panel (the before shot caught the group count while it was still at 0; that run never settled). The map
  differs by 0 px (`closeup/nile-3000bce-3d.before-vs-after.png`). A reviewer agent's trace of every old clone's props against `useCloseUp` found
  no flag combination that differs; `flagContract.test.ts` pins the parser against independent copies of the old rules.
- **Phone, 390 × 844, touch.** All five scenes (globe, Rome, Nile close-up, person card, time scrub): 0 overlaps and 0
  targets under 44 px; one-finger drag and pinch move the map (`phone/report.json`, `phone3-cpu1/report.json`,
  `phone4-scrub/report.json`). Tapping a place shows its card: the `phone-rome-1000bce-tap` visual scene matches its
  committed baseline (2 px differ). "Tap for their day" shows, and the year panel folds. With 4× CPU slowdown on a
  machine at load 40-59, the person tap timed out twice. Unthrottled, it opens the card (`phone3-cpu1/person-card.png`), so this
  was load, not the app. The time-scrub scene's screenshot timed out twice the same way, then passed on a third run
  (1000 BCE scrubbed back to 23,180 BCE and on to 4041 BCE). Timings swung widely with load, so they are not a measurement.
- **1950-2025 data claims.** Decoded totals are 2,508 / 3,015 / 3,695 / 4,447 / 5,328 / 6,152 / 7,021 / 7,888 / 8,224 M, as
  claimed. Three cells saturate in 2025, as research 0021 says. Against the source itself: re-running
  `modern_population.py` on a fresh GHS-POP R2023A download (1975 and 2025 epochs) gives 1950 and 2025 maps identical cell for
  cell to the published ones, and GHS 1975's unscaled world total is 4,069 M (`ghs-check.log`). Re-extracting
  `modern_cities.csv` from a fresh GHS-UCDB R2024A download gives the committed 1,904 rows exactly (`ucdb-check.log`). Research 0021's place table
  (Lagos 14.5 M … Tokyo 23.8 M) matches exactly for a 7 × 7-cell square, so its "within ~30 km" is loose wording for a
  ~65 km square; a 30 km circle gives less (Shenzhen 15.9 M against 21.4 M) (`places-check.txt`). The blend weights are (year − 1900)/75. The "rough" label covers
  1900.5-1979.5. Land use for 1950-2025 is byte-identical to 1900's, as documented. On screen, 1950 keeps 1900's pattern and
  1990/2025 grow the known urban belts (`modern/*-sheet.png`).
- **Tests.** `pnpm lint` 0; `tsc --noEmit` 0; jest 101 suites, 1,461 passed, 6 real-data suites skipped; pytest for
  modern population, modern cities and settlements: 22 passed.

- **Flag sweep** (`scripts/verify-flags.mjs`, 198 loads with `theirgroup` added): 189 passed in the first run. Eight failed
  because the local server stopped under its time limit (connection refused), and one (`rome-1000bce-z9 smoke=0`) hung for 20
  minutes and then timed out on its screenshot. Rerun with the script's own server, all nine passed, so 198 of 198 pass
  (`flags.log`, `flags-rerun.log`).

## Not done or partial

- No real phone; headless Chromium dressed as one.
- City sizes were not checked against an independent city source (see finding 2).
