---
id: research-cloud-architecture-1
type: research
purpose: "Which card the bottom left column shows is now decided in one module: what was tangled in FootstepsViz, what changed, lines before and after, and what was not checked"
date: 2026-12-26
created: 2026-12-26
updated: 2026-12-26
tags: [research, architecture, web]
related: ["design/hud.md", "research/0032-map-layers-architecture-review/research.md"]
---

# One place decides which card shows

`FootstepsViz.tsx` is the web file changed most: 116 of the 459 commits in the 60 days to 26 December 2026. The next, `useGridLayer.ts`,
has 57 and was split on 25 December. This is candidate 2 of [review 0032](0032-map-layers-architecture-review/research.md).

## What was tangled

The bottom left column shows one main card at a time. No single place said so. The page worked it out in pieces, and each user of the
answer tested its own mix of the pieces:

- Three things can be pointed at (a site, a dwelling, the land). Each had its own "not in the card's corner, and not if another wins".
- "Is a card open?" was asked separately by the other-humans key, the empty-view note, the phone sheet, the land card and the featured
  person, with and without "not in Grid mode".
- The hints, "follow a day" and "How we know this" read further pieces of it.

A new card meant finding and changing the others' conditions. Five commits built the rule up that way (`94473fe`, `08ba38c`,
`563a1ce`, `928b3ac`, `085a4ef`), and no test covered it.

The callers here are parts of one page, not many separate files: that is where this file's rules were spread.

## What changed

- **`components/footsteps/cardColumn.ts`** decides. It takes what is selected, pointed at, followed and in frame, and returns the
  cards to show, plus the few facts the page needs. It has no React in it.
- **`components/footsteps/overlays/CardColumn.tsx`** draws that answer, and fetches what only the cards use.
- **`FootstepsViz.tsx`** passes the inputs in. Its corner rule, hover order, card conditions, sheet switch and card data are gone.
- **The check:** `lib/guards/cardColumn.test.ts` fails if any other file imports a card. It failed, as it should, on the old page
  (all seven cards named) and on the new page with one card import put back. The mistake is also written into the test itself.
- `FootstepsViz.tsx` is now under the 25 KB limit, so its line in the file-size check's exception list had to go.

## Lines

| File | Before | After |
|---|---|---|
| `FootstepsViz.tsx` | 521 (26.7 KB) | 424 (20.3 KB) |
| `cardColumn.ts` | | 90 |
| `overlays/CardColumn.tsx` | | 159 |
| **App code** | **521** | **673** |
| Tests and check | 0 | 440 |

The app code grew by 152 lines: mostly imports, types and the props between page and column. The gain is one place to change, not less code.

## How it was shown to be the same

- **34 page tests**, written and passing on the old page first, pass unchanged on the new one.
- **6,048 mixes** of mode, pointer, tap, click, person in frame and year: the column's HTML is identical, old page against new. The
  cards were stand-ins. This was a one-off run, not kept.
- **A real browser** (software graphics, a made-up population image), old build against new, desktop and phone size: 33 states with the
  real cards have identical HTML, card position and size. 24 of those were also compared as screenshots: 0 pixels differ.
- First-load JavaScript is 475 KiB, within its 495 KiB budget.

## Not verified

- **Real data and the live site.** Neither is available here. `pnpm visual`, `verify-phone-layout.mjs`, `verify-first-visit.mjs` and
  `scripts/map-layers.mjs` were not run; run the first two on a machine with the data before merging.
- **Real phones.** A person's card opened in the phone sheet, a tapped dwelling or site, and a hovered dwelling or site were compared
  only with stand-in cards, not in the browser.
- **The 3D person and the close-up ground** were off in the browser comparison.
- **Speed** was not measured.
