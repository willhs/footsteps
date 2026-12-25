---
id: research-0033-open-faster-phone
type: research
purpose: "Before and after for opening the site on a phone-like connection: what held up the first draw, three fixes, and what is left"
date: 2026-12-25
created: 2026-12-25
updated: 2026-12-25
tags: [research, web, performance, first-load]
related: ["ops/first-load.md", "tasks/0014-first-load-time-to-first-people/task.md"]
---

# Opening faster on a phone-like connection

Vision alignment: Footsteps, the close-up scene ("plausibly and quickly").

**Status: built.** On the phone profile the default view draws its people in 3.0 s instead of 7.3 s, and a zoomed deep link
draws its groups in 10.1 s instead of 13.6 s. Nothing on screen changed once loaded. A second pass the same day shows a
zoomed link's people (the fires) at 4.4 s: [people first](#the-zoomed-in-link-people-first-2026-12-25-second-pass). A
third draws its groups at 6.9 s: [groups](#the-zoomed-in-link-groups-2026-12-25-third-pass).

## How it was measured

`node scripts/first-load.mjs --compare OLD_OUT --profiles phone --runs 7 --h2 --upstream https://footsteps.willhs.me`
(`docs/ops/first-load.md`).

- **Phone**: 390 × 844 at 3×, touch, 4 GB; 9 Mbps down, 1.5 Mbps up, 150 ms round trip; main thread 4× slower; empty cache.
- **Builds**: main `e1b9093` (old) and this change (new), static exports with real data, over HTTP/2, one run each in turn
  with the order swapping, 7 runs each. Median, lowest and highest.
- **Machine**: MacBook, 18 cores, 1-minute load 3.4 to 8.5 while other jobs ran. The spread below is small against the
  differences: no new run was as slow as any old run.
- **Views**: the default (1000 BCE, whole map), and `?year=-1000&lat=41.9&lon=12.5&zoom=10` (Rome, close up).
- **The stand-in matches prod**: prod on the old code, same profile, 5 runs: 7.36 s default, 13.86 s deep link
  (local old: 7.26 s and 13.64 s).

Not covered: the CPU slowdown does not reach web workers, so a real phone decodes the data more slowly than this. The local
server is not Cloudflare.

## Before and after

Default view:

| | old | new |
|---|---|---|
| first map with people | **7.26 s** (7.24 to 7.32) | **3.01 s** (3.01 to 3.05) |
| first globe | 4.14 s (4.12 to 4.17) | 1.84 s (1.80 to 1.88) |
| bytes before the people | 6,200 KiB | 2,468 KiB |
| requests before the people | 70 | 36 |
| longest main-thread block | 149 ms (144 to 173) | 148 ms (142 to 162) |
| JavaScript (wire) | 507 KiB | 507 KiB |

Deep link (timed to the first groups on the map):

| | old | new |
|---|---|---|
| first map with groups | **13.64 s** (13.52 to 13.68) | **10.06 s** (9.99 to 10.16) |
| first globe | 5.14 s (5.12 to 5.15) | 2.21 s (2.17 to 2.23) |
| bytes before the groups | 13,553 KiB | 9,678 KiB |
| requests before the groups | 123 | 117 |
| longest main-thread block | 223 ms (210 to 232) | 206 ms (197 to 236) |

Also:

- Desktop, no throttling, 5 runs: first people 0.45 s → 0.35 s.
- The whole-map group count in the stats panel (the settlement model finished), 5 runs: phone 13.37 s (13.35 to 13.50) →
  11.97 s (11.92 to 12.01); desktop 3.39 s (3.33 to 3.71) → 2.71 s (2.70 to 2.77). Holding it back did not make it later.
- Longest block and JavaScript size did not change. The fixes are about which data is waited for.

## What held up the first draw

1. **Pictures that never showed.** The opening year, 1000 BCE, is a data year, but it was treated as the end of the pair
   2000 to 1000 BCE. The globe waited for the 2000 BCE Earth image, drawn entirely under the 1000 BCE one. The firelight
   waited for the 2000 BCE people and land use (1.5 MiB), drawn at opacity 0.
2. **The settlement model's files (3.8 MB)** downloaded beside the first people images, though the far-out view draws none of
   them.
3. **Work for later, started at once**: neighbouring years' images, the next year pair's view (1.9 MB before the deep link's
   groups), the warm-up and the city catalogue.

## The fixes

| fix | how |
|---|---|
| Wait only for the years that show | `drawnYears` (`lib/time.ts`): one year at a data year, two between. Used by the head preload, the opening warm-up, the firelight and the Earth images. A link that opens on the groups still needs both people years, which they morph between. |
| Far out, the settlement model waits for the first people | `holdBuilds` (`hooks/gridLoader.ts`). Zooming in releases it at once. |
| What is not on screen waits for the first view | `afterFirstView` (`lib/firstLoadMarks.ts`): neighbour years, warm-up, city catalogue; the next pair's view waits for this one. After 15 s it starts anyway. |

## Proof that nothing looks or behaves differently

- A fully loaded page (45 s after the first view) asks for the same files old and new: 40 on the default view, 52 on the deep
  link; totals within 1 KiB.
- Old and new screenshots over 16 steps (default desktop and phone, arrow-key scrubbing back and forward off a data year,
  1500 CE, deep link then scrub and zoom out, a between-years view): **0 pixels differ**, no errors.
- Acting before anything has drawn (throttled): scrubbing at the first fires, a pre-HYDE year, 2025 and `?mode=grid` end
  0 pixels apart. Zooming to the groups before the first draw releases the held builds: groups at 25.2 s against 30.6 s
  old (4 Mbps line), no errors.
- `scripts/verify-flags.mjs`: 203 of 240 loads pass. All 37 failures are the globe at 1900 asking for the 1960 and 1970
  images, which this checkout's data lacks (the old build asks too); nothing else failed.
- `pnpm visual`: old and new give the same screenshots (0 pixels in nine scenes, 2 in the person scene). Nine scenes differ
  from the committed baselines on both builds: the baselines are stale on main, and were not updated here.

One behaviour is new: a scrub away from a data year in the first second or so can hold the old year's fires (dimmed, "loading")
until the other year arrives, as any scrub to a year not yet loaded does.

## What holds it in place

CI runs `pnpm check:first-load-js` after the build: the gzipped scripts that `out/index.html` names, budget 495 KiB (485.2
today). `lib/firstLoadPreload.test.ts` pins what is preloaded.

## The zoomed-in link, people first (2026-12-25, second pass)

A zoomed link now shows its people at 4.4 s instead of 8.3 s (Rome). The groups arrive when they did, at 10.0 s. Once
loaded, nothing differs.

### What the zoomed view waits for

It is the connection, not the main thread: 9.7 MB at 9 Mbps before the first groups, and the longest main-thread block is
0.2 s. On Rome 1000 BCE (sizes on the wire):

| needed for | files | size |
|---|---|---|
| the fires (people, one per ~2,800 at this year) | `humans_-1000`, `landuse_-1000` | 1.65 MB |
| the groups | `site_terrain` 2.4 MB, `humans_-2000` 1.1 MB, `water_distance` 0.9 MB, `settlements.json` 0.6 MB, `landuse_-2000` 0.4 MB | 5.4 MB |
| the 3D ground round them | elevation tiles 0.6 MB, `rivers.json` 0.4 MB, the colour photo 0.3 MB | 1.3 MB |

The older year is needed although 1000 BCE is a data year: the groups on screen are a morph from 2000 BCE, and one that
is in both years stands on the older year's spot. No tiles were for the wrong zoom, and the close-up's code is not on the
critical path.

All of these downloaded together, so the 1.65 MB that could show people finished almost last.

### The change

- **People first.** A link that opens on the groups asks for nothing that places them until the years that show have arrived
  (`holdGroups`, `hooks/gridLoader.ts`). It opens when the head's preloads are in, before they are decoded
  (`preloadsArrived`, `lib/firstLoadPreload.ts`), so the connection does not sit idle while a phone decodes. The fires that
  already stood in for the groups now show that much sooner.
- **The 3D person's code (0.19 MB) waits for the first view** (`prefetchAfterFirstView`). Fetched after the first people,
  it would now have competed with the groups.

The hold alone, opened by the decoded grid, made the groups 0.3 s later (10.37 s); with both of these they are level.

### Figures

Same phone profile and harness, `--until groups`, old `d1f74d42`, new this change, HTTP/2, runs in turn. Median (lowest to
highest). 1-minute load 4 to 10 on 18 cores.

| link | runs | first people, old → new | first groups, old → new | first globe, old → new |
|---|---|---|---|---|
| city: Rome, `year=-1000&lat=41.9&lon=12.5&zoom=10` | 7 | 8.17 (8.13 to 8.25) → **4.45 s** (4.42 to 4.48) | 10.05 (9.98 to 10.12) → 10.03 s (9.98 to 10.13) | 2.19 → 1.86 s |
| farming: Ganges, `year=1&lat=26.8&lon=81&zoom=10` | 5 | 8.56 (8.49 to 8.63) → **6.33 s** (5.93 to 6.45) | 10.40 (10.30 to 10.42) → 10.43 s (10.31 to 10.54) | 2.38 → 2.36 s |
| herding: Mongolia, `year=1300&lat=47.5&lon=103&zoom=10` | 5 | 9.31 → 4.79 s, **but nothing to see** | 11.05 (11.00 to 11.13) → 11.05 s (10.94 to 11.10) | 2.20 → 1.85 s |
| default view | 7 | 3.01 (3.00 to 3.04) → 3.02 s (3.01 to 3.05) | | 1.85 → 1.85 s |

- The table was measured before the hold was rewritten from a promise to a queue (a code guard). The committed code,
  re-measured over 5 runs: Rome 4.42 s people and 10.00 s groups, default view 3.01 s.
- **Prod before this change** (`https://footsteps.willhs.me`, 5 runs, load 7 to 10), to compare after deploy: Rome 8.31 s
  people and 10.18 s groups; default view 3.06 s.
- **The herding link is no better for a visitor.** Fires are drawn in proportion to people, about 5,800 to a fire in 1300,
  and the fifteen or so cells of steppe on a phone screen hold too few for one. The mark is set and the screen is empty
  until the camps.
- The Ganges gains less because year 1 sits between two data years, so both years show and both are waited for.
- The Mongolia row is the second of two sets of five (same medians within 0.02 s). In the first set and in the Ganges set,
  one new run each had Chrome start the page's scripts 1.5 to 4 s late, before any app code ran (first globe 2.9 and
  5.2 s); it did not recur.

