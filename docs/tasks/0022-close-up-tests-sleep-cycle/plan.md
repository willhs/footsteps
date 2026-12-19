# Plan: sleep cycle tests for the Dec 20 close-up changes

Audit (baseline jest 2082 passed / 24 skipped, pytest 846 passed / 13 skipped): `peopleGen.test.ts` covers the people
cache (keep, thin, restart); `herds.test.ts` covers where herds go and `herdOn` (sea, past water, ice, off-tile);
`riverBanks`/`riverPlacement`/`riverFeature` tests cover rivers; `provenance.test.ts` covers `yearSource`;
`firstSettlement.test.ts` covers the Bahamas split; `test_check_data_drift.py` checks `known_current` commits exist.
The gaps found are below.

- [x] 1. `docs/index.d/` lines count as indexed in `test_docs_links.py`'s index-coverage check, with a test. Without it a
  branch that adds a doc (and its index line as a fragment, as `docs/log.d/README.md` says) fails the check until the
  land step stitches it in.
- [x] 2. The close-up draw-order test (`closeUpShelters.test.ts`) includes herds, drawn last.
- [x] 3. `herdFeature` draws nothing below the herd zoom and draws the standing animals above it (`herds.test.ts`).
- [x] 4. Delete the dead `evidenceAt` / `Evidence` aliases in `lib/time.ts` (used only by tests; `tierAt` is tested in
  `provenance.test.ts`), as `251d94b` did for `countSource`.
- [x] 5. Run jest and pytest; record the result.

## Assumptions

- `TARGET_YEARS` stays: `usePresenceLayers.ts` still imports it, so removing it is a rename, not dead code.
- No log fragment: this pass adds tests and removes an unused alias; nothing a reader of `docs/log.md` would miss.
- The index line for this task dir goes in `docs/index.d/<job-id>.md`, which item 1 makes the docs check accept.
