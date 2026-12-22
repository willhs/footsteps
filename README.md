# Footsteps of Time

A living atlas of human population: scrub through history on an interactive globe.
The slider runs from **100,000 BCE to 2025**. People come from 30 HYDE years
(10,000 BCE–1900 CE); before that they are a labelled model (100,000–11,000 BCE), and
after 1900 they are mapped from GHS-POP (1980–2025; 1950–1970 a rough blend).

What it's for and what it isn't: [docs/philosophy/vision.md](docs/philosophy/vision.md).

## Views

- **Units** (default): firelight far out; closer in, bands, villages, herding camps and city glow, then
  individual people at street zoom. Positions within each HYDE cell are invented, deterministically placed
  marks, not archaeological settlement locations.
- **Grid** (`?mode=grid`, a debug view): one mark per populated HYDE cell, sized by population.

Units and Grid share one lossless WebP per year (about 1 MB; the first view of Units costs roughly 1.5 MB, down from 3.4 MB). HYDE 3.5 density grids
are the active source; the app does not currently use the Reba city dataset.

## Local development

Requires Node.js 20+, pnpm (package declares 10.13.1), Python 3.11+, and Poetry.
Run these commands from the repository root:

```bash
poetry install
pnpm --dir footsteps-web install
```

Poetry manages dependencies only; run Python scripts by path rather than installed
console commands. For Units and Grid, generate the needed years:

```bash
poetry run python footstep-generator/grid_image.py -10000 0 1900
mkdir -p footsteps-web/public/grid
cp data/tiles/grid/humans_*.webp footsteps-web/public/grid/
pnpm --dir footsteps-web dev
```

Open http://localhost:4444. This example generates three years only; generate all
30 values in `footsteps-web/lib/constants.ts` (`TARGET_YEARS`) for the full slider.
Generated files are not committed.

### Change between years

Units (the default) follows the slider's time continuously: the data years either side are merged into one
cloud by stable cell/kind/ordinal IDs, and the shader interpolates each mark's colour and radius. Persistent
groups stay in place at full brightness; only gained or lost marks fade. The next pair is built ahead in the
direction of the scrub, and after a wait the drawn time glides to the slider (`hooks/useCatchUp.ts`). Grid
cross-fades whole years over 300 ms, keeping at most two on the GPU. Years are decoded in two Web Workers
(one for whole years, one for the cells in view), so a scrub does not wait on a whole-year build.

To verify transitions with the real data, serve all 30 generated images from
`footsteps-web/public/grid/` (for example, symlink it to `data/tiles/grid/`). With
the app running on port 4444, run from `footsteps-web/`:

```bash
CROSSFADE_EVIDENCE=/absolute/path/outside/git node scripts/verify-year-crossfade.mjs
```

This drives every year and rapid reversals, checks continuous opacity and the
two-snapshot limit, switches rendering modes, checks actual population pixels,
and captures screenshots and frame timings (median under 20 ms, p95 under 125 ms; slow frames cluster in years with 3M+ units). It opens
Chromium by default; set `HEADLESS=true` for CI. Set `CROSSFADE_VIDEO=true` to also
record video; leave it off for timing measurements to avoid capture overhead.

## Raw data and processing

The project's raw HYDE 3.5 archive is on the NAS at **`/volume2/deep-footsteps`**.
Copy/extract its population-density ASCII grids to the repository-local
**`data/raw/hyde-3.5/`** (not under `footstep-generator/`). Expected filenames include
`popd_10000BC.asc`, `popd_0AD.asc`, and `popd_1900AD.asc`.

Direct HYDE download has been blocked by an Anubis bot check; use the NAS copy
rather than assuming automated acquisition works. The NAS location and download
block are operational context, not verified by a local checkout.

`footstep-generator/grid_image.py` converts density to people per cell using
latitude-dependent cell areas, then encodes population logarithmically (1023 levels, within ±0.76% per cell) into the
WebP's red/green channels. Output: `data/tiles/grid/humans_{year}.webp`. These are
data images: do not resize, recolour, or re-encode them with a lossy image tool.
The browser decodes them in `gridData.ts`; encoding constants must match.
`python3 footstep-generator/grid_image.py --verify YEAR…` checks them against the ASCs.
[`footstep-generator/README.md`](footstep-generator/README.md) lists the scripts behind the other datasets.

## Architecture

- `footsteps-web/`: Next.js 15 App Router, React, TypeScript, deck.gl, Tailwind CSS.
  `next.config.js` uses `output: 'export'`; `pnpm build` writes `out/`.
- `components/footsteps/FootstepsViz.tsx`: view selection and globe composition.
- `components/footsteps/hooks/useGridLayer.ts`: fetch/decode/cache of `/grid/humans_{year}.webp`.
- `components/footsteps/layers/units.ts`: deterministic band/village/glow construction.
- `footstep-generator/`: Python processing and tests.
- `deploy/budgie/`: Caddy configuration and Docker Compose for static hosting.
- `scripts/`: deployment and deployed-data smoke checks.

Every subsystem, file by file: [docs/architecture.md](docs/architecture.md).

Frontend component paths above are relative to `footsteps-web/`. Population data
is fetched as same-origin static files; no application server is needed.

## Deployment