### Nothing differs once loaded

- Old and new screenshots of eight views at rest (the three links on a phone, Rome at zoom 10 and 13, Nile at 6.6, a
  between-years view, the default) and of scrubbing or zooming out before the groups are asked for: **0 pixels differ**,
  no errors. The ten `pnpm visual` scenes also match old against new (nine differ from the stale committed baselines on
  both).
- Loaded to rest (`--settle 45`), both builds ask for the same files: 52 on Rome, 50 on the Ganges.

### Not taken

- **Groups before the 3D ground: 8.7 s instead of 10.0 s** (upper bound: ground files, rivers and the name sounds blocked, 3
  runs). The ground would then arrive after the groups. Village names are raised onto the ground, so they would move when it
  landed, and rivers push people and villages off their banks, so those would move too. It also leaves a blurred flat Earth
  on screen longer.
- **Groups before the older year: up to about 1.4 s** (1.6 MB with its land use and habitat). Draw the groups from the year
  that shows, then swap in the real pair. In the three places above, none of the 3,687 groups present in both years stood
  elsewhere in the older one. That is not guaranteed: a spot depends on the year's sea level, past water, ice and
  settlement profile, and below about zoom 8 the older year changes which crowded marks are drawn. It needs a rule for when
  it is safe.

## The zoomed-in link, groups (2026-12-25, third pass)

