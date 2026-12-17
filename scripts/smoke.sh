#!/usr/bin/env bash
# Smoke-check a deployed Footsteps: the app loads, and each grid (HYDE and modelled) and terrain image has the right file signature. Checks magic bytes, not status codes: a missing
# object once came back as HTTP 206 with an XML error body, which passed.
#   scripts/smoke.sh [--quick] [base-url]
# --quick checks one of each kind (app, day API, a grid, terrain and habitat image) plus the small static datasets: a handful
# of requests, a few seconds. The deploy workflow runs it before deciding whether to roll back the new image.
set -euo pipefail
QUICK=0
if [[ "${1:-}" == "--quick" ]]; then QUICK=1; shift; fi
BASE="${1:-https://footsteps.willhs.me}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
years_of() { sed -n "/$1 = \\[/,/\\];/p" "$ROOT/footsteps-web/lib/constants.ts" | grep -v '//' | grep -oE -- '-?[0-9]+'; }
YEARS=$(years_of HYDE_YEARS)
[[ -n "$YEARS" ]] || { echo "FAIL setup: no HYDE_YEARS list in footsteps-web/lib/constants.ts"; exit 1; }
# Modelled pre-HYDE people: MODELLED_YEARS in constants.ts (every 1,000 years, 100,000 to 11,000 BCE).
MODELLED_YEARS=$(seq -100000 1000 -11000)
HABITAT_LAST_BP=102
if [[ $QUICK == 1 ]]; then
  YEARS=$(echo "$YEARS" | head -1)
  MODELLED_YEARS=-100000; HABITAT_LAST_BP=0
fi

curl -fsS --max-time 15 "$BASE/" | grep -q '<html' || { echo "FAIL app: $BASE/ is not HTML"; exit 1; }
echo "ok   app"
# The day API, behind Caddy's /api proxy: a real atlas record (needs the API image's data files), not just a 200.
# Watchtower restarts the API container separately from the web one, so right after the web image goes live
# Caddy can answer 502 for a minute: retry for up to ~2 minutes before calling it a failure.
curl -fsS --max-time 15 --retry 8 --retry-delay 15 --retry-all-errors "$BASE/api/anthropology?lat=48.85&lon=2.35&year=0" | grep -q '"sources"' \
  || { echo "FAIL api: /api/anthropology gave no atlas record"; exit 1; }
echo "ok   api"

fail=0
# Ask with the app's ?v= (HYDE_GRID_VERSION in lib/constants.ts), as for the modelled years below.
HYDE_V=$(sed -n 's/^export const HYDE_GRID_VERSION = \([0-9]*\);/\1/p' "$(dirname "$0")/../footsteps-web/lib/constants.ts")
for y in $YEARS; do
  # Read the whole response: head can cause curl SIGPIPE when Range is ignored.
  # humans_*.webp: "RIFF" size "WEBP" "VP8L" (lossless). landuse_*.png: PNG signature.
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/grid/humans_${y}.webp?v=${HYDE_V:-0}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid humans $y"; else echo "FAIL grid humans $y"; fail=1; fi
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-7 -H 'Accept-Encoding: identity' "$BASE/grid/landuse_${y}.png?v=${HYDE_V:-0}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "$magic" == 89504e470d0a1a0a* ]]; then echo "ok   grid landuse $y"; else echo "FAIL grid landuse $y"; fail=1; fi
done
# Modelled people: same lossless WebP as the HYDE years, read from the same /grid/ path.
# Ask with the app's ?v= (MODELLED_GRID_VERSION in lib/constants.ts): the edge keeps the bare URL for a day after a republish.
MODELLED_V=$(sed -n 's/^export const MODELLED_GRID_VERSION = \([0-9]*\);/\1/p' "$(dirname "$0")/../footsteps-web/lib/constants.ts")
for y in $MODELLED_YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/grid/humans_${y}.webp?v=${MODELLED_V:-0}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid modelled $y"; else echo "FAIL grid modelled $y"; fail=1; fi
done
# Terrain (lossy WebP: "RIFF" size "WEBP" "VP8 "): every slider year plus the oldest.
for y in -100000 $YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/terrain/earth_${y}.webp" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain $y"; else echo "FAIL terrain $y"; fail=1; fi
done
# Terrain colour pyramid (footstep-generator/terrain_tiles.py, published by deploy-budgie.sh): the manifest, the
# reference photo and a UK tile. The app draws the era images alone without it, and code deploys before the data is
# published, so an unpublished pyramid is a warning; once the manifest is there, every file must be what it claims.
# Ask with the app's ?v= (DETAIL_VERSION in lib/terrainDetail.ts): the edge can keep a 404 for the bare URL from
# before the pyramid was published, while the app's versioned URL is fine.
DETAIL_V=$(sed -n 's/^export const DETAIL_VERSION = \([0-9]*\);/\1/p' "$(dirname "$0")/../footsteps-web/lib/terrainDetail.ts")
magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-7 -H 'Accept-Encoding: identity' "$BASE/terrain/detail/manifest.png?v=${DETAIL_V:-0}" | od -An -tx1 | tr -d ' \n') || magic=""
if [[ "$magic" == 89504e470d0a1a0a* ]]; then
  echo "ok   terrain detail manifest"
  for f in ref.webp 7/63/41.webp; do
    magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/terrain/detail/$f?v=${DETAIL_V:-0}" | od -An -tx1 | tr -d ' \n') || magic=""
    if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain detail $f"; else echo "FAIL terrain detail $f"; fail=1; fi
  done
