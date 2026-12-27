"""The atlas as the day API serves it: its sources and version, and the file on disk."""
from __future__ import annotations

import gzip
import json
from datetime import date
from pathlib import Path

import atlas_record as anth
import world_corrections
from atlas_build.read import ROOT

OUT = ROOT / "deploy" / "budgie" / "api" / "anthropology.json.gz"
VERSION = 1

SOURCES = {
    anth.HYDE: {
        "what": "Population and land use (cropland, grazing, irrigation) per 5 arc-min cell, 10,000 BCE-1900.",
        "url": "https://landuse.sites.uu.nl/hyde-project/",
        "licence": "Open data; cite Klein Goldewijk et al., HYDE 3 (Utrecht University / PBL).",
    },
    anth.EA: {
        "what": "Murdock's Ethnographic Atlas, 1,291 societies, ethnographic present (mostly 1850-1950).",
        "url": "https://github.com/D-PLACE/dplace-dataset-ea",
        "licence": "CC BY-NC 4.0 (Kirby et al. 2016, D-PLACE).",
    },
    anth.TEOW: {
        "what": "Terrestrial ecoregion and biome at each D-PLACE society (Olson et al. 2001), present day.",
        "url": "https://github.com/D-PLACE/dplace-dataset-teow",
        "licence": "CC BY-NC 4.0 (D-PLACE).",
    },
    anth.SESHAT: {
        "what": "Seshat Global History Databank, Equinox 2020 release: 35 sites, polities per century.",
        "url": "https://zenodo.org/records/6629022",
        "licence": "CC BY-NC-SA 4.0 (Turchin et al., Seshat). This atlas inherits CC BY-NC-SA.",
    },
    anth.MODEL: {
        "what": "Gap-filled on first request by Claude Haiku via OpenRouter, from the real facts above.",
        "url": "",
        "licence": "Generated text; speculative.",
    },
}


def assemble(cells: dict[str, dict], societies: dict[str, dict]) -> dict:
    return {
        "version": VERSION, "built": date.today().isoformat(), "cell_deg": anth.CELL_DEG,
        "eras": anth.ERAS, "licence": "CC BY-NC-SA 4.0 (derived from the sources below)",
        "sources": SOURCES,
        "corrections": world_corrections.tables_digest(),  # the map's correction tables these counts were built with
        "societies": societies,
        "cells": cells,
    }


def write(atlas: dict, path: Path) -> None:
    cells: dict[str, dict] = atlas["cells"]
    path.write_bytes(gzip.compress(json.dumps(atlas, separators=(",", ":")).encode(), mtime=0))  # same atlas, same bytes
    print(f"{len(atlas['cells'])} land cells, {len(atlas['societies'])} societies, "
          f"{sum('seshat' in c for c in cells.values())} Seshat cells -> "
          f"{path} ({path.stat().st_size / 1e6:.2f} MB)")
