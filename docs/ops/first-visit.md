---
id: first-visit
type: ops
purpose: "What a stranger opening the link gets: the share card, the About page and its dataset table, the opening view and its alternatives, and the first-visit hints; how to change and check each"
updated: 2026-11-29
datasets: []
---

# The first minute

The tour was removed on 2026-11-28 and is not coming back: no steps, no pop-ups, no text panels (vision: "not a textbook").

## Opening view

`OPENING` in `footsteps-web/lib/constants.ts` is the one place: the year (also `DEFAULT_TIME`) and the camera, further out on a
screen narrower than 640 px. A link with `?year`, `?lat`, `?lon` or `?zoom` overrides each on its own ([shared links](shared-links.md)).

**Proposed 2026-11-29, for Will to judge** (A is in the code):

| | View | What you see | Query |
|---|---|---|---|
| A | 1000 BCE, Eurasia and North Africa | Sparser and older; the Nile, India and China stand out | none (the default) |
| B | 100 CE, same camera | Rome, India and Han China all lit at once; heavier first load (below) | `?year=100` |
| C | 1000 BCE, whole world (the old default) | Every continent, but people are specks and much of the screen is ocean | `?lat=20&lon=0&zoom=1.5` |
| D | 100 CE, close over the Nile delta | Single settlements at once; slower, as it waits for the settlement model | `?year=100&lat=30.6&lon=31.3&zoom=7` |

The year is a first-load choice too: 100 CE's people and land-use images are 3.89 MB against 1000 BCE's 3.29 MB (+18 %,
`first-load.mjs`, 2026-11-30), which is why B is not the default.

Keep the zoom below `ZOOM.unitsIn` (`hooks/peopleView.ts`) if first load matters: out there the people are the firelight, which
needs only the year's images. `lib/initialView.test.ts` checks it.

## Hints

`lib/hints.ts` (what they say, when each counts as used) and `components/footsteps/FirstHints.tsx`. Three one-liners that never
take the pointer: move through time, zoom in, and (only with someone on screen) click someone. Each goes once that is done and
stays gone in that browser (localStorage `footsteps.hints.v1`; clear it to see them again). `?hints=0` turns them off;
`pnpm visual` shoots with them off.

## About page

`app/about/page.tsx`, a static page at `/about`, opened in a new tab by "All sources" under the "?" in the map controls. The five lines and the
measured / modelled / imagined table are in `lib/aboutText.ts`; the table is `docs/philosophy/vision.md`'s and
`lib/datasets.test.ts` fails if they differ.

### Adding a dataset

1. Add a row to `footsteps-web/lib/datasets.ts` (name, who to credit, what Footsteps takes, licence, link).
2. Name its id in the frontmatter of the ops doc that uses it: `datasets: [hyde, krapp]`.

Every `docs/ops/*.md` must have the `datasets:` line (`[]` for none), and every id in one must have a row:
`lib/datasets.test.ts`. The test trusts the line; it does not read the prose for names.

**Licences are as recorded in this repo when each source was brought in.** Two could not be confirmed on the source's own page on
2026-11-29: HYDE 3.5 (its Yoda record refuses automated reads, so the row says "Open access, cite the authors"; `food.md` records
CC BY 3.0) and Blue Marble (NASA's media terms, not a licence). D-PLACE and Seshat are **non-commercial** (CC BY-NC, CC BY-NC-SA).

## Share card

Title, description, Open Graph and Twitter tags: `lib/share.ts`, used by `app/layout.tsx`. The picture is
`public/share-card.jpg` (1200 × 630), a screenshot of the opening view on real data with the name over it:

```bash
cd footsteps-web && pnpm build && node scripts/share-card.mjs
```

Re-run it when the opening view or the look of the far map changes. The tags name production's address, so a preview's card
resolves only after the file is on `main`.

## Counts past 1900

`lib/provenance.ts` says whose a data year's head counts are (`yearSource`: pre-HYDE model, HYDE, the adjusted spread, the rough
1950–1970 blend, GHS-POP from 1980) and holds the words for each (`provenance`). The place and person cards, the empty-view note, the "How we know this" panel and
the day API's confidence note (`deploy/budgie/api/page_requests.py`) follow it.

## Check

```bash
cd footsteps-web && pnpm check:browser --build --only first-visit
node scripts/first-load.mjs     # the opening view is what it measures
```

The `first-visit` check drives the opening view, the hints, the "?" and `/about`, the card tags, the 2000 CE wording, what "How we know
this" says and a phone; it writes screenshots and `report.json`.
