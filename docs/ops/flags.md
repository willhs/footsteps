---
id: ops-flags
datasets: [hyde, paleomist, natural-earth, quaternius]
type: ops
purpose: "Inventory of every URL flag the app reads (default, what it does, its ops doc, reviewed or not) and the flag sweep that loads them on and off across six scenes"
updated: 2026-12-31
---

# URL flags

Every query parameter the app reads is defined in the browser-safe `footsteps-web/lib/flagRegistry.js` `FLAGS` registry (also re-exported by `scripts/flags-lib.mjs`), and `lib/flags.test.ts` fails if the code reads a parameter that is not in the registry or
not in this page (or the reverse). **Adding a flag: add it to `FLAGS` with a `decideBy` date, add a row here, then run the sweep.** Its row in `FLAGS` also says which part of the page's
record holds it (`record`) and its switch in "What to draw" (`menu`); nothing else lists it (`lib/guards/flagLists.test.ts`). A proof-shot script that shoots a look on and off asks `scripts/flag-query.mjs` `flagQuery(name, on)` for the parameter
(an off switch needs `=0` to turn off; leaving it out means on). No flag changes a default
by being listed; "Reviewed" is whether Will has looked at the look on prod.

**Decide-by date** (since 2026-12-28): a new flag carries `decideBy: 'YYYY-MM-DD'`, the day it will be made the default and
deleted, or deleted with its code. `lib/guards/flagDecideBy.test.ts` fails once that day is 60 days past, so it then stops
CI and so deploys, on whatever change comes next. Moving the date is a decision too: say why in the commit. View parameters
(where the camera starts) need none. Flags older than the rule are listed in the test and in the
[flag audit](../tasks/0034-footsteps-list-every-flag-delete-the/audit.md), which also says which wait for Will.

**Removing a flag:** delete its `FLAGS` entry, its row here and the old path. Nothing else is needed for old links: an
unknown parameter is ignored (`lib/initialView.test.ts` checks a link with a removed one opens the same place and year).

**Reviewed 2026-11-28:** Will kept 15 features and they are now on by default (the off switches below, from `sky` to `langs`, plus `humans`);
the other seven (`tilt`, `plants`, `figures`, `seasons`, `evidence`, `tour`, `chart`) were removed and their parameters are no longer read.
The close-up no longer tilts by itself as you zoom (with or without the sky); a right-drag still tilts it by hand.

**Removed 2026-12-28:** `settlements` and `sites`. The settlement model and its ranked spots have been the default since
2026-11-20; the old even groups at random spots are gone from the code.

**What to draw** (map controls, top right; `components/ui/WhatToDraw.tsx`): seven switches, each turning one or a few features on or off
together (`lib/flagChoices.ts` `QUICK_SWITCHES`), then "All options", every feature of `MENU_FLAGS` one by one. Choices are remembered in this browser (localStorage `footsteps.flags.v1`). Remembered choices are written into
the URL by a script in the page head before anything reads it, so each feature keeps reading its own parameter; a parameter already in the
URL wins, and a link that names a view gets none of them ([shared links](shared-links.md)). Other humans, trees, fields, herds, wild herds, smoke, weather and sound change at once; the rest read their
flag once at load, so a change waits for "Reload to apply" (the view and year are kept). A flag is in the menu when its `FLAGS` row has a `menu`; the order of rows is the order of the menu.

Flags combine: `?ground=1&shelters=1&mode=grid` is valid. `lon` also reads `lng`, `zoom` also reads `z`.

## Opt-in (off until set)

| Flag | Default | What it does | Ops doc | Reviewed |
|---|---|---|---|---|
| `?herds=1` | off | Domestic herds seen from above beside herding camps and villages in the close-up (zoom 15+); which animals from the food table, counts, looks and positions imagined | [close-up-scene.md](close-up-scene.md) | no |
| `?wild=1` | off | Wild herds walking past the camps in the close-up (zoom 14+): which animal from the modelled natural ranges, the herd and its path imagined | [close-up-alive.md](close-up-alive.md) | no |
| `?follow=1` | off | Follow their day: play one person's day from waking to sleep in about a minute, the camera going with them (imagined) | [close-up-alive.md](close-up-alive.md) | no |
| `?sound=1` | off | A Sound button: wind, water, birds, crickets, fires and work, synthesised from what is on screen (imagined) | [close-up-alive.md](close-up-alive.md) | no |
| `?theirgroup=1` | off | A "Their group" block on the clicked person's card: household size, and what was recorded for the analog society the group was drawn from (group size, moves, home after marriage, wider authority) | [ethnography.md](ethnography.md) | no |
| `?knew=1` | off | Who they knew: clicking a forager band (or one of its people) draws two faint rings round it, the nearest ~165 foragers (a gathering, usually a year or more apart) and ~840 (their wider world), sizes from Hamilton et al. 2007; the card names each ring | [ethnography.md](ethnography.md) | no |
| `?lived=1` | off | How they lived: belief, conflict and trade rows on a clicked person's card, in the Their group block, each recorded for the analog society; a row with no record is left out | [ethnography.md](ethnography.md) | no |
| `?coast=1` | off | Draws the modern coastline (Natural Earth 110m) over the terrain image | [terrain-images.md](terrain-images.md) | n/a (debug overlay) |

