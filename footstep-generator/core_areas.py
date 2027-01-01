#!/usr/bin/env python3
"""Bake the ice age core areas of western and central Europe -> footsteps-web/lib/coreAreas.json (committed).

Archaeologists at the University of Cologne (CRC 806) outlined, period by period, the areas that hold most of the known
sites. The map gathers the forager model's people into them (coreAreas.ts, docs/ops/core-areas.md). This script reads the
published outlines, rasterises them on a 10' grid with a soft edge, and writes them with their dates.

The Aurignacian has a published total core area and a site list but no outlines, so its areas are derived: the densest
part of the smoothed sites, as large as the published total. `--check` applies the same method to the glacial maximum,
which has both, and prints how much of the published area it recovers.

Needs `xlrd` beside the Poetry environment (the site lists are .xls): poetry run pip install xlrd
Usage: poetry run python footstep-generator/core_areas.py [--raw DIR] [--check]
"""
from __future__ import annotations

import argparse
import json
import re
import urllib.request
from itertools import groupby
from pathlib import Path

import geopandas
import numpy as np
import pandas
import shapely

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "crc806"
OUT = ROOT / "footsteps-web" / "lib" / "coreAreas.json"
BASE = "https://crc806db.uni-koeln.de/data/E/E1"

# The grid: 10' cells, row 0 = north. South of 36 N is Africa, which the study does not cover.
WEST, EAST, SOUTH, NORTH, PER_DEG = -14, 34, 36, 60, 6
KM_PER_DEG = 111.2
LEVELS = 15  # weights are stored as 0..LEVELS: '.' is 0, 'A' is 1
EDGE_KM = 12  # softens an outline over about one cell (choice)
REGION_TAPER_KM = 150  # outside the studied area the gathering fades out over this distance (choice)

# Share of a region's people in its core areas: 85% of the glacial maximum sites in the comparison area lie in the
# published areas (research 0034); Klein et al. 2021 (doi:10.1016/j.quaint.2020.07.046) report 310 of 358 (87%).
PEOPLE_IN_CORES = 0.85

AURIGNACIAN_CORE_KM2 = 107_188  # Schmidt et al. 2021, table 3
SITE_KERNEL_KM = 30  # recovers most of the published glacial maximum area, of 15-40 km tried (--check)

STUDY_AREA = "33_GraP1.zip!31_GraP1/E1_Europa_TAC_2300000_region.shp"
PROTOCOL = "Schmidt et al. 2021, Phil Trans R Soc B 376:20190714 (doi:10.1098/rstb.2019.0714)"
AURIGNACIAN_SITES = ("CRC806_E1_EUP_Sites_Database_20170721%20%284%29.xls", "Long", "Lat")
LGM_SITES = ("CRC806_E1_LGM_Sites_Database_20150313.xls", "longitude", "latitude")

# `hold`: years BP over which the period's areas apply alone; between two holds they cross-fade. Neighbouring periods hold
# for their middle half. Nothing is published for 20-14 ka, so the glacial maximum fades straight into the next.
PERIODS = [
    {"id": "aurignacian", "name": "Aurignacian", "bp": [42_000, 33_000], "hold": [42_000, 35_250], "outlines": None},
    {"id": "gravettian_1", "name": "Gravettian, first phase", "bp": [33_000, 29_000], "hold": [32_000, 30_000],
     "outlines": "33_GraP1.zip!31_GraP1/P1_W_Agg_ISO_41_u_44km_region.shp"},
    {"id": "gravettian_2", "name": "Gravettian, second phase", "bp": [29_000, 25_000], "hold": [28_000, 26_000],
     "outlines": "9_GraP2%20%283%29.zip!27_GraP2/P2_W_Agg_ISO_33-und-50km_region.shp"},
    {"id": "glacial_maximum", "name": "Last Glacial Maximum", "bp": [25_000, 20_000], "hold": [23_750, 20_000],
     "outlines": "5_LGM.zip!23-5_LGM/LGM_iso_43_kor_region.shp"},
    {"id": "late_glacial_warm", "name": "Late glacial warming (GI-1c-a)", "bp": [14_000, 12_700], "hold": [14_000, 13_000],
     "outlines": "14_GI-1c-a.zip!14_GI-1c-a/GI1_max_ODI_SW40km_CE27km_NE43km_region.shp"},
    {"id": "younger_dryas", "name": "Last cold snap (GS-1)", "bp": [12_700, 11_700], "hold": [12_450, 11_700],
     "outlines": "12-7_GS-1.zip!12-7_GS-1/GS1_max_ODI_SW47km_CE26km_NE30km_region.shp"},
]


