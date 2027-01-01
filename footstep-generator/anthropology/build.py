#!/usr/bin/env python3
"""Build the anthropology atlas the day API serves (see README.md beside this file).

    poetry run python footstep-generator/anthropology/build.py fetch   # download D-PLACE, Seshat
    poetry run python footstep-generator/anthropology/build.py         # write the atlas
    poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me
                                                                       # refresh only the head counts and land use

Inputs: data/tiles/grid/humans_{year}.webp and landuse_{year}.png (grid_image.py), or the same files as served
(`--base`), and the zips `fetch` puts in data/raw/. The people and land use get the map's corrections first
(world_corrections.py: first settlement, missing islands, regional totals, continental shares, the domesticates gate), so
the person card's way of life and head count agree with the map. Output: deploy/budgie/api/anthropology.json.gz. The deep-past section
(before 10,000 BCE) is added by deep.py, which can also be run alone on the existing file.

The steps (read, check, fill, write) are in atlas_build/; this file says which run for each command.
"""
from __future__ import annotations

import argparse
import gzip
import json
from datetime import date
from pathlib import Path

from atlas_build import check, fill, read, write  # also puts the runtime's and the generators' folders on sys.path

import world_corrections  # noqa: E402


def refresh_people(atlas: dict, images: read.Images) -> dict:
    """Replace only the head counts and land use (each cell's `hyde` rows, and `people` in the deep past) from the images,
    keeping the D-PLACE, Seshat, climate and language parts. Cells the images newly reach (islands the map fills that HYDE
    leaves empty) are added, with their analogues, ecoregion, Seshat and languages, and no deep-past entry: nobody lived
    there before the map's first rows. A cell that has gone from the images is refused: rebuild the whole atlas."""
    import deep  # noqa: PLC0415  (deep imports this module's neighbours; only needed here)
    import languages  # noqa: PLC0415
    cells = fill.hyde_cells(images)
    check.no_cell_gone(atlas["cells"], cells)
    for key, rows in cells.items():
        if key in atlas["cells"]:
            atlas["cells"][key]["hyde"] = rows
    if added := {key: rows for key, rows in cells.items() if key not in atlas["cells"]}:
        entries, societies = fill.cell_entries(added)
        atlas["cells"].update(entries)
        atlas["societies"].update(societies)
        atlas["cells"] = dict(sorted(atlas["cells"].items()))
        languages.add_to(atlas, read.RAW)  # per cell from Glottolog alone, so the cells already there come out the same
        print(f"added {len(added)} cells: {', '.join(sorted(added))}", flush=True)
    if atlas.get("deep"):
        deep.refresh_people(atlas["deep"], images.people)
    atlas["corrections"] = world_corrections.tables_digest()
    atlas["built"] = date.today().isoformat()
    return atlas


def build(images: read.Images) -> dict:
    """The HYDE, D-PLACE and Seshat parts of the atlas."""
    return write.assemble(*fill.cell_entries(fill.hyde_cells(images)))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", nargs="?", choices=["fetch", "build", "people"], default="build")
    parser.add_argument("--out", type=Path, default=write.OUT)
    parser.add_argument("--base", help="read the population and land-use images from this site (e.g. https://footsteps.willhs.me)")
    args = parser.parse_args()
    if args.command == "fetch":
        return read.fetch()
    images = read.Images(args.base)
    if args.command == "people":
        atlas = refresh_people(json.loads(gzip.decompress(args.out.read_bytes())), images)
    else:
        atlas = build(images)
        import deep  # the 100,000-11,000 BCE section; needs the habitat, prehistory and fauna data (see deep.py)
        import languages  # the ~1500 CE language baseline; needs data/raw/glottolog (languages.py fetch)
        atlas = languages.add_to(deep.add_to(atlas, images.people), read.RAW)
    write.write(atlas, args.out)


if __name__ == "__main__":
    main()