## Off switches (on until `=0`)

| Flag | Default | What it does | Ops doc | Reviewed |
|---|---|---|---|---|
| `?trees=0` | on | Shaded biome tree impostors, household clearings and distance LOD; trees imagined | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?ground=0` | on | Biome surface detail (grass, canopy, sand ripples, cracked ice, reeds, rock) in the close-up ground shader; the note says "surface imagined" | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?weather=0` | on | Imagined weather in the close-up ground shader: cloud shadows drifting by the place's rainfall, gusts through grass and reeds; works with or without `ground=1`; the note says "weather imagined" | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?shelters=0` | on | One dwelling per household in the close-up, typed from the analog society's house codes | [settlements.md](settlements.md) | yes (2026-11-28, kept on) |
| `?fields=0` | on | Imagined fields, gardens, terraces, corrals, grazed grass and worn paths round each group in the close-up (zoom ~11.5+, 3D only); farmed share from HYDE cropland, crops from the food table, tracks towards fresh water | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?smoke=0` | on | A smoke plume from each household's hearth, drifting with the wind, and warm light pools on the ground at night (all imagined) | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?routine=0` | on | Each person at street zoom follows a daily routine for the local sun time (asleep, hearth, play, trip) | [routine.md](routine.md) | yes (2026-11-28, kept on) |
| `?ice=0` | on | Dated ice-sheet margins (PaleoMIST 1.0, nearest 2.5 ka epoch, 0-80 ka): white overlay, close-up ice surface, groups kept off the ice, hover row | [ice-sheets.md](ice-sheets.md) | yes (2026-11-28, kept on) |
| `?avatar=0` | on | The person card shows a rigged, animated 3D figure (CC0 Quaternius body; clothes, hair and ornaments by era, place and way of life from a cited table; a tool and work loop by role; drag to turn) instead of the drawing | [avatar.md](avatar.md) | yes (2026-11-28, kept on) |
| `?pastwater=0` | on | Dated past-water scenarios (Lake Mega-Chad, European LGM lakes and rivers, Mesopotamian coast) in the Earth image, the site ranker and the close-up lake plane | [past-water.md](past-water.md) | yes (2026-11-28, kept on) |
| `?terrain_tiles=0` | on | The 500 m photo pyramid recoloured per year on the GPU, zoom 3-8 and the close-up ground colours | [terrain-images.md](terrain-images.md), [terrain-bench.md](terrain-bench.md) | yes (2026-11-28, kept on) |
| `?food=0` | on | Hover card row: crops and animals around, and forager staples (modelled) | [food.md](food.md) | yes (2026-11-28, kept on) |
| `?spread=0` | on | HYDE people moved by climate-then-vs-now within continent regions, 10,000-4,000 BCE ("Adjusted spread (modelled on HYDE)") | [hyde-climate-spread.md](hyde-climate-spread.md) | yes (2026-11-28, kept on) |
| `?langs=0` | on | "Languages spreading here" hover line from cited expansion boxes (never before 3050 BCE) | [languages.md](languages.md) | yes (2026-11-28, kept on) |
| `?sky=0` | on | Close-up light from the local sun clock, distance haze into a sky at the horizon, animated water with glint, shallows and shore foam | [close-up-scene.md](close-up-scene.md) | yes (2026-11-28, kept on) |
| `?humans=0` | on | Other kinds of human (Neanderthals, Denisovans, floresiensis, luzonensis) | [other-humans.md](other-humans.md) | n/a (default) |
| `?rivers=0` | on | Today's rivers (Natural Earth 10m, `public/water/rivers.json`) draped on the close-up ground as paths, and nothing stands in them; courses that moved are drawn where they run now; none under the sea, ice or past water | [close-up-scene.md](close-up-scene.md) | no |
| `?close3d=0` | on | The 3D landscape from zoom 8, seen from straight above; `=0` keeps the map flat | [close-up-scene.md](close-up-scene.md) | n/a (default) |
| `?hover=0` | on | The place card while hovering (habitat, climate, people, way of life under the cursor) | [habitat-lookup.md](habitat-lookup.md) | n/a (default) |
| `?sheet=0` | on | On a phone (touch, upright under 640 px wide or on its side under 500 px tall): the card column in a bottom sheet (peek, half, full), or a side panel on its side, with the time bar and controls beside it | [mobile.md](mobile.md) | default since 2026-12-25 (picked as HUD candidate 6A) |
| `?hints=0` | on | A new visitor's one-line hints (scrub time, zoom in, click someone), each gone once done | [first-visit.md](first-visit.md) | no |
| `?tags=0` | on | Name tags on people at street zoom | [footsteps-web/AGENTS.md](../../footsteps-web/AGENTS.md) (no ops doc) | n/a (default) |
| `?names=0` | on | Imagined names, in the script of their place and time, on person tags, villages and person cards | [names.md](names.md) | no |