def fetch(name: str, raw: Path) -> Path:
    path = raw / name
    if not path.exists():
        raw.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f"{BASE}/{name}", headers={"User-Agent": "footsteps-data-build"})
        with urllib.request.urlopen(request, timeout=120) as response:
            path.write_bytes(response.read())
    return path


# --- the grid ---------------------------------------------------------------------------------------------------------

def centres() -> tuple[np.ndarray, np.ndarray]:
    """(lon, lat) of every cell's centre, as two (rows, columns) grids."""
    lon = WEST + (np.arange((EAST - WEST) * PER_DEG) + 0.5) / PER_DEG
    lat = NORTH - (np.arange((NORTH - SOUTH) * PER_DEG) + 0.5) / PER_DEG
    return np.meshgrid(lon, lat)


def cell_km() -> tuple[float, np.ndarray]:
    """Height of a cell, and the width of the cells of each row, in km."""
    _, lat = centres()
    height = KM_PER_DEG / PER_DEG
    return height, height * np.cos(np.radians(lat[:, 0]))


def blur(grid: np.ndarray, km: float) -> np.ndarray:
    """Gaussian of width `km` on the sphere's local distances: along columns, then along each row at its own width."""
    height, widths = cell_km()

    def kernel(n: int, step: float) -> np.ndarray:
        gaps = (np.arange(n)[:, None] - np.arange(n)[None, :]) * step
        weights = np.exp(-0.5 * (gaps / km) ** 2)
        return weights / weights.sum(axis=1, keepdims=True)

    down = kernel(grid.shape[0], height) @ grid
    return np.stack([kernel(grid.shape[1], width) @ row for row, width in zip(down, widths)])


def inside(outlines: geopandas.GeoSeries) -> np.ndarray:
    lon, lat = centres()
    return shapely.contains_xy(shapely.make_valid(outlines.to_crs(4326).union_all()), lon, lat)


def read_outlines(source: str, raw: Path) -> geopandas.GeoSeries:
    archive, member = source.split("!")
    return geopandas.read_file(f"zip://{fetch(archive, raw)}!{member}").geometry


def km_outside(mask: np.ndarray) -> np.ndarray:
    """Distance of every cell from the nearest cell in `mask`, km (0 inside)."""
    height, _ = cell_km()
    lon, lat = centres()
    rows, cols = np.nonzero(mask)
    out = np.empty(mask.shape)
    for r in range(mask.shape[0]):
        width = KM_PER_DEG * np.cos(np.radians((lat[r, 0] + lat[rows, 0]) / 2))
        across = (lon[r][:, None] - lon[0, cols][None, :]) * width
        out[r] = np.sqrt(across**2 + (((rows - r) * height) ** 2)[None, :]).min(axis=1)
    return out


# --- areas from sites --------------------------------------------------------------------------------------------------

