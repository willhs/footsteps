---
id: ops-browser-checks
datasets: []
type: ops
purpose: "The one command that picks and runs the browser checks a change needs, what NOT RUN means, how to add a check or a script, and the tools for breaking, replaying and timing code"
updated: 2027-01-01
---

# Browser checks

## Break, replay, time

Use these instead of writing a throwaway script. In `footsteps-web/`, each a real past change (d7a3045, a310e3c):

```bash
node scripts/break.mjs lib/footwear.ts --edit " && NEEDS['old-world'].had(lon, lat, year) ?" ' ?'   # which mistakes no test catches
node scripts/replay.mjs lib/roleFacts.ts hadAt --args 'lon,lat,year,"farmer"' --against d7a3045~1    # where answers differ
node scripts/speed.mjs groups groups-again --against a310e3c                                         # faster or slower, in Chromium
```

- **Break** tries each edit (`--edits FILE.json` for many) in a throwaway copy, so the file is never written; it must be
  committed (its tests need not be). It says `caught` or `NOT CAUGHT`. For TypeScript it runs every Jest file that
  imports the file, directly or not, and for Python every pytest file that imports or names the module, or every pytest
  file (minutes) when none does. It does not pick tests by the lines they run (mapped back to TypeScript, Jest's coverage
  loses statements, and a wrong pick reads as `NOT CAUGHT`). A check that reads source as text is not found that way:
  name it with `--tests`. Exit 2 means nothing was judged, a crash included.
- **Replay** calls a function on main (`--against REF` for another commit) and on this checkout over every year the app draws
  and a 10° grid, as `--args` says (`year`, `lat`, `lon` or a constant). For anything else, such as a function that takes an
  object, `--case FILE.mjs` (the shape is at the top of the script). Python is not replayed.
- **Speed** times the settlement model, the cell corrections and close-up people through the app's own entry points, so the
  app picks its own numbers. A difference is called only when all six pairs of pages agree; else it says `no clear difference`. It does not
  time drawing: for frame rates, `measure-fps` and `measure-view`. A case whose code and data did not change is skipped.

How long: a small file's edit takes seconds; a file that much of the suite imports (`lib/climate.ts`) takes as long as
those tests for each edit nobody catches. Speed's six cases took 3 to 5 minutes on a machine loaded past its cores; name the
cases you changed.

## The checks a change needs

One command picks the checks a change needs and runs them one after another in one browser. In `footsteps-web/`:

```bash
pnpm check:browser                          # what this branch changed since main, committed or not
pnpm check:browser lib/food.ts              # these files
pnpm check:browser --list [files]           # only print what applies (on a clean main: the whole list)
pnpm check:browser --only ages,food         # these checks
pnpm check:browser --all                    # every check
pnpm check:browser --build                  # pnpm build first: most checks open out/
```

The list of checks, what each proves, which paths pick it and what it needs is `scripts/registry.mjs`; `--list` prints it.
Picture and measurement scripts are in the same list, with the command to run each. The one command names them and never runs
them: a person has to read what they make. It also names changed app files that no check covers.

Results are `pass`, `FAIL` or `NOT RUN`, and screenshots and reports go to `check-out/<check>/` (`--out`). Exit 0: every
check that applies passed. Exit 1: one failed. Exit 2: none failed, but one could not run here. **NOT RUN is not a pass**:
report which checks it was.

## What a check needs

| need | met by | when it is missing |
|---|---|---|
| a site | `out/` (`pnpm build`), or `--base URL` (prod, a PR's preview) | NOT RUN; also when any file in `app/`, `components/`, `lib/` or `public/` (not tests or docs) is newer than `out/`, however the checks were picked |
| real data | `data/tiles/grid` here or in a worktree's primary checkout, `--data DIR`, `--base URL` or `--data-from URL` | NOT RUN |
| a graphics card | a Mac, or `--software` to try on the CPU (slow, and frame rates mean nothing) | NOT RUN |
| the day API | `--api URL` (`deploy/budgie/api/day_api.py`), `--base` or `--data-from` | NOT RUN (`languages` only) |

`close-up-visits` and `shared-links` make their own world and run on a CPU; `script-sheet` needs neither a build nor data.

A check can take arguments after `--`, meant for one check at a time:

```bash
pnpm check:browser --only flags -- --scenes nile-3000bce-3d --variants none,food=0   # also --strict
pnpm check:browser --only time-of-day -- --looks globe
pnpm check:browser --only close-up-visits -- --shots
pnpm check:browser --only script-sheet -- person village      # BROWSERS=chromium,firefox,webkit BLOCK_FONTS=1
```

## Shared start-up

`scripts/browser.mjs` is how every script starts a browser (`launch`: the Chromium of the installed Playwright, the GPU
flags, headless unless `HEADED=1`; `CHROMIUM=<path>` uses another). Scripts whose stored numbers or baselines came from
the headless shell pass `HEADLESS_SHELL`.

To wait for the map, use `mapReady` (the map says it has loaded, the network has been quiet, two frames have drawn; `also`
adds selectors). A wait for the thing under test (a card, a row, a layer's data) comes after it or stands alone. These
keep their own rule for when the map is done, because `mapReady`'s would change what they find:

| script | its rule, and why |
|---|---|
| `visual` | `mapReady`'s conditions asked once per look, then identical screenshots: two builds are compared pixel for pixel, and a timeout reports which condition failed |
| `smoothness` | the picture holds still, checked every 200 ms: journeys are timed against it |
| `terrain-bench` | only data requests count, plus its era image and elevation tiles: its recorded numbers time exactly this |
| `measure-fps` | the network and the main thread are both calm, or it says the run was not |
| `measure-warmup` | stops at the app's own first-people mark: a quiet network would swallow the warm-up it measures |
| `first-load` | waits on the app's performance marks: it times a cold visit |

## Adding a script

- A check: `scripts/checks/<id>.mjs` and an entry in `CHECKS`. It is imported by the command, gets the browser, `newPage`,
  `base` and `out` from `context()` (`scripts/checks/context.mjs`), throws to fail and throws `NotRun` when this machine
  cannot run it. It does not start a browser or a server, or call `process.exit`.
- Anything else: an entry in `SCRIPTS`, or its name in `LIBRARIES` if it is only imported.

`lib/browserChecks.test.ts` fails when a script is in none of these, when a `covers` pattern matches no file, or when a
changed path picks a different set of checks than it pins. A change to the shared files (`SHARED` in the registry) picks
every check. Keep `covers` narrow: a check that runs for nothing gets skipped.
