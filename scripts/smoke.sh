#!/usr/bin/env bash
# Smoke-check a deployed Footsteps: the app loads, and each grid (HYDE and modelled) and terrain image has the right file signature. Checks magic bytes, not status codes: a missing
# object once came back as HTTP 206 with an XML error body, which passed.
#   scripts/smoke.sh [--quick] [--before-deploy] [base-url]
# --quick checks one of each kind (app, day API, a grid, terrain and habitat image) plus the small static datasets: a handful
# of requests, a few seconds. The deploy workflow runs it before deciding whether to roll back the new image.
# --before-deploy is for CI on main, which must pass before this commit ships: a file committed here that the live site
# does not have yet is a warning, since this deploy is what adds it. The checks after the deploy fail on it.
set -euo pipefail
QUICK=0; BEFORE_DEPLOY=0
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --quick) QUICK=1 ;;
    --before-deploy) BEFORE_DEPLOY=1 ;;
    *) echo "FAIL setup: unknown option $1"; exit 1 ;;
  esac
  shift
done
BASE="${1:-https://footsteps.willhs.me}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
years_of() { sed -n "/$1 = \\[/,/\\];/p" "$ROOT/footsteps-web/lib/constants.ts" | grep -v '//' | grep -oE -- '-?[0-9]+'; }
YEARS=$(years_of HYDE_YEARS)
[[ -n "$YEARS" ]] || { echo "FAIL setup: no HYDE_YEARS list in footsteps-web/lib/constants.ts"; exit 1; }
# Modelled pre-HYDE people: MODELLED_YEARS in constants.ts (every 1,000 years, 100,000 to 11,000 BCE).
MODELLED_YEARS=$(seq -100000 1000 -11000)
HABITAT_LAST_BP=102
# The app's own addresses (footsteps-web/lib/dataFiles.json), each with its ?v= and {placeholders} to fill, so every check asks
# the edge for exactly what the app asks for: it keeps the bare URL, and old 404s, for a day.
address() { python3 "$ROOT/footstep-generator/data_files.py" "$1" "$2"; }
HYDE_PEOPLE=$(address hydeGrids people)
HYDE_LAND_USE=$(address hydeGrids landUse)
MODELLED_PEOPLE=$(address modelledGrids people)
ADJUSTED_PEOPLE=$(address adjustedSpread people)
TERRAIN_EARTH=$(address terrain earth)
TERRAIN_PAST_WATER=$(address terrain pastWater)
DETAIL_MANIFEST=$(address terrainDetail manifest)
DETAIL_REF=$(address terrainDetail ref)
DETAIL_TILE=$(address terrainDetail tile)
HABITAT_BIOME=$(address habitat biome)
HABITAT_LAND_USE=$(address habitat landUse)
WATER_DISTANCE=$(address water distance)
# The site images behind group placement: whole, and one land tile of each (a close view reads tiles; Europe's).
SITE_TERRAIN=$(address siteImages terrain)
SITE_TERRAIN_TILE=$(address siteImages terrainTile); SITE_TERRAIN_TILE=${SITE_TERRAIN_TILE/\{row\}_\{col\}/1_6}
WATER_TILE=$(address siteImages waterTile); WATER_TILE=${WATER_TILE/\{row\}_\{col\}/1_6}
EXPANSIONS=$(address languageExpansions table)
FAUNA_SPECIES=$(address fauna species)
FOOD=$(address food table)
EVIDENCE=$(address evidence sites)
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
# A committed file is wrong or missing on the live site: name, the bytes it answered with.
static_failed() {
  if [[ $BEFORE_DEPLOY == 1 && -z "$2" && -f "$ROOT/footsteps-web/public/$1" ]]; then
    echo "WARN static $1 is not live yet; this commit's deploy adds it"
  else echo "FAIL static $1"; fail=1; fi
}
for y in $YEARS; do
  # Read the whole response: head can cause curl SIGPIPE when Range is ignored.
  # humans_*.webp: "RIFF" size "WEBP" "VP8L" (lossless). landuse_*.png: PNG signature.
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${HYDE_PEOPLE/\{year\}/$y}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid humans $y"; else echo "FAIL grid humans $y"; fail=1; fi
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-7 -H 'Accept-Encoding: identity' "$BASE${HYDE_LAND_USE/\{year\}/$y}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "$magic" == 89504e470d0a1a0a* ]]; then echo "ok   grid landuse $y"; else echo "FAIL grid landuse $y"; fail=1; fi
done
# Modelled people: same lossless WebP as the HYDE years, read from the same /grid/ path.
for y in $MODELLED_YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${MODELLED_PEOPLE/\{year\}/$y}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid modelled $y"; else echo "FAIL grid modelled $y"; fail=1; fi
done
# Terrain (lossy WebP: "RIFF" size "WEBP" "VP8 "): every slider year plus the oldest.
for y in -100000 $YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${TERRAIN_EARTH/\{year\}/$y}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain $y"; else echo "FAIL terrain $y"; fail=1; fi
done
# Terrain colour pyramid (footstep-generator/terrain_tiles.py, published by deploy-budgie.sh): the manifest, the
# reference photo and a UK tile. The app draws the era images alone without it, and code deploys before the data is
# published, so an unpublished pyramid is a warning; once the manifest is there, every file must be what it claims.
magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-7 -H 'Accept-Encoding: identity' "$BASE$DETAIL_MANIFEST" | od -An -tx1 | tr -d ' \n') || magic=""
if [[ "$magic" == 89504e470d0a1a0a* ]]; then
  echo "ok   terrain detail manifest"
  uk=${DETAIL_TILE/\{z\}/7}; uk=${uk/\{x\}/63}; uk=${uk/\{y\}/41}
  for f in "$DETAIL_REF" "$uk"; do
    magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE$f" | od -An -tx1 | tr -d ' \n') || magic=""
    name=${f#/terrain/detail/}; name=${name%\?*}
    if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain detail $name"; else echo "FAIL terrain detail $name"; fail=1; fi
  done
else
  echo "WARN terrain detail pyramid not published (GRID_ONLY=1 scripts/deploy-budgie.sh); the app shows the era images alone"
fi
# Climate-adjusted HYDE spread (?spread=1; footstep-generator/hyde_climate_spread.py, published by deploy-budgie.sh to grid/adjusted/).
# Optional: the app falls back to HYDE's images and says so while it is unpublished, so absent is a warning; present must be a lossless WebP.
for y in -10000 -8000 -4000; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${ADJUSTED_PEOPLE/\{year\}/$y}" 2>/dev/null | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ -z "$magic" ]]; then echo "WARN grid adjusted $y not published (GRID_ONLY=1 scripts/deploy-budgie.sh); ?spread=1 shows HYDE's"
  elif [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   grid adjusted $y"
  else echo "FAIL grid adjusted $y"; fail=1; fi
done
# Past-water Earth frames (`terrain_image.py --pastwater`, on by default since 2026-11-28): every year a scenario repaints.
# On 2026-11-28 the edge kept 404s for these from before publishing (research 0020);
# a WARN, not a FAIL, because this live smoke gates CI on main and a stale edge entry would block every deploy until it expired.
if [[ $QUICK == 0 ]]; then
  for y in $(cat "$ROOT"/footsteps-web/public/pastwater/*.json | tr -d '\n ' | grep -oE '"years":\[[-0-9,]*\]' | grep -oE -- '-?[0-9]+' | sort -un); do
    magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${TERRAIN_PAST_WATER/\{year\}/$y}" 2>/dev/null | od -An -tx1 | tr -d ' \n') || magic=""
    if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   terrain pastwater $y"
    else echo "WARN terrain pastwater $y missing or a cached 404 (the app falls back to the ordinary Earth image)"; fi
  done
fi
# Hover card lookups (footstep-generator/habitat_lookup.py): lossless WebP, one per
# 1,000-year step (0..102 ka BP, habitat_meta.json maxKa) and one per HYDE year.
for k in $(seq 0 $HABITAT_LAST_BP); do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${HABITAT_BIOME/\{ka\}/$k}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   habitat bp_$k"; else echo "FAIL habitat bp_$k"; fail=1; fi
done
for y in $YEARS; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE${HABITAT_LAND_USE/\{year\}/$y}" | od -An -tx1 | tr -d ' \n') || magic=""
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:16}" == 574542505650384c ]]; then echo "ok   habitat use $y"; else echo "FAIL habitat use $y"; fail=1; fi
done
# Small static datasets committed under footsteps-web/public/: one file each, signature only.
# WebP: "RIFF" size "WEBP" (lossless or lossy). JSON: first byte is "{" (0x7b).
for f in "$WATER_DISTANCE" "$SITE_TERRAIN" "$SITE_TERRAIN_TILE" "$WATER_TILE" /ice/ice_0_eurasia.webp /ground/savanna-farming.webp; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-15 -H 'Accept-Encoding: identity' "$BASE$f" | od -An -tx1 | tr -d ' \n') || magic=""
  name=${f#/}; name=${name%\?*}
  if [[ "${magic:0:8}" == 52494646 && "${magic:16:8}" == 57454250 ]]; then echo "ok   static $name"; else static_failed "$name" "$magic"; fi
done
for f in /prehistory_totals.json /other_humans/bands.json "$EXPANSIONS" /names/sounds.json /ground/index.json; do
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-0 -H 'Accept-Encoding: identity' "$BASE$f" | od -An -tx1 | tr -d ' \n') || magic=""
  name=${f#/}; name=${name%\?*}
  if [[ "$magic" == 7b ]]; then echo "ok   static $name"; else static_failed "$name" "$magic"; fi
done
# Published by deploy-budgie.sh, each asked for at the app's address: the hover card's animals (a JSON list, "[") and food
# (JSON, "{"), and the dated sites (gzip, 1f 8b).
for f in "$FAUNA_SPECIES:5b" "$FOOD:7b" "$EVIDENCE:1f8b"; do
  want=${f##*:}; f=${f%:*}
  magic=$(curl -fsS --max-time 20 --retry 3 --retry-delay 5 -r 0-1 -H 'Accept-Encoding: identity' "$BASE$f" | od -An -tx1 | tr -d ' \n') || magic=""
  name=${f#/}; name=${name%\?*}
  if [[ "$magic" == "$want"* ]]; then echo "ok   data $name"; else echo "FAIL data $name"; fail=1; fi
done
exit $fail
