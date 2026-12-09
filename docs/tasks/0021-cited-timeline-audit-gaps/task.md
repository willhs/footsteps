---
title: Cited timeline-audit gaps (Siberia ~1800, Greenland ~800, Australia 1000-1500)
status: in-progress
steady_task: 1b721493-249a-4e8f-8197-808ac553dbb2
created: 2026-12-10
---

# Cited timeline-audit gaps

## Why

Research 0026 checked three timeline-audit gaps and changed nothing, but left each one unverified: Siberia's 1800
total was never set against a revision count, the date Late Dorset people reached Greenland was not read, and the
Norse figure (Lynnerup 1998) was found but not read. Australia 1000-1500 was already raised by research 0017.

## What

For each gap: read sources (OpenAlex or the papers), measure HYDE on the served images, and where a source is sound
add a `lib/regionTotals.ts` row with named constants carrying DOI and page. Where no sound source gives a figure, say
so and leave it out. Measure people before and after for the region and years.

## Success criteria

- Every number in a new row is a named constant with its source (DOI and page).
- Before/after totals for each affected region and image year are in the research note and the PR.
- The app's tests, the Python port's tests and the exported `worldCorrections.json` agree with the tables.
- The person cards' atlas digest matches the new tables (rebuilt from the served images), or the gap is named.

## Out of scope

Regenerating or publishing data on budgie or prod (the region totals are applied in the browser; nothing on budgie
needs a rebuild for the map). No prod flag flips.
