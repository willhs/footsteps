---
id: guide-new-dataset
type: guide
purpose: "How to add a published data file: one good example, every list it must be in, and the check that fails on each miss"
---

# Adding a dataset

**Copy this:** `food`. One entry in [`lib/dataFiles.json`](../../footsteps-web/lib/dataFiles.json), read by
[`useFood.ts`](../../footsteps-web/components/footsteps/hooks/useFood.ts) with `dataUrl('food', 'table')`.

| Step | Where | If you miss it |
|---|---|---|
| Add the address, `version` and `published` | `footsteps-web/lib/dataFiles.json` | `lib/dataFiles.test.ts` fails on a typed address |
| Ask for it with `dataUrl`; load with `once` or `loads` from `lib/loadOnce.ts` (shared, kept, retried after a failure) | the hook or loader | `lib/guards/loaders.test.ts` |
| Copy it to the server | `scripts/deploy-budgie.sh` | `footstep-generator/tests/test_data_files.py` |
| Mount its folder, once | `deploy/budgie/docker-compose.yml` | `footstep-generator/tests/test_deploy_wiring.py` |
| Ask for it on the live site: `NAME=$(address <dataset> <file>)` and check the bytes | `scripts/smoke.sh` | `test_deploy_wiring.py` |
| List what it is built from | `DATASETS` in `scripts/check_data_drift.py` | `test_data_files.py` (one probe per published folder) |
| Credit the source | `footsteps-web/lib/datasets.ts`, and `datasets: [...]` at the top of its `docs/ops/` page | `lib/datasets.test.ts` |

- **Bump `version` after every republish.** Cloudflare keeps the old file, or an old 404, for a day. No check can see this.
- An image that holds numbers is lossless only, and is decoded with `lib/dataImage.ts`.
- Merge the mount before publishing the data, and publish before the smoke line reaches `main`: the live smoke asks production.