Production is a Next static export served by Caddy on **budgie**, behind a
Cloudflare Tunnel, at https://footsteps.willhs.me. Caddy listens through Docker on
`127.0.0.1:5090`, serves the app and `/grid/` images. `/healthz` is a simple server health response.

**Code deploys itself.** Every green CI run on `main` triggers
`.github/workflows/deploy-budgie.yml`, which builds two images and pushes them to GHCR:
- `ghcr.io/willhs/footsteps-web`: the static export baked into Caddy (`deploy/budgie/web/Dockerfile`).
- `ghcr.io/willhs/footsteps-api`: the day and anthropology API.

Watchtower on budgie pulls both within about 5 minutes. The workflow then waits until
https://footsteps.willhs.me/version.txt shows the commit and runs `scripts/smoke.sh --quick` (app, day API, one
image of each kind; ~15 s). If that passes, the images are tagged `:good`; if not, the workflow
rolls back (below). A full `scripts/smoke.sh` then checks every year's data, and any red job pages Medic.
So: push to `main`, and prod follows. Nothing needs this Mac or the home network.

### Rolling back

**Automatic.** When the quick smoke fails after a deploy, the `rollback` job in `deploy-budgie.yml` points
`ghcr.io/willhs/footsteps-{web,api}:latest` back at the digests pinned before the deploy (`:good`, the last images that
passed the quick smoke; the current `:latest` on a first run). Watchtower sees `:latest` change within ~5 minutes and
recreates both containers on the old images. The bad build stays in GHCR as `:<sha>` only, so Watchtower never
re-pulls it. The job then waits for `/version.txt` to show a different commit and re-runs the quick smoke, and Medic is
paged whatever happens (the run is red). The fix is a new push to `main`: it deploys as usual and becomes `:good`
once it passes. Missing data (population, terrain) fails only the full smoke, so it pages Medic but does not roll back.

**By hand** (CI is down, or a bad deploy slipped past the smoke). Needs `docker login ghcr.io` with a token that can push packages:

```bash
scripts/image-pins.sh pin ghcr.io/willhs/footsteps-web                      # digest of :good (else :latest)
scripts/image-pins.sh rollback ghcr.io/willhs/footsteps-web=sha256:<good> ghcr.io/willhs/footsteps-api=sha256:<good>
# then wait ~5 minutes for Watchtower, or on budgie: docker compose pull && docker compose up -d   (in ~/projects/deep-footsteps/deploy/budgie)
```

To pin a specific old commit instead, use its tag: `docker buildx imagetools inspect ghcr.io/willhs/footsteps-web:<sha>`
gives the digest. `DRY_RUN=1` on `rollback` only checks the digests exist and prints what would move.

**Rehearse it** (no prod, no network beyond pulling `registry:2` once): `scripts/rollback-drill.sh` runs the same
script against a throwaway local registry with a good and a bad image and checks `:latest` ends on the good one.

**Data is published by hand.** Population, terrain, habitat, fauna and evidence images are not in git.
They live on budgie under `deploy/budgie/app/<folder>`, mounted over the image (`docker-compose.yml`):

```bash
GRID_ONLY=1 scripts/deploy-budgie.sh       # data images only
scripts/deploy-budgie.sh                   # compose file + data, then pull images now
API_ONLY=1 scripts/deploy-budgie.sh        # pull and restart the API now
scripts/smoke.sh https://footsteps.willhs.me
```

These need SSH/rsync access to `will@budgie` (the home network). Defaults to
`~/projects/deep-footsteps/deploy/budgie` remotely; override `REMOTE` or `DEST` when needed.
Data rsyncs only add and replace files, never delete. The script pulls images built from `main`, so push first.
A change to `docker-compose.yml` itself needs one run of the script.

**Catching unpublished data.** `scripts/check_data_drift.py` compares each dataset on prod (its files' Last-Modified,
which rsync keeps from when the file was made) with the last commit on `main` that touched its generator. The
`Prod data drift` workflow runs it daily and keeps one `data-drift` issue open while anything is behind; it closes
itself once prod catches up. A file regenerated on a branch before its PR merged reads as older than the merge:
republish it, or name that commit in the dataset's `known_current`.

The smoke script checks app HTML and file signatures for every configured grid
year. It does not verify browser rendering. Build output is static;
serve `out/` with a static server rather than `pnpm start`.

### API secrets

The day and anthropology API needs an OpenRouter key, held in 1Password (vault `proj-deep-footsteps`, item
`OPENROUTER_API_KEY`, field `credential`). `scripts/push-api-secrets.sh` renders `deploy/budgie/api.env.tpl` with
`op inject` straight into `deploy/budgie/api.env` on budgie (git-ignored, mode 600) and recreates the `api` container.
Run it from Will's terminal; the key never lands on the Mac's disk.

## Verification

```bash
pnpm --dir footsteps-web lint
pnpm --dir footsteps-web exec tsc --noEmit
pnpm --dir footsteps-web test --runInBand    # no `--`: it becomes a jest pattern
pnpm --dir footsteps-web build
poetry run pytest footstep-generator/tests/ -q
```

For browser checks, run `pnpm --dir footsteps-web e2e`; see
`footsteps-web/playwright.config.ts` for server setup. Verify Units and Grid with
local data before changing rendering or data formats. Historical research notes
are records of their date, not current deployment instructions.

## Acknowledgements

HYDE team for historical population estimates; deck.gl and Next.js teams for the
visualisation and application frameworks.
