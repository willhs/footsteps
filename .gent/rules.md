# Footsteps of Time

An interactive globe of historical human population. Prioritise clear quantitative
storytelling: pixels should communicate data, not decoration. Measured data covers 10,000 BCE–1900 CE (HYDE) and
1980–2025 (GHS-POP; 1950–1970 a rough blend); before HYDE the people are a labelled MODEL back to 100,000 BCE. The present is aspirational.
Read [docs/philosophy/vision.md](docs/philosophy/vision.md) first: it is the one
current vision (measured vs modelled vs imagined, and what Footsteps is not).
Then [docs/index.md](docs/index.md), and the ops doc for the area you touch.

## Current architecture

Short map; [docs/ops/architecture.md](docs/ops/architecture.md) has every subsystem, its files, flag and ops doc.

- `footsteps-web/`: Next.js 15 static export (`out/`), TypeScript, React, deck.gl,
  Tailwind. No application server in production. Frontend specifics: `footsteps-web/AGENTS.md`.
- `footstep-generator/`: the Python pipeline, one script per dataset the app reads (its README lists them).
- The people view is chosen by zoom (firelight far out, Units closer in; from zoom 8 the ground is drawn in close-up 3D);
  `?mode=units|grid` is a debug override. Each cell's way of life is one rule for the map and the atlas (`classifyCell`).
- One corrected world: the map's corrections run in one fixed order, `CORRECTION_STEPS` in
  `footsteps-web/components/footsteps/hooks/correctWorld.ts`; `footstep-generator/world_corrections.py` ports the same steps
  and `footstep-generator/tests/test_world_corrections.py` checks the port cell for cell. Change both together, then re-export `lib/worldCorrections.json`
  (`UPDATE_WORLD_CORRECTIONS=1` on `lib/worldCorrections.test.ts`) and rebuild the atlas (`anthropology/build.py people`, see architecture.md).
- `footsteps-web/lib/constants.ts`: authoritative `HYDE_YEARS` (alias `TARGET_YEARS`) and `TERRAIN_YEARS`.
- Reviewed features are on by default and read as off switches (`?name=0`); `docs/ops/flags.md` lists every flag
  (registry: `footsteps-web/lib/flagRegistry.js`).
- `deploy/budgie/`: Caddy + Docker Compose behind the Cloudflare Tunnel; `deploy/budgie/api/` is the day and anthropology API.
- Deploy: green CI on `main` builds the web and API images and prod follows (README "Deployment", "Rolling back").
  Data not in git is published by `scripts/deploy-budgie.sh` (home network); when it publishes a new dataset,
  add the dataset to `scripts/check_data_drift.py`.

## Data and development

Read [README.md](README.md) for setup and deployment commands (paths in this
file are repository-relative unless stated otherwise).

Raw HYDE 3.5 is on the NAS (`/volume2/deep-footsteps`, see README); do not assume `data/raw/hyde-3.5/`
is present in a fresh checkout. Development runs on port 4444. Generate all `TARGET_YEARS` for full coverage.
Poetry is dependency-only; invoke Python scripts by path. Do not commit raw data,
generated population files, or static build output.

## Verification

Run checks appropriate to changed files before committing:
- Documentation/configuration: `git diff --check`; validate TOML/config syntax.
- Frontend: `pnpm --dir footsteps-web lint`,
  `pnpm --dir footsteps-web exec tsc --noEmit`,
  `pnpm --dir footsteps-web test` (jest).
- Static-export changes: `pnpm --dir footsteps-web build`.
- Python processing: `poetry run pytest footstep-generator/tests/ -q`.
- Deployment/data changes: `scripts/smoke.sh [base-url]` against the intended server.
  Server health alone does not prove population data is present or the globe renders.

For visual changes, use browser checks with real data across Units and Grid.
PRs touching `footsteps-web/` get a preview at `https://pr-<number>.footsteps.pages.dev` (`docs/ops/previews.md`). A PR with design or UX
choices for Will to judge puts that link (with a starting view) and a short "What to judge" note in its description (`.github/pull_request_template.md`).
Keep WebP encoding/decoding constants (`LEVELS`, `MAX_PEOPLE`) in sync. Units positions within cells are
invented, stable representations, not measured settlement locations.

## Ways of working

- **Code style:** no magic numbers (named constants, each with its source), clear names, generous spacing.
- **Feature flags** are a short staging step toward a full, default-on feature, not a permanent opt-in (`docs/ops/flags.md`).
- **Merging:** clear bug and data fixes merge once CI is green. Design and UX PRs wait for Will, with the preview link and a
  "What to judge" note (see Verification).
- **Direction:** realism up close, short text with icons, no uncertainty drawn by default, and the open questions are in
  `docs/philosophy/vision.md`.

## Documentation and configuration

`AGENTS.md` links to this file (`.gent/rules.md`); edit this source and retain a
repository-relative symlink. Keep it under 8 KB (every Manager job loads it whole): a new subsystem gets a bullet in
`docs/ops/architecture.md` and its own ops doc, not a line here; change this file only for rules most sessions need. Use `gent list` to inspect agent configuration; avoid
syncing unrelated machine-wide configuration during project work.
Treat old research as dated evidence; use README and deployed scripts for the current operating model.

## Secrets

There is no `.env`. The OpenRouter key lives in 1Password: vault `proj-deep-footsteps`,
item `OPENROUTER_API_KEY`, field `credential` (`op://proj-deep-footsteps/OPENROUTER_API_KEY/credential`).
It is used by the day/anthropology API container on budgie (`deploy/budgie/api`).

- Budgie: `scripts/push-api-secrets.sh` renders `deploy/budgie/api.env.tpl` with `op inject`
  straight into `deploy/budgie/api.env` on budgie (git-ignored, mode 600) and recreates the
  `api` container. Run it from Will's terminal; the key never lands on the Mac's disk.
- Local: `op-scope deep-footsteps -- <cmd>` or `op run --env-file .env.tpl -- <cmd>`.
- Manager jobs: dispatch with `secrets=true` (read-only service account
  `manager-agent-deep-footsteps`, ADR 0036).
- Never write the resolved key to a file in the repo, echo it, or pass it as an argument.
