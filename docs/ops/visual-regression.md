---
id: visual-regression
datasets: [hyde, terrain-tiles]
type: reference
purpose: "Screenshot regression: ten fixed scenes (Units, Grid, close-up 3D, hover, a selected person, a tap on a phone) shot on this checkout and on main and compared; how to run it, what it cannot see, and why CI does not run it"
updated: 2026-12-31
---

# Visual regression

`pnpm visual` (in `footsteps-web/`) builds this checkout and the commit it left main at, opens ten fixed scenes on both in real
headless Chromium on the real GPU with real data, screenshots each once it has settled, and compares the pairs. So a difference
is this branch's own change. It exists because many changes land with nobody looking: a change that moves pixels has to show up
as a failing run with a picture, not as a surprise on the live site.

**Agents: run `pnpm visual` before committing any change that can move pixels** (layers, shaders, colours, layout, overlays, data
that feeds a drawing, the still hook). Read each diff sheet: a bug, fix it; the look you meant, say so in the commit. There is
nothing to update or re-take.

## Run

```bash
pnpm visual                      # build both, all scenes; several minutes, so run it in the background
pnpm visual --scenes rome-1000bce-grid,rome-1000bce-hover
pnpm visual --against HEAD~1     # another commit, or another build's out/ folder
pnpm visual --no-build           # this checkout's out/ as it is
pnpm visual --out /some/dir      # before and after images, diff sheets and report.md (default footsteps-web/visual-out/, not in git)
pnpm visual --data DIR           # a folder holding data/tiles (see "Data")  --headed
```

Exit 0: every scene the same. Exit 1: one differs or could not be shot. Exit 2, `NOT RUN`: nothing to compare (the checkout is
main itself): that is not a pass.

Per scene it prints one line (`SAME    0 px differ (0.000%, limit 1024)`). `visual-out/<scene>.diff.png` is one image:
**before | after | diff** side by side (differing pixels in red), beside `<scene>.before.png` and `<scene>.after.png`.

## What it does

- **The other side.** Where the branch left main (`git merge-base HEAD main`), with uncommitted work counted as this side's.
  That commit is built in a throwaway copy with its own dependencies, and its `out/` is kept in `visual-cache/before/` for the
  next run. No screenshots are committed: committed ones went stale with every change that landed from a machine that
  could not run this, until nine or ten scenes of ten failed on an untouched tree.
- **Data.** Both builds are served with production-like headers, plus the data that is not in git, mapped as
  `scripts/deploy-budgie.sh` publishes it (`data/tiles/prehistory` and `grid` as `/grid`, `terrain`, `habitat`, `fauna`). It looks
  for `data/tiles` in this checkout, then in the primary checkout of the git worktree it is in, then `--data` /
  `FOOTSTEPS_DATA`. With none it stops. Both sides take data from there before their own `out/`.
- **Data gaps.** A machine's `data/tiles` can be behind what prod serves. The server prints `DATA GAP /grid/humans_<year>.webp`
  for each people image it lacks: both sides draw nothing there, so no scene proves anything about that year.
- **Elevation tiles** are the one thing the app loads from outside (AWS Terrarium). They are kept in `footsteps-web/visual-cache/`
  (not in git) on first use and served from there after, to both sides. The first run needs the network.
- **Still.** Every scene's URL has `?still=1` (`lib/still.ts`): the shader clock (fire flicker, walking feet, animals) stops at one
  instant, and the sun clock stops at a fixed instant: the time-of-day dial's default, 10:30 local sun time at the view's centre
  on its fixed day (`lib/timeOfDay.ts`), or with `?utc=` that hour UTC on one fixed day. Nothing else differs from what a
  visitor sees.
- **Settled** means all of: no request in flight and none ended for 1 s; the page's loading flag off (`main[data-loading="false"]`,
  the time bar's flag); the year's groups in (`data-marks` on the map above 0, every scene) and the scene's own
  condition met (the empty-view note, the hover card, the person card); and three screenshots 0.7 s apart pixel-identical. The last one is what catches work the others cannot see (workers building
  marks, textures uploading). A scene that never holds still in 90 s is captured anyway and flagged `WARN`.
- **The count is not the marks.** It appears before the marks for the view are built, and an unfinished frame can hold still. So the
  close scenes of the default look also wait for the groups, not the glow, to be drawn (`data-look="groups"`; `closeIn` in the table), and the
  Units-mode scenes (Units, hover, phone) wait until the mark at the centre can be picked.
- **Hover, click, tap** are repeated every 5 s until the card's panel opens (up to a minute): one sent while the page is still busy
  drawing is dropped.
- **Looks left off.** Every scene's URL has `terrain_tiles=0&spread=0` (`DATA_NOT_BUILT` in `scripts/visual-lib.mjs`). Both are on by
  default, but the data the first needs (`data/tiles/terrain/detail/`, ~138 MB, `terrain_tiles.py`) and the second
  (`data/tiles/grid_adjusted/`, `hyde_climate_spread.py`) is not built on every machine. **`pnpm visual` does not cover those two
  looks.**
- **Compare.** [pixelmatch](https://github.com/mapbox/pixelmatch) with a per-pixel colour threshold of 0.1 (anti-aliasing
  ignored). A scene differs when more than **0.1 %** of its pixels do (1,024 of 1,024,000); a changed palette colour moves
  thousands.

Viewport 1280 × 800, device scale 1 (a scene with `device: 'phone'`: 390 × 844, touch, device scale 1; `DEVICES` in
`scripts/visual-lib.mjs`), Chromium with the GPU flags
(`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`).

## Scenes

| id | what it pins |
|---|---|
| `globe-1900` | the default zoomed-out look: glow, controls, time bar |
| `rome-1000bce-units` / `-grid` | the same place in each people look (`?mode=`) |
| `nile-3000bce-3d` | close-up 3D at zoom 9, measured ground |
| `doggerland-10000bce-3d` | close-up 3D with the sea at its 10,000 BCE level |
| `uk-50000bce-empty` | zoom 7 over a place with no people: the empty-view note |
| `croatia-50000bce-humans` | other kinds of human (Neanderthal bands) |
| `rome-1000bce-hover` | the hover card (a real mouse move over the map) |
| `rome-1000bce-person` | a selected person at street zoom: the person card. The person is found through the deck.gl layer data and clicked at its picked pixel; the choice is the person nearest the centre, ties by id |
| `phone-rome-1000bce-tap` | the phone (`docs/ops/mobile.md`): a tap opens the place card in the details panel; the folded year panel and 44 px controls |

The table is `SCENES` in `scripts/visual-lib.mjs`; add a scene there. The build compared with must show the new scene's own
condition, or that side reports `FAILED`.

## Why it is not in CI

`.github/workflows/ci.yml` runs on `ubuntu-latest`: no GPU (software GL draws different pixels and the 3D scenes take minutes), and
the data (`data/tiles`, 100+ MB of HYDE images, terrain) is not in git, so there is nothing real to draw. So it runs on the
machine where the work is done (agents before committing).

## Limits

- It compares code on one set of data: a change to data outside git is on both sides and does not show.
- It sees what is on screen at ten places and years. It does not test zooming, scrubbing or transitions: `pnpm smooth` does ([smoothness.md](smoothness.md)).
- A heavily loaded machine (load average ~100 on 18 cores) makes scenes fail with `could not capture: ... Timeout`: that is not a
  picture change. Re-run those scenes (`--scenes`) when it is quieter.
- `globe-1900` has night on the Americas and Australia: it is 10:30 local sun time at the view's centre (0° longitude).
