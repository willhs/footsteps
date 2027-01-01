---
id: flag-audit-0034
type: note
purpose: "Every URL flag on 2026-12-28: what it does, its default and since when, what was decided and where, how much code depends on it, and which wait for Will"
created: 2026-12-28
updated: 2026-12-28
tags: [flags, decisions]
related: ["tasks/0034-footsteps-list-every-flag-delete-the/task.md", "ops/flags.md"]
---

# Every `?flag`, and which still need Will

The registry held 46 flags. **2 are deleted**, 44 stay:

| Outcome | Flags | Count |
|---|---|---|
| Deleted: on by default and settled | `settlements`, `sites` | 2 |
| Waits for Will: one question about the menu switches | see question 1 | 17 |
| Waits for Will: never decided | see question 2 | 16 |
| Kept: debug tools and what a shared link says | `mode`, `still`, `utc`, `warp`, `fps`, `dpr`, `year`, `lat`, `lon`, `zoom`, `hour` | 11 |

**Turned down in writing:** nothing was left to delete. The seven turned down on 2026-11-28 (`tilt`, `plants`, `figures`,
`seasons`, `evidence`, `tour`, `chart`) were removed that day (#154), and the `?explain=1` panel was replaced on 2026-12-25.

## For Will

Links open the live site. They were taken from the docs and proof scripts, or built from places those use. **They are not
checked against the real site or data**: neither could be reached where this was written. A local build with made-up
population images showed the "Follow …’s day" and sound buttons and the "Their group" block; it could not show whether
the rest look as their sentences say. If a link shows nothing to judge, treat the link as wrong, not the feature.

### 1. Should "What to draw" keep a switch for each finished feature?

`sky`, `trees`, `ground`, `weather`, `shelters`, `fields`, `smoke`, `routine`, `avatar`, `pastwater`, `terrain_tiles`,
`food`, `spread`, `ice`, `langs`, `humans`, `sheet`. All are on by default and were kept or picked by you, but each is also a
switch a visitor can see, so deleting one changes the page for everyone. That is why none was deleted.

Look: [open the site](https://footsteps.willhs.me/?year=-1000&lat=41.91&lon=12.508&zoom=16), "What to draw", then "All
options". **Look at which switches a visitor would miss**; name the ones to drop, or say keep them all.

### 2. Never decided

| Flag | Link | What to look at |
|---|---|---|
| `herds` | [Mongolia, 1000 CE](https://footsteps.willhs.me/?year=1000&lat=47.51095&lon=102.7599&zoom=17.5&herds=1) | Whether the sheep in and above the ring pen read as a herd and are worth having. (This link was opened on the live site on 2026-12-28 and shows them.) |
| `wild` | [Mammoths, Volga](https://footsteps.willhs.me/?year=-18000&lat=50.17057&lon=44.32565&zoom=16.8&wild=1) | Whether the passing herd looks like the animal it names. |
| `follow` | [A fisher, East Africa](https://footsteps.willhs.me/?year=-50000&lat=4.65666&lon=36.00811&zoom=17&follow=1) | Press the "Follow …’s day" button (it names the person): is a day in about a minute worth watching? |
| `sound` | [Night, Serengeti](https://footsteps.willhs.me/?year=-10000&lat=-1.98600&lon=34.50528&zoom=17.5&hour=22.5&sound=1) | Press the Sound button: does the synthesised night sound real enough? |
| `theirgroup` | [A band, East Africa](https://footsteps.willhs.me/?year=-50000&lat=4.65666&lon=36.00811&zoom=16&theirgroup=1) | Click a person: is the "Their group" block clear about being borrowed from a recorded society? |
| `lived` | [A band, East Africa](https://footsteps.willhs.me/?year=-50000&lat=4.65666&lon=36.00811&zoom=16&theirgroup=1&lived=1) | Click a person: are the belief, conflict and trade rows fair to show as theirs? |
| `knew` | [East Africa, wider](https://footsteps.willhs.me/?year=-50000&lat=4.65666&lon=36.00811&zoom=10&knew=1) | Click a band: do the two faint rings mean anything without reading about them? |
| `rivers` | [Luxor on](https://footsteps.willhs.me/?year=-3000&lat=25.7&lon=32.65&zoom=14) and [off](https://footsteps.willhs.me/?year=-3000&lat=25.7&lon=32.65&zoom=14&rivers=0) | Whether today's river courses belong in the past. On since 2026-11-28, never reviewed. |
| `names` | [Nile delta village](https://footsteps.willhs.me/?year=1500&lat=30.92793&lon=31.12858&zoom=17.4) | Whether the imagined names and scripts should stay on by default. Never reviewed. |
| `hints` | [The front page](https://footsteps.willhs.me/), in a private window | Whether the three first-visit hints help or nag. Never reviewed. |
| `close3d` | [Flat map](https://footsteps.willhs.me/?year=-1000&lat=41.91&lon=12.508&zoom=12&close3d=0) | Does anyone need the flat fallback? Ten measuring and proof scripts use it. |
| `hover` | [No hover card](https://footsteps.willhs.me/?year=-1000&lat=41.91&lon=12.508&zoom=9&hover=0) | Is it only a tool? Six scripts use it for a clean picture. |
| `tags` | [No name tags](https://footsteps.willhs.me/?year=1500&lat=30.92793&lon=31.12858&zoom=17.4&tags=0) | Is it only a tool, to compare frame rates and see plain prints? |
| `bar` | [The old time bar](https://footsteps.willhs.me/?bar=old) | Against the new one: keep or delete (task 0004 asked; never answered). The two were brought into line on 2026-12-27, so both are being maintained. |
| `dwellings` | [Rome village](https://footsteps.willhs.me/?year=-1000&lat=41.91&lon=12.508&zoom=16&dwellings=big,roofs) | Can you find the houses? Research 0023 recommends `big,roofs` and waits for your pick. |
| `coast` | [Ice age Britain](https://footsteps.willhs.me/?coast=1&year=-50000&lat=54&lon=-2&zoom=7) | You turned the lines off by default (2026-11-20) and they were kept as a debug overlay. Delete them? |

## The table

**Since** is when the default shown began. **Gates** is lines of app source that read or branch on the switch, and the files
they are in. **Own code** is lines of the source files that exist only for that feature, with their tests in brackets; some
files serve two rows, so do not add the column up. Both are counted on 2026-12-28, without the registry and the page's one
record of flags.

| Flag | What it does | Default | Since | Decided, and where | Gates | Own code (tests) | Outcome |
|---|---|---|---|---|---|---|---|
| `settlements` | Settlement model in the Units view; off drew even groups at random spots | on | 2026-11-20 | Made the default at Will's request ([log](../../log.md), 2026-11-20 "Settlement model is now the default Units view") | removed | old builder | **deleted** |
| `sites` | Ranked spots inside each cell; off drew random spots | on | 2026-11-20 | Part of that default ([site terrain](../../ops/site-terrain.md)) | removed | switch only | **deleted** |
| `sky` | Sunlight, sky, haze, moving water | on | 2026-11-28 | Kept by Will ([flags](../../ops/flags.md), "Reviewed 2026-11-28") | 2 in 2 | 477 (118) | question 1 |
| `trees` | Biome trees and clearings | on | 2026-11-28 | Kept by Will, same review | 7 in 2 | 319 (73) | question 1 |
| `ground` | Ground surface detail | on | 2026-11-28 | Kept by Will, same review | 2 in 2 | 388 (0) | question 1 |
| `weather` | Cloud shadows, wind in grass | on | 2026-11-28 | Kept by Will, same review | 2 in 2 | 68 (86) | question 1 |
| `shelters` | One dwelling per household | on | 2026-11-28 | Kept by Will, same review | 9 in 4 | 437 (205) | question 1 |
| `fields` | Fields, gardens, paths | on | 2026-11-28 | Kept by Will, same review | 3 in 2 | 824 (396) | question 1 |
| `smoke` | Hearth smoke and firelight | on | 2026-11-28 | Kept by Will, same review | 5 in 4 | 229 (0) | question 1 |
| `routine` | People follow a daily routine | on | 2026-11-28 | Kept by Will, same review | 3 in 3 | 454 (487) | question 1 |
| `avatar` | 3D figure on the person card | on | 2026-11-28 | Kept by Will, same review | 5 in 3 | 2712 (1335) | question 1 |
| `pastwater` | Dated past lakes and coasts | on | 2026-11-28 | Kept by Will, same review | 16 in 10 | 225 (152) | question 1 |
| `terrain_tiles` | 500 m ground photo, recoloured by year | on | 2026-11-28 | Kept by Will, same review | 3 in 3 | 382 (102) | question 1 |
| `food` | Food row on the place card | on | 2026-11-28 | Kept by Will, same review | 1 in 1 | 75 (70) | question 1 |
| `spread` | Climate-adjusted HYDE, 10,000-4,000 BCE | on | 2026-11-28 | Kept by Will, same review | 4 in 4 | 51 (39) | question 1 |
| `ice` | Dated ice sheets | on | 2026-11-28 | Kept by Will, same review | 14 in 7 | 250 (135) | question 1 |
| `langs` | Spreading languages line | on | 2026-11-28 | Kept by Will, same review | 1 in 1 | 85 (113) | question 1 |
| `humans` | Other kinds of human | on | 2026-11-18 | Kept by Will, same review ([other humans](../../ops/other-humans.md)) | 1 in 1 | 553 (169) | question 1 |
| `sheet` | Phone bottom sheet | on | 2026-12-25 | Picked by Will in the on-screen pass ([hud](../../design/hud.md), [log](../../log.md) 2026-12-25) | 1 in 1 | 102 (73) | question 1 |
| `herds` | Domestic herds by camps | off | 2026-12-20 | Not decided | 3 in 2 | 468 (188) | question 2 |
| `wild` | Wild herds passing camps | off | 2026-12-23 | Not decided ([alive prototypes](../../ops/close-up-alive.md)) | 6 in 3 | 549 (86) | question 2 |
| `follow` | Play one person's day | off | 2026-12-23 | Not decided, same doc | 4 in 2 | 352 (62) | question 2 |
| `sound` | Synthesised sound | off | 2026-12-23 | Not decided, same doc | 2 in 1 | 440 (98) | question 2 |
| `theirgroup` | What was recorded for a like society | off | 2026-11-29 | Not decided ([ethnography](../../ops/ethnography.md)) | 2 in 1 | 197 (103) | question 2 |
| `knew` | Rings of who a band knew | off | 2026-12-11 | Not decided, same doc | 5 in 1 | 156 (109) | question 2 |
| `lived` | Belief, conflict, trade rows | off | 2026-12-11 | Not decided, same doc | 2 in 1 | 109 (94) | question 2 |
| `rivers` | Today's rivers on the close-up ground | on | 2026-11-28 | Not reviewed | 6 in 2 | 318 (134) | question 2 |
| `names` | Imagined names | on | 2026-12-13 | Not reviewed ([names](../../ops/names.md)) | 8 in 3 | 1025 (557) | question 2 |
| `hints` | First-visit hints | on | 2026-11-29 | Not reviewed ([first visit](../../ops/first-visit.md)) | 1 in 1 | 94 (60) | question 2 |
| `close3d` | 3D landscape from zoom 8 | on | 2026-11-14 | Default since it landed; no review recorded | 2 in 2 | 1463 (585) | question 2 |
| `hover` | Place card under the cursor | on | 2026-11-14 | Default since it landed; no review recorded | 2 in 1 | 79 (97) | question 2 |
| `tags` | Name tags at street zoom | on | 2026-11-19 | Default since it landed; off switch kept to compare ([log](../../log.md), 2026-11-19) | 3 in 1 | 158 (224) | question 2 |
| `bar` | `old`: the previous two-strip time bar | new bar | 2026-11-14 | Kept "for one round" ([task 0004](../0004-simpler-elegant-time-bar/task.md)); Will's keep or change never ticked | 3 in 1 | 440 (123) | question 2 |
| `dwellings` | Preview options for village dwellings | off | 2026-11-29 | Waiting for Will to pick ([research 0023](../../research/0023-dwellings-village-zoom/research.md)) | 12 in 4 | 44 (26) | question 2 |
| `coast` | Modern coastline lines | off | 2026-11-20 | Off by default after Will saw the lines ([log](../../log.md), 2026-11-20); kept as a debug overlay | 1 in 1 | inside the terrain hook | question 2 |
| `mode` | Force `units` or `grid`, show the mode button | by zoom | 2026-11-08 | Debug override | 3 in 3 | none of its own | kept |
| `still` | Stop animation for pixel comparisons | off | 2026-11-21 | Debug ([visual regression](../../ops/visual-regression.md)) | 2 in 2 | 34 (37) | kept |
| `utc` | Start the sun clock at an hour | now | 2026-11-21 | Debug ([routine](../../ops/routine.md)) | 3 in 1 | none of its own | kept |
| `warp` | Run the sun clock faster | 1 | 2026-11-21 | Debug, same doc | 3 in 1 | none of its own | kept |
| `fps` | Frame rate readout | off | 2026-11-29 | Debug ([mobile](../../ops/mobile.md)) | 1 in 1 | 37 (0) | kept |
| `dpr` | Pixel ratio | screen's | 2026-11-29 | Debug, same doc | 4 in 2 | 18 (18) | kept |
| `year` | Start year | app's | 2025-07-31 | Shared links depend on it | 3 in 2 | none of its own | kept |
| `lat` | Start latitude | globe | 2025-08-11 | Shared links depend on it | 1 in 1 | none of its own | kept |
| `lon` (`lng`) | Start longitude | globe | 2025-08-11 | Shared links depend on it | 1 in 1 | none of its own | kept |
| `zoom` (`z`) | Start zoom | globe | 2025-08-03 | Shared links depend on it | 2 in 2 | none of its own | kept |
| `hour` | Start hour on the time-of-day dial | 10.5 | 2026-11-28 | Shared links depend on it | 1 in 1 | none of its own | kept |

## What the deletion removed

The old Units builder (`buildUnits`, even groups of 30, 60 and 300 at random spots), the two switches and every branch on
them. Numbers are in the job's log entry. Three things that look related stay:

- Random spots inside a cell are still the fallback when the terrain images fail to load.
- The `hearths` camp layout still draws other kinds of human.
- A comment at the top of `layers/siteRanking.ts` still names `?settlements=1`: the task said to stay out of that file.

A link with `?settlements=0`, `?sites=0` or any earlier removed flag opens at the same place and year
(`lib/initialView.test.ts`).