def areas_from_sites(sites: tuple[str, str, str], km2: float, study: np.ndarray, raw: Path) -> np.ndarray:
    """The part of the study area with the densest sites, `km2` large: one count per site, smoothed over SITE_KERNEL_KM."""
    name, lon_column, lat_column = sites
    table = pandas.read_excel(fetch(name, raw))
    lon, lat = (pandas.to_numeric(table[column], errors="coerce") for column in (lon_column, lat_column))
    kept = lon.between(WEST, EAST, inclusive="left") & lat.between(SOUTH, NORTH, inclusive="right")
    count = np.zeros(study.shape)
    rows, cols = ((NORTH - lat[kept]) * PER_DEG).astype(int), ((lon[kept] - WEST) * PER_DEG).astype(int)
    np.add.at(count, (np.minimum(rows, study.shape[0] - 1), cols), 1)
    density = np.where(study, blur(count, SITE_KERNEL_KM), 0)
    height, widths = cell_km()
    area = np.broadcast_to((height * widths)[:, None], study.shape)
    densest = np.argsort(-density, axis=None)
    chosen = np.zeros(study.size, dtype=bool)
    chosen[densest[:np.searchsorted(np.cumsum(area.ravel()[densest]), km2)]] = True
    return chosen.reshape(study.shape)


def check(raw: Path) -> None:
    study = inside(read_outlines(STUDY_AREA, raw))
    published = inside(read_outlines(next(p for p in PERIODS if p["id"] == "glacial_maximum")["outlines"], raw)) & study
    height, widths = cell_km()
    area = np.broadcast_to((height * widths)[:, None], study.shape)
    derived = areas_from_sites(LGM_SITES, area[published].sum(), study, raw)
    print(f"glacial maximum: areas derived from the sites cover {area[derived & published].sum() / area[published].sum():.0%} of the published ones")


# --- output -----------------------------------------------------------------------------------------------------------

def encode(weights: np.ndarray) -> list[str]:
    """Rows from the north, run-length encoded like domesticatesGate.json: a count, then '.' for 0 or a letter for 1..LEVELS."""
    levels = np.rint(np.clip(weights, 0, 1) * LEVELS).astype(int)
    letter = lambda level: "." if level == 0 else chr(ord("A") + level - 1)  # noqa: E731
    return ["".join(f"{len(list(run))}{letter(level)}" for level, run in groupby(row.tolist())) for row in levels]


def decode(rows: list[str]) -> np.ndarray:
    """`encode` back to weights 0..1."""
    return np.array([[(0 if ch == "." else ord(ch) - ord("A") + 1) / LEVELS
                      for count, ch in re.findall(r"(\d+)([.A-Z])", row) for _ in range(int(count))] for row in rows])


def build(raw: Path) -> dict:
    study = inside(read_outlines(STUDY_AREA, raw))
    masks = {p["id"]: inside(read_outlines(p["outlines"], raw)) if p["outlines"]
             else areas_from_sites(AURIGNACIAN_SITES, AURIGNACIAN_CORE_KM2, study, raw) for p in PERIODS}
    covered = np.logical_or.reduce([study, *masks.values()])
    return {
        "note": "Generated by footstep-generator/core_areas.py. Do not edit by hand.",
        "source": f"University of Cologne, CRC 806 core areas and site lists (CC BY); method: {PROTOCOL}",
        "url": "https://crc806db.uni-koeln.de/",
        "people_in_cores": PEOPLE_IN_CORES,
        "grid": {"west": WEST, "north": NORTH, "per_deg": PER_DEG, "width": study.shape[1], "height": study.shape[0], "levels": LEVELS},
        "region": encode(1 - km_outside(covered) / REGION_TAPER_KM),
        "periods": [{"id": p["id"], "name": p["name"], "bp": p["bp"], "hold": p["hold"], "derived_from_sites": p["outlines"] is None,
                     "areas": encode(blur(masks[p["id"]].astype(float), EDGE_KM))} for p in PERIODS],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=(__doc__ or "").strip().splitlines()[0])
    parser.add_argument("--raw", type=Path, default=RAW)
    parser.add_argument("--check", action="store_true", help="score the derived-areas method on the glacial maximum")
    args = parser.parse_args()
    if args.check:
        check(args.raw)
        return
    OUT.write_text(json.dumps(build(args.raw), indent=1) + "\n")
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