## Choices

| Flag | Default | What it does | Ops doc | Reviewed |
|---|---|---|---|---|
| `?mode` | units (people view chosen by zoom) | `units` or `grid` forces one people look and shows the mode button | [grid-images.md](grid-images.md) | n/a (debug) |
| `?dwellings` | dwellings as usual | Preview options for reading dwellings at village zoom, any mix, comma-separated: `big` (at least 12 px), `roofs` (paler), `yard` (pale trodden earth under each; imagined) | [settlements.md](settlements.md) | no |
| `?bar` | new time bar | `old` shows the previous two-strip time navigator for comparison | [footsteps-web/AGENTS.md](../../footsteps-web/AGENTS.md) (no ops doc) | n/a (debug) |

## Debug

| Flag | Default | What it does | Ops doc | Reviewed |
|---|---|---|---|---|
| `?still=1` | off | Stops time-based animation so the same scene gives the same pixels (visual regression) | [visual-regression.md](visual-regression.md) | n/a (debug) |
| `?utc` | now | Start the sun clock at this UTC hour (e.g. 6.5) | [routine.md](routine.md) | n/a (debug) |
| `?warp` | 1 | Run the sun clock this many times faster than real time | [routine.md](routine.md) | n/a (debug) |
| `?fps=1` | off | Shows frames a second and the pixel ratio drawn, mid-screen, for reading on a real phone | [mobile.md](mobile.md) | n/a (debug) |
| `?dpr` | the screen's own | Draw the map at this pixel ratio (e.g. 2 or 1.5), to compare frame rates on a real phone | [mobile.md](mobile.md) | n/a (debug) |

## Where the camera starts

| Flag | Default | What it does | Ops doc | Reviewed |
|---|---|---|---|---|
| `?year` | the app's start year | Start year (negative = BCE) | [visual-regression.md](visual-regression.md) | n/a (view) |
| `?lat` | globe | Start latitude | [visual-regression.md](visual-regression.md) | n/a (view) |
| `?lon` (also `?lng`) | globe | Start longitude | [visual-regression.md](visual-regression.md) | n/a (view) |
| `?zoom` (also `?z`) | globe | Start zoom | [visual-regression.md](visual-regression.md) | n/a (view) |
| `?hour` | 10.5 | Start the time-of-day dial at this local sun hour (e.g. 22) | [routine.md](routine.md) | n/a (view) |
| `?sun` | the latitude’s hemisphere | `north` or `south`: whose day the time-of-day sun is on, when the view has crossed the equator since the dial was set | [shared-links.md](shared-links.md) | n/a (view) |
| `?globe` | this browser’s choice; off for a link to a view | `1` opens the 3D globe | [shared-links.md](shared-links.md) | n/a (view) |

## The flag sweep

`pnpm check:browser --only flags` (in `footsteps-web/`, after `pnpm build`; [browser checks](browser-checks.md)) loads six scenes and, in each, every variant, in real headless Chromium
on the real GPU with real data (the GPU flags, static server, data lookup and elevation-tile cache of `pnpm visual`, `docs/ops/visual-regression.md`):