A zoomed link now draws its first groups at 6.9 s instead of 10.1 s (Rome, phone profile). Every group is where, and as big
as, before.

### The change

After the people, the groups waited for 5.5 MB at 9 Mbps. 3.9 MB of it was the settlement model's three files, and two of
those are world images of which a view reads a few pixels round each of its cells.

- **A view reads only its tiles.** `site_terrain.webp` and `water_distance.webp` are also cut into 30° squares, pixel for pixel
  (`footstep-generator/image_tiles.py`, `lib/tiledRaster.ts`; [site terrain, "Tiles"](../../ops/site-terrain.md#tiles)). Rome's
  two tiles are 120 KB, the Ganges' 60 KB, Mongolia's 100 KB, against 3.3 MB whole. The whole files stay where they were, so
  an open tab is not broken.
- **The whole map's groups wait for the view.** They need the whole images; downloaded beside the tiles they would have taken
  the line (`holdBuilds(..., 'view')`, `hooks/gridLoader.ts`).
- **Neighbour-year prefetches wait for the whole-map count** (`firstViewAlsoNeeds`, `lib/firstLoadMarks.ts`). Without this the
  panel's "Groups, whole map" count came at 17.8 s against 12.4 s: the prefetches, now starting 3 s sooner, shared the line
  with the whole images.

### Figures

Same phone profile and harness, `--until groups --settle 15`, old `91e87aa1`, new this change, HTTP/2, runs in turn. Median
(lowest to highest). 1-minute load 6 to 27 on 18 cores while other jobs ran; no new run was as slow as any old run on the
groups.

| link | runs | first groups, old → new | first people | whole-map count | bytes before the groups |
|---|---|---|---|---|---|
| city: Rome, `year=-1000&lat=41.9&lon=12.5&zoom=10` | 7 | 10.06 (10.01 to 10.26) → **6.92 s** (6.85 to 7.18) | 4.48 → 4.42 s | 12.57 → 12.77 s | 9,489 → 6,331 KiB |
| farming: Ganges, `year=1&lat=26.8&lon=81&zoom=10` | 5 | 10.35 (10.29 to 10.42) → **7.05 s** (7.03 to 7.18) | 6.31 → 6.34 s | 12.80 → 13.07 s | 9,831 → 6,614 KiB |
| herding: Mongolia, `year=1300&lat=47.5&lon=103&zoom=10` | 5 | 11.10 (11.02 to 11.28) → **7.88 s** (7.83 to 7.97) | 4.81 → 4.79 s | 13.57 → 14.07 s | 10,561 → 7,384 KiB |
| default view (timed to the first people) | 7 | | 3.06 (3.02 to 3.14) → 3.05 s (3.03 to 3.19) | 12.57 → 12.37 s | 2,468 → 2,469 KiB |

- Rome again on the committed build, 5 runs at a heavier load (21 to 31): groups 10.53 → 7.11 s, first people 4.48 →
  4.45 s, count 13.56 → 13.27 s.
- The cost: on a zoomed link the panel's whole-map count comes 0.2 to 0.5 s later, and a visit that stays loads 60 to 120 KB
  more (the tiles; the whole images still follow).
- **Prod before this change** (`91e87aa1`, 5 runs, load 9 to 29), to compare after deploy: Rome 4.56 s people, **10.20 s**
  groups (10.19 to 10.41), 12.59 s count; default view 3.13 s people (3.10 to 3.19).

### Every group in the same place at the same size

- On shipped data, a view built from tiles equals the whole map built from the whole images, unit for unit (position, people,
  kind, id, society), in Rome (1,071 groups), the Ganges (10,474), Mongolia (1,828), across a corner of four tiles, across
  the antimeridian and on Doggerland's low-sea coast (`viewTiles.real.test.ts`). The committed tiles equal the whole images
  pixel for pixel (`test_image_tiles.py`).
- In the browser, old against new on a phone screen: the new build with the whole images never answering, so only tiles can
  have placed the groups, gives **0 different pixels** in the map on Rome (zoom 10 and 13), the Ganges and Mongolia.
- At rest, Rome and Mongolia also match. The Ganges shows one of its 24 village names differently (a name at the right edge
  in the old build, another behind the side panel in the new). The two builds differ from their first pass of names, and the
  chooser keeps what it showed first; the likely cause is what else had loaded when the groups landed. With names off
  (`names=0`): 0 pixels differ.
- The ten `pnpm visual` scenes match old against new at 0 pixels (nine differ from the stale committed baselines, both
  builds alike).

### Not taken

- **`settlements.json` (0.6 MB gzipped) as it is.** It is mostly the regional profiles (390 KB) and cities (207 KB). The
  profiles are nearly all distinct, because each analog's weight is a full-precision number, so a compact format saves little
  and rounding would move groups between sizes. The one field the browser never reads, `sources`, is 38 KB and carries the
  licences. Splitting the profiles by 5° box would save up to about 0.4 MB (0.35 s), under the second worth taking here.

## What is left

Ranked by what the numbers suggest; none is built.

- **The older year's people and land use** (1.6 MB with habitat) are now the largest thing the groups wait for, then
  `settlements.json` (0.6 MB). The people images are world images; regional tiles would cut most of them (regeneration).
- Land use is a 0.54 MB PNG beside a 1.1 MB population image; a lossless WebP may be smaller (data regeneration too).
- `wgsl_reflect` (WebGPU only) is 35 KiB of the JavaScript; a stub alias would drop it. About 0.03 s on this profile.
