"""Build past-water places (past_water_places.py) into public/pastwater/: the one pipeline every place goes through.

    poetry run python footstep-generator/past_water_build.py [place ...]      # none: every place

A place's shape is traced into water per stage (the flood here; outlines and figures in their own modules), and from then on every
place is written the same way: a mask, its close-up shore if it has one, the freshwater distance if it holds fresh water, and a
manifest. Per place:

  {id}[_{panel}]_mask.webp  water on the 2.5' world grid (8640 x 4320, row 0 north, column 0 180 W), cropped: red 255 = water (the
                            LGM's green and blue carry each lake's level)
  {id}_shore.webp           the close-up's finer shore
  {id}_water.webp           distance to fresh water on the HYDE 5' grid (water_distance.py's encoding), cropped to where the place's
                            water is the nearest: min(static image, distance to it)
  {id}.json                 manifest: epochs, datum, patches (window, sha256, bytes), sources, uncertainty

The real inputs are not in git: Terrarium tiles (--tiles, fetched as needed) and the pinned downloads (--src).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

import past_water as pw
import past_water_lgm
import past_water_mesopotamia
import past_water_shore
import water_distance as wd
from past_water_places import PLACES, Figure, Flood, Place, Polygons

FLAG = "?pastwater=1"
FLOOD_MARGIN = 2  # pixels of margin kept round a flooded lake in its patch
TERRAIN_PATH = "/terrain/pastwater/earth_{year}.webp (terrain_image.py --pastwater); other years use the ordinary images"
HEIGHT_SOURCE = f"AWS Terrarium elevation tiles, zoom {pw.st.ZOOM}, mean of {pw.SAMPLES} x {pw.SAMPLES} samples per 2.5' pixel (as site_terrain.py)"
STATIC_WATER_SOURCE = "footsteps-web/public/water/water_distance.webp (Natural Earth 10m v5.1.2)"


def trace_flood(place: Place, tiles: Path) -> pw.Traced:
    """The lake a level fills from a seed on the Terrarium relief."""
    lake: Flood = place.shape
    pw.fetch_window_tiles(tiles, lake.window)
    elev = pw.window_elevation(tiles, lake.window)
    patch, wet = pw.crop(pw.flood_lake(elev, lake), lake.window, FLOOD_MARGIN)
    area = round(pw.area_km2(patch, wet))
    fresh, distance_to, distance_facts = wet, "the lake's cells", {}
    if lake.fresh_south_of is not None:
        fresh = pw.south_of(patch, wet, lake.fresh_south_of)
        distance_to = f"the lake cells south of {lake.fresh_south_of} N"
        distance_facts = {"fresh_area_km2": round(pw.area_km2(patch, fresh))}
    water = pw.Water(
        patch, (wet * 255).astype(np.uint8),
        mask_facts={"red": "255 = lake, 0 = not", "lake_pixels": int(wet.sum()), **({} if place.first_format else {"area_km2": area})},
        fresh_cells=pw.lake_cells(patch, fresh), distance_facts=distance_facts,
        shore=past_water_shore.trace(lake, tiles, patch, wet) if lake.shore else None,
    )

    def digest(entries: list[dict]) -> list:
        (entry,), (stage,) = entries, place.stages
        epoch = vars(stage.epoch)
        shore = [lake.shore.level_m, entry["shore"]["sha256"]] if lake.shore else []
        return [lake.level_m, [epoch] if place.first_format else epoch, vars(patch), entry["mask"]["sha256"], *shore]

    return pw.Traced(
        [water], paint="lake", level={"kind": "plane", "m": lake.level_m, "clip_to_dem": True}, distance_to=distance_to, digest=digest,
        facts={"area_km2": area,
               **({"area_reference_km2": place.area_reference_km2} if place.area_reference_km2 else {}),
               **({"islands": [{"name": n, "lat": la, "lon": lo} for la, lo, n in lake.islands]} if lake.islands else {})},
        build={"fill_window": list(lake.window), "seed": list(lake.seed), "window_min_m": float(elev.min()), "window_max_m": float(elev.max())},
    )


def trace(place: Place, tiles: Path, src: Path) -> pw.Traced:
    if isinstance(place.shape, Polygons):
        return past_water_lgm.trace(place, src)
    if isinstance(place.shape, Figure):
        return past_water_mesopotamia.trace(place, src)
    return trace_flood(place, tiles)


def write_mask(path: Path, image: np.ndarray) -> None:
    (pw.write_rgb if image.ndim == 3 else pw.write_gray)(path, image)


def build(place: Place, out: Path = pw.OUT, *, tiles: Path = pw.TERRARIUM, src: Path = pw.SRC, baseline: Path = wd.OUT / "water_distance.webp") -> dict:
    """Write one place's files to `out` and return its manifest."""
    traced = trace(place, tiles, src)
    entries = []
    for stage, water in zip(place.stages, traced.waters, strict=True):
        stem = f"{place.id}{water.tag}"
        mask_file = out / f"{stem}_mask.webp"
        write_mask(mask_file, water.image)
        entry = {**pw.epoch_dates(stage.epoch), "state": stage.state, "water": stage.water, "paint": traced.paint, "level": traced.level,
                 "mask": {**pw.mask_meta(mask_file, water.patch), **water.mask_facts}}
        if water.shore:
            patch, image, area = water.shore
            shore_file = out / f"{stem}_shore.webp"
            pw.write_gray(shore_file, image)
            entry["shore"] = past_water_shore.manifest_entry(place.shape.shore, shore_file, patch, area)
        entry["distance"] = None
        if water.fresh_cells is not None:
            with Image.open(baseline) as im:
                static = np.asarray(im.convert("RGB"))[:, :, 0]
            patch, codes, changed = pw.distance_patch(water.fresh_cells, static)
            distance_file = out / f"{stem}_water.webp"
            pw.write_gray(distance_file, codes)
            entry["distance"] = {
                **pw.distance_meta(distance_file, patch, changed),
                "rule": f"min(static distance image, distance to {traced.distance_to}); outside the patch the static image is exact",
                **water.distance_facts,
            }
        entries.append(entry)
    manifest = manifest_for(place, traced, entries)
    (out / f"{place.id}.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=place.first_format) + "\n")
    print(f"{place.id}: " + ", ".join(f"{e[k]['file']} {e[k]['bytes']} B" for e in entries for k in ("mask", "shore", "distance") if e.get(k)))
    return manifest


def manifest_for(place: Place, traced: pw.Traced, entries: list[dict]) -> dict:
    """The manifest of a place from its entry and what was traced. The key order is that of the committed files."""
    flood = isinstance(place.shape, Flood)
    summary = {"summary": place.summary}
    sources = dict(place.sources)
    if flood:
        sources = {"height": HEIGHT_SOURCE, **sources}
    if any(e["distance"] for e in entries):
        sources["static_water"] = STATIC_WATER_SOURCE
    manifest = {
        "id": place.id,
        "version": pw.SCHEMA_VERSION,
        "label": place.label,
        "short": place.short,
        **(summary if flood else {}),
        "evidence": place.evidence,
        "flag": FLAG,
        **({"level_m": place.shape.level_m} if flood else {}),
        "datum": place.datum,
        **({} if flood else summary),
        "epochs": entries,
        **({"between_epochs": place.between_epochs} if place.between_epochs else {}),
        "outside_epochs": f"scenario inactive: the geography is unknown at that date, which is not the same as {place.unknown_is_not}; "
                          "the app draws and places as it does without the flag",
        **traced.facts,
        "digest": pw.sha256_bytes(json.dumps(traced.digest(entries)).encode())[:16],
        **({"licence": place.licence} if place.licence else {}),
        "sources": sources,
        "uncertainty": list(place.uncertainty),
        **({"build": traced.build} if traced.build else {}),
    }
    import terrain_image  # the years whose Earth picture differs under the flag (a manifest field, so the app has no second list)
    years = terrain_image.scenario_years(manifest, old_lake=place.replaces_old_lake) if place.repaints_earth else []
    manifest["terrain"] = {"years": years, "path": TERRAIN_PATH}
    return manifest


def main(argv: list[str] | None = None) -> None:
    by_id = {p.id: p for p in PLACES}
    ap = argparse.ArgumentParser(description="Build past-water places: masks, freshwater distance patches and manifests")
    ap.add_argument("places", nargs="*", metavar="place", help=f"any of {', '.join(by_id)} (default: all)")
    ap.add_argument("--tiles", type=Path, default=pw.TERRARIUM, help="where the Terrarium tiles are cached")
    ap.add_argument("--src", type=Path, default=pw.SRC, help="where the downloaded sources are cached (git-ignored)")
    ap.add_argument("--out", type=Path, default=pw.OUT)
    ap.add_argument("--baseline", type=Path, default=wd.OUT / "water_distance.webp", help="the static distance image the patches improve on")
    args = ap.parse_args(argv)
    unknown = [p for p in args.places if p not in by_id]
    if unknown:
        ap.error(f"unknown place(s): {', '.join(unknown)}")
    for name in args.places or by_id:
        build(by_id[name], args.out, tiles=args.tiles, src=args.src, baseline=args.baseline)


if __name__ == "__main__":
    sys.exit(main())