- **Scenes** (`SCENES`): globe 1900; Rome 1000 BCE zoom 9; Nile 3000 BCE close-up 3D (zoom 9.5); UK 50,000 BCE zoom 7; Sahara 6000 BCE zoom 8; Croatia 50,000 BCE zoom 10.
- **Variants** (`variants()`): no flags; each opt-in flag alone; each off switch alone; `mode=units|grid`; every opt-in flag together (alone, and with `mode=grid`); every off switch together. 27 variants x 6 scenes = 162 loads, about 25 minutes with `--jobs 3`.
- **Per load** it settles (nothing in flight for a second, `main[data-loading]` off, two frames), moves the mouse over the map (the hover card is its own code path), settles again, and **fails** on a console error, a page error, a failed request that is not known-optional data, a page with no canvas, a blank middle of the picture (one flat fill: under 3 colours at 16 levels per channel or a brightness range under 10; smooth terrain such as the Sahara at zoom 8 passes), or a page that never settles.
- **Known-optional requests** (`KNOWN_OPTIONAL` in `flags-lib.mjs`, each with its reason) are listed in `check-out/flags/report.md` but do not fail: the day API (runs on budgie, not in the static server), the `?terrain_tiles=1` photo pyramid, the `?pastwater=1` Earth frames and the `?spread=1` adjusted grids (data not built on every machine; the app falls back to the ordinary image), the favicon and outside elevation tiles. So on a machine without that data the flag was exercised on its fallback path. `--strict` makes them failures: use it with `--base <prod url>`, or on a machine that has the data.
- After `--`: `--scenes a,b --variants x,y` runs a slice (an unknown name prints the known ones); `--shots` keeps a picture of every load (a failure always keeps one); `--still` adds `?still=1`; `--jobs N`. `--base URL` and `--out DIR` (default `check-out/`, not in git) go before it.

Run it before changing how a flag is read, when adding a flag or an overlay, and after anything that touches layer setup. It is not in CI (no GPU, no data).

### Last sweep on prod data (2026-11-29, `--strict`)

**198 loads, 190 passed** against prod. `pastwater`, `spread` and `terrain_tiles` ran with their real data. The 8 failures were
the edge's cached 404 for `humans_1950.webp` (Steady 70d2801a), 502s while prod redeployed mid-run and one Cloudflare beacon
socket error; no app error or blank map. The globe-1900 loads also showed the background warm-up retrying that year without
end, fixed the same day (`docs/ops/first-load.md` "After first people").

### Last local sweep (2026-11-22)

**174 of 174 loads pass**: no console error, page error, failed request outside the known-optional list, blank map or unsettled page in any scene, for any flag alone or all together. So far the sweep has found **no app bug**. What it found:

- `?ice` is an off-switch in the registry, on by default; `?ice=0` disables it.
- The first sweep flagged 26 loads as blank (Sahara 6000 BCE, Croatia 50,000 BCE). The pictures were smooth terrain, not blank: the detector was too strict (it wanted 12 colours), so its thresholds were lowered to "one flat fill" and the Sahara/Croatia cases pinned as passing. The code was not at fault.
- **Coverage gap, not a bug:** on this machine the data for `?terrain_tiles=1` (photo pyramid), `?pastwater=1` (Earth frames) and `?spread=1` (adjusted grids) is not built, and the day API is not in the static server. Those flags ran on their fallback path (all four 404s are listed in `flags-out/report.md` as notes). Run `--strict` against a machine or `--base` that has the data to see them with it.

## Runtime flag snapshot

`lib/flags.ts` owns parsing the query string; `lib/address.ts` owns the browser's address and what a link says of the view
([shared links](shared-links.md)). `flags().enabled(name)` answers boolean switches;
`flags().value(name)` preserves raw values (including absent versus empty and aliases)
for the view and clock helpers to validate. Names and boolean eligibility are derived
from `FLAGS`. Feature modules do not parse URL parameters.

The head applies saved choices first, then the preload script parses one immutable
snapshot and stores it on `window.__footstepsFlags`. The app reuses that snapshot;
if preloading cannot run it is created lazily on the first browser read. SSR uses an
independent default snapshot. A browser URL change takes effect on reload, as before (so the app rewriting the address as the map moves changes no flag);
the existing live Other humans toggle still uses React state. Pure helpers accept an
explicit search string for tests and non-page inputs. "What to draw" derives its
switch values and defaults from the same registry.
The globe (`mapState/usePage.ts`) reads its flags as one record (`lib/pageFlags.ts` `readPageFlags`), set once after mount by
`components/footsteps/hooks/usePageFlags.ts`; the first render uses `FIRST_RENDER_FLAGS`. Both are built from the rows with a `record`
(`lib/flags.ts` `recordOf`), as are the close-up's flags (`lib/closeUp.ts`). A close-up flag still needs its rule in `closeUpRules`: when it shows is a decision.

`lib/flagSnapshot.test.ts` checks every registry entry, switch values, aliases,
repeated and empty parameters, one parse per page, and saved-choice/head/app ordering.
The view, clock and preload tests retain their numeric-validation and URL contracts.
