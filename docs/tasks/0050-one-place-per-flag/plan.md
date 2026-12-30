---
id: plan-0050
type: spec
purpose: "Why URL flags cost the most repeated edits, the one-row shape that replaces up to six lists, and the proof that nothing changed"
tags: [plan, architecture, flags]
related: ["./task.md", "../../ops/flags.md"]
---

# One row per flag

## What the history says

30 days to 30 December 2026: 273 commits, 142 of them touching source files (tests and docs left out).

| Concept | Commits touching it | Touching 2 or more of its files | Already rebuilt? |
|---|---|---|---|
| Loading the map grid | 44 | 21 | yes, 25 and 28 December (`e1b90930`, `23ae290b`) |
| What a person is and does | 31 | 14 | yes, 25 to 30 December (`d714c238`, `24a4b944`, `c6699833`, `f3014c4a`) |
| **URL flags** | **18** | **12** | **the parser on 28 November; the lists, never** |
| Map corrections, TypeScript and Python | 20 | 11 | yes, 17 and 24 December (`b72d37ff`, `98f56888`) |
| The close-up scene | 28 | 9 | yes, 17 and 27 December (`7b1bf0d4`, `0602340e`) |

- **Most changed files:** `FootstepsViz.tsx` 26, `useGridLayer.ts` 22, `gridData.ts` 15, `useCloseUp.ts` 14. All four were reshaped in the last
  two weeks. Since 26 December none has changed more than five times, mostly by those reshapes.
- **Follow-up fixes** (a fix to a file another commit changed in the five days before, found by the words in commit subjects, so a
  guide only): `smoke.sh` 4, `useGridLayer.ts` 3, then 2 or fewer. The causes of the first two have since been fixed
  (one table of data addresses; one owner per job in the grid hook).
- **The reviews of 22 to 25 December** listed eight candidates. All eight are built.

## The choice: URL flags

A flag's name is typed again in up to six lists besides its registry row and its doc row:

| List | File |
|---|---|
| the page's type, its first-render value, its reading | `lib/pageFlags.ts` (three lists) |
| the close-up's type and its all-off value, for a close-up flag | `lib/closeUp.ts` (two) |
| the menu's words | `lib/flagChoices.ts` |
| the features that change without a reload | `lib/flagChoices.ts`, and again as `name === 'humans' \|\| name === 'sound'` twice in `usePageFlags.ts` |
| the parser contract | `lib/flagContract.test.ts` |

Every new feature starts behind a flag, and every flag must later be deleted: 44 are registered and 33 wait for a decision
([audit](../0034-footsteps-list-every-flag-delete-the/audit.md)). So these edits are certain to come, twice per feature. Task 0038 measured it too:
in both features it redid, four of the shared files left over were the flag's.

**Runner-up 1: what a person is and does.** Its raw counts are higher, but 7 of its 14 multi-file commits are clean-ups, four of them the last five
days' splits. There is no history yet to say what still hurts.

**Runner-up 2: map corrections, written in TypeScript and Python.** Real double work, but the tables are already shared and the two sides compared
cell by cell. One language for both would mean running the TypeScript in the generators and rebuilding the card atlas to prove it, which this task rules out.

**Loading the map grid** has the highest counts of all, and its one clear path landed two days ago.

The first review decided the two close-up lists should "stay literal", because the compiler keeps them in step and the inventory test finds flags
by their literal names. The compiler does catch a miss, but the typing remains. The inventory test only proved that `pageFlags.ts` listed the flag,
not that anything used it; it now looks for the use.

## Core data shape

A **flag** is one row of `FLAGS`. New optional fields:

- `record: 'page' | 'closeUp'`: which part of the page's one record of flags holds it. Without it, the feature reads the flag itself.
- `firstRender: true`: on before the address is read. Only for a flag that only hides something (`hover`, `humans`, `tags`).
- `menu: { group, label, hint, live? }`: its switch in "What to draw". `live`: changes without a reload.

Invariants: `record`, `menu` and `firstRender` sit on boolean flags only; a `live` flag has a `record` (else nothing on the page would change: a type
error in `usePageFlags.ts`); the order of rows is the order of the menu.

### Caller usage

```ts
// a feature, unchanged
flags.closeUp.herds; map.page.flags.knew;
// adding a flag
{ name: 'herds', kind: 'opt-in', on: '1', default: 'off', what, doc, reviewed, decideBy,
  record: 'closeUp', menu: { group: 'Close-up', live: true, label: 'Herds', hint: '...' } },
```

### Designs weighed

1. **Everything about a flag in its row, the types and records derived** (chosen). Callers change nothing.
2. *Each feature module declares its flag, gathered at start.* The page-head script and Node scripts would have to load feature code to know
   the flags, and first-load code would grow.
3. *Drop the record; every feature calls `flags()`.* Fewest lines, but the first client render must match the static HTML, and the live switches
   need React state. Both are why the record exists.

## Assumptions

- `docs/ops/flags.md` stays written by hand: its wording differs from the registry's, and wording may not change here.
- `closeUpRules` and `close3dNote` keep a line per flag: when a layer shows and what the label says are decisions, not copies.
- The order of `FLAGS` changes so the menu keeps its order. It also orders the sweep's loads and the parameters in its addresses; neither means anything.
- Compared in Jest, not on a real map: only how flags are read changes, and every answer the map gets from them is compared.

## Phase 1: Slim the page head

- [ ] The head script is given only what the parser reads (`name`, `kind`, `on`, `aliases`), so words in the registry cost visitors nothing

## Phase 2: One row

- [ ] `record`, `firstRender` and `menu` in `flagRegistry.js`; `closeUp.ts`, `pageFlags.ts`, `flagChoices.ts` and `usePageFlags.ts` derive their lists
- [ ] Existing tests pass unedited, except the inventory scan, which looks for a use instead of a listing
- [ ] Old and new answers compared: every address, live switch and page head

## Phase 3: The check

- [ ] `lib/guards/flagLists.test.ts`: no module lists flags again; proof case in `scripts/prove-guards.mjs`
- [ ] Flags newer than the parser contract take their rule from their `kind`, so a new flag needs no row there

## Phase 4: Wrap

- [ ] Redo `?herds=1` (`6eabc8d5`) on paper
- [ ] Guides, `ops/flags.md`, log and index fragments; `manager test`; commit
