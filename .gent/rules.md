# Footsteps of Time

An interactive globe of historical human population. Prioritise clear quantitative storytelling: pixels should
communicate data, not decoration. Read [docs/philosophy/vision.md](docs/philosophy/vision.md) first: it is the one
current vision (measured vs modelled vs imagined, and what Footsteps is not).

Data: 10,000 BCE–1900 CE is measured (HYDE, 30 years); 1980–2025 is GHS-POP, with 1950–1970 a rough blend. The slider
and terrain reach back to 100,000 BCE, and before HYDE (`HYDE_MIN` in `footsteps-web/lib/provenance.ts`) the people are a
labelled MODEL (`tierAt` is `'modelled'`, the counter shows a low–high range). The present is aspirational.

## Architecture

**[docs/architecture.md](docs/architecture.md) describes every subsystem, file by file.** Read the entry for the area you
touch, then its ops doc in `docs/ops/`. New subsystem detail goes there, not here: this file stays under 8 KB.

- `footsteps-web/`: Next.js 15 static export (`out/`), TypeScript, React, deck.gl, Tailwind. No application server in
  production. **Read `footsteps-web/AGENTS.md` before frontend work.**
- `footstep-generator/`: Python pipeline, roughly one script or package per dataset
  ([its README](footstep-generator/README.md)). Large outputs go in `data/` (git-ignored); small ones are committed under
  `footsteps-web/public/`.
- `deploy/budgie/`: Caddy + Docker Compose for the app and data, and the day/anthropology API (`deploy/budgie/api/`).
- `footsteps-web/lib/constants.ts`: authoritative `HYDE_YEARS` (alias `TARGET_YEARS`, the generators' name) and
  `TERRAIN_YEARS`.
- The people view is chosen by zoom: firelight far out, Units (groups placed by the settlement model) closer in.
  `?mode=units|grid` is a debug override.
- Flags: finished features are on by default, with `?name=0` to turn them off ([docs/ops/flags.md](docs/ops/flags.md)).

Rules that cross files:

- **One corrected world:** the map's corrections run in one fixed order, `CORRECTION_STEPS` in
  `footsteps-web/components/footsteps/hooks/correctWorld.ts`. `footstep-generator/world_corrections.py` is its Python
  port: change both (tests compare them).
- Keep WebP encoding/decoding constants (`LEVELS`, `MAX_PEOPLE`) in sync. The images encode numbers: lossless only.
- Units positions within cells are invented, stable representations, not measured settlement locations.
- Data addresses and their `?v=` live in `footsteps-web/lib/dataFiles.json`; bump the version after republishing.
  A new dataset published by `scripts/deploy-budgie.sh` is added there, to `scripts/smoke.sh` and `scripts/check_data_drift.py`.

## Common changes

One short guide each, with a good example and the check that fails on a miss:
[a close-up layer](docs/guides/close-up-layer.md), [a dataset](docs/guides/new-dataset.md),
[a historical rule](docs/guides/historical-rule.md). Repeat mistakes and their checks
(`footsteps-web/lib/guards/`): [common mistakes](docs/guides/common-mistakes.md). A mistake made twice gets a check, not
another sentence here.

## Data and development

[README.md](README.md) has setup and deployment commands. Paths in this file are repository-relative.

```bash
poetry install
poetry run python footstep-generator/grid_image.py -10000 0 1900
pnpm --dir footsteps-web install
mkdir -p footsteps-web/public/grid
cp data/tiles/grid/humans_*.webp footsteps-web/public/grid/
pnpm --dir footsteps-web dev    # port 4444
```

- Raw HYDE 3.5 goes in `data/raw/hyde-3.5/` (`popd_10000BC.asc`, `popd_0AD.asc`, …), copied from the NAS at
  `/volume2/deep-footsteps`; direct download hits a bot check. Do not assume a fresh checkout has it.
- Generate all `TARGET_YEARS` for full coverage.
- Poetry is dependency-only; invoke Python scripts by path.
- Do not commit raw data, generated population files, or static build output.

## Verification

Run checks appropriate to changed files before committing:

- Documentation/configuration: `git diff --check`; validate TOML/config syntax. Moved or new docs:
  `poetry run pytest footstep-generator/tests/test_docs_links.py -q`.
- Frontend: `pnpm --dir footsteps-web lint`, `pnpm --dir footsteps-web exec tsc --noEmit`,
  `pnpm --dir footsteps-web test` (jest).
- Static-export changes: `pnpm --dir footsteps-web build`.
- Python processing: `poetry run pytest footstep-generator/tests/ -q`.
- Deployment/data changes: `scripts/smoke.sh [base-url]` against the intended server. Server health alone does not prove
  population data is present or the globe renders.

For visual changes, use browser checks with real data across Units and Grid. PRs touching `footsteps-web/` get a preview at
`https://pr-<number>.footsteps.pages.dev` (`docs/ops/previews.md`). A PR with design or UX choices for Will to judge puts
that link (with a starting view) and a short "What to judge" note in its description (`.github/pull_request_template.md`).

## Ways of working

- **Code style:** no magic numbers (named constants, each with its source), clear names, generous spacing.
- **Feature flags** are a short staging step toward a full, default-on feature, not a permanent opt-in
  (`docs/ops/flags.md`).
- **Merging:** clear bug and data fixes merge once CI is green. Design and UX PRs wait for Will, with the preview link and
  a "What to judge" note (see Verification).
- **Direction:** realism up close, short text with icons, no uncertainty drawn by default; open questions are in
  `docs/philosophy/vision.md`.
- Treat old research as dated evidence; README and the deployed scripts are the current operating model.

## Deployment

Green CI on `main` deploys the code (GHCR images, Watchtower on budgie, automatic rollback if the quick smoke fails).
Data is not in git: `scripts/deploy-budgie.sh` publishes it (`GRID_ONLY=1` data only, `API_ONLY=1` pull the API now) and
needs the home network. Details and manual rollback: README "Deployment".

## Secrets

There is no `.env`. The OpenRouter key (used by the API container on budgie) lives in 1Password:
`op://proj-deep-footsteps/OPENROUTER_API_KEY/credential`.

- Local: `op-scope deep-footsteps -- <cmd>` or `op run --env-file .env.tpl -- <cmd>`.
- Manager jobs: dispatch with `secrets=true` (read-only service account `manager-agent-deep-footsteps`, ADR 0036).
- Putting it on budgie: README "API secrets" (run from Will's terminal).
- Never write the resolved key to a file in the repo, echo it, or pass it as an argument.

## Agent configuration

`AGENTS.md` links to this file (`.gent/rules.md`); edit this source and keep the repository-relative symlink. Use
`gent list` to inspect agent configuration; avoid syncing unrelated machine-wide configuration during project work.
