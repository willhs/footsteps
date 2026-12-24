---
id: task-0024
type: spec
purpose: "One module answers how people lived in a place and which domesticates had arrived; fix the ground picture that disagrees with the card"
tags: ["architecture", "refactor", "ways-of-life"]
related: ["../../research/architecture-review-2026-12/research.md", "../../ops/grid-images.md", "../../ops/ground-view.md"]
created: 2026-12-24
updated: 2026-12-24
---

# One owner for how people lived and which animals had arrived

## Goal

The ground picture agrees with the card, the hand-written copies of "how did people live here" and "had this animal arrived" are
gone, and a grid comparison shows nothing else on screen changed.

Vision alignment: Footsteps: the close-up scene (what you'd see standing there).

## Context

Candidate 1 of the [December architecture review](../../research/architecture-review-2026-12/research.md). `classifyCell` decides
each 5′ cell's way of life for the map; the hover card's picture asked a second rule (`lifeKind`) with other limits on a coarser
cell, so herders got a foragers' picture (bug A, on prod).

## Scope

### Must Do
- Fix the ground picture rule in its own commit, with a test.
- One TypeScript module for both questions; move every caller; delete the copies.
- Tables shared with Python, and the two compared cell by cell.
- Compare old and new answers over a wide grid of places and years; list every difference with its reason.
- Mark candidate 1 done in the review.

### Won't Do
- Candidates 3 to 5, new paintings, new history claims, a visual baseline refresh, or a rebuilt atlas.

## Success Criteria

- [x] The picture's era follows the map's way of life for every class (Jest).
- [x] No second rule or herd list outside the owner.
- [x] The comparison is in the note, every difference explained.
- [x] Full Jest, pytest, lint, tsc and a production build pass.
- [x] The review marks candidate 1 done.

## References

- Steady task: 39e5c52f-34ff-4f8b-9f75-0b8e61dea712
- Pattern to copy: `b72d37f` (world corrections)