else
  echo "WARN terrain detail pyramid not published (GRID_ONLY=1 scripts/deploy-budgie.sh); the app shows the era images alone"
fi
# Climate-adjusted HYDE spread (?spread=1; footstep-generator/hyde_climate_spread.py, published by deploy-budgie.sh to grid/adjusted/).
# Optional: the app falls back to HYDE's images and says so while it is unpublished, so absent is a warning; present must be a lossless WebP.
# Ask with the app's ?v= (ADJUSTED_VERSION in lib/adjustedSpread.ts): the edge kept 404s for the bare URLs from before publishing.
ADJ_V=$(sed -n 's/^export const ADJUSTED_VERSION = \([0-9]*\);/\1/p' "$(dirname "$0")/../footsteps-web/lib/adjustedSpread.ts")
for y in -10000 -8000 -4000; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/grid/adjusted/humans_${y}.webp?v=${ADJ_V:-0}" 2>/dev/null | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ -z "$magic" ]]; then echo "WARN grid adjusted $y not published (GRID_ONLY=1 scripts/deploy-budgie.sh); ?spread=1 shows HYDE's"
  elif [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid adjusted $y"
  else echo "FAIL grid adjusted $y"; fail=1; fi
done
# Past-water Earth frames (`terrain_image.py --pastwater`, on by default since 2026-11-28): every year a scenario repaints, asked with the
# app's ?v= (TERRAIN_VERSION in lib/constants.ts). On 2026-11-28 the edge kept 404s for these from before publishing (research 0020);
# a WARN, not a FAIL, because this live smoke gates CI on main and a stale edge entry would block every deploy until it expired.
TERRAIN_V=$(sed -n 's/^export const TERRAIN_VERSION = \([0-9]*\);/\1/p' "$ROOT/footsteps-web/lib/constants.ts")
if [[ $QUICK == 0 ]]; then
  for y in $(cat "$ROOT"/footsteps-web/public/pastwater/*.json | tr -d '\n ' | grep -oE '"years":\[[-0-9,]*\]' | grep -oE -- '-?[0-9]+' | sort -un); do
    magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/terrain/pastwater/earth_${y}.webp?v=${TERRAIN_V:-0}" 2>/dev/null | od -An -tx1 | tr -d ' \n') || magic=""
    if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain pastwater $y"
    else echo "WARN terrain pastwater $y missing or a cached 404 (the app falls back to the ordinary Earth image)"; fi
  done
fi
# Hover card lookups (footstep-generator/habitat_lookup.py): lossless WebP, one per
# 1,000-year step (0..102 ka BP, habitat_meta.json maxKa) and one per HYDE year.
for k in $(seq 0 $HABITAT_LAST_BP); do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/habitat/bp_${k}.webp" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   habitat bp_$k"; else echo "FAIL habitat bp_$k"; fail=1; fi
done
for y in $YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/habitat/use_${y}.webp" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   habitat use $y"; else echo "FAIL habitat use $y"; fail=1; fi
done
# Small static datasets committed under footsteps-web/public/ (no ?v=): one file each, signature only.
# WebP: "RIFF" size "WEBP" (lossless or lossy). JSON: first byte is "{" (0x7b).
for f in water/water_distance.webp sites/site_terrain.webp ice/ice_0_eurasia.webp ground/savanna-farming.webp; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE/$f" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   static $f"; else echo "FAIL static $f"; fail=1; fi
done
for f in prehistory_totals.json other_humans/bands.json languages/expansions.json names/sounds.json ground/index.json; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-0 -H 'Accept-Encoding: identity' "$BASE/$f" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "$magic" == 7b ]]; then echo "ok   static $f"; else echo "FAIL static $f"; fail=1; fi
done
exit $fail
