---
title: Sleep cycle (full tier) — tests for the Dec 20 close-up changes
status: done
steady_task: 98fc2d92-82f8-4aac-8ab3-aba851b7c85e
created: 2026-12-20
---

# Sleep cycle (full tier): tests for the Dec 20 close-up changes

Vision alignment: On a new endeavour — Want to reach my potential with software (goal: Footsteps: the close-up scene).

## Why

On 2026-12-20 a run of close-up work landed: `yearSource` provenance (#204), close-up features as tile plug-ins (#207),
nothing standing in a drawn river (`18224df`), keeping people across a pan (`feaa1da`), herds behind `?herds=1`
(`6eabc8d`), river labels and tint (`df642bf`), the Bahamas box split (`0ed98b2`), the `countSource` removal (`251d94b`)
and a docs-links CI test (`9f6cef5`). Strengthen tests where they are thin, tidy docs and remove dead code, with no change
to what the app does or shows.

## What

- Add tests where a landed rule has none.
- Remove dead code that is proven unused.
- Fix anything small the pass finds broken.

## Out of scope

Behaviour or visual changes; renaming the still-used `TARGET_YEARS` alias; restructuring.

## Acceptance

- `pnpm --dir footsteps-web test` and `poetry run pytest footstep-generator/tests/ -q` pass.
- Every new test fails if the rule it covers is broken.
