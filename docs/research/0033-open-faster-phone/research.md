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
draws its groups in 10.1 s instead of 13.6 s. Nothing on screen changed once loaded.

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

## What is left

Ranked by what the numbers suggest; none is built.

- **The deep link is limited by bandwidth**: `site_terrain.webp` 2.4 MB, `water_distance.webp` 0.9 MB and `settlements.json`
  0.6 MB (gzipped) all have to arrive before the groups. Getting under them needs smaller or regional files, which means
  regenerating data (out of scope here).
- Land use is a 0.54 MB PNG beside a 1.1 MB population image; a lossless WebP may be smaller (data regeneration too).
- `wgsl_reflect` (WebGPU only) is 35 KiB of the JavaScript; a stub alias would drop it. About 0.03 s on this profile.
