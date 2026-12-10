# Footsteps Web

Next.js + deck.gl visualization for human population over time.

## Development

- Install deps: `pnpm i`
- Dev server: `pnpm dev` (port 4444)
- Build: `pnpm build` (static export in `./out`; serve it with a static server, e.g. `node scripts/static-server.mjs`)
- Lint: `pnpm lint`
- Unit tests: `pnpm test`
- Screenshot regression: `pnpm visual` (`docs/ops/visual-regression.md`)

## E2E (Playwright)

`pnpm e2e` runs the Playwright specs in `e2e/`. One-time setup: `pnpm i && pnpm dlx playwright install`.

## Deployment

The app is a static export with no application server. Production is served by Caddy on budgie (root `README.md`,
"Deployment"); PRs get a Cloudflare Pages preview (`docs/ops/previews.md`). The data images are not in git: they are
same-origin static files published with `scripts/deploy-budgie.sh`.
