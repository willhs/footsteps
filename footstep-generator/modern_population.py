#!/usr/bin/env python3
"""
People images after 1900, from GHS-POP R2023A (JRC), scaled to UN World Population Prospects 2024
regional totals. Research: docs/research/0021-modern-population-source.

- 1980 ... 2020 by 10, and 2025: that year's GHS-POP epoch (30 arc-seconds, summed to HYDE's 5 arc-minute
  cells), then every cell in a UN region scaled by one factor so the region matches UN WPP. GHS's own world
  total is within ~1 % of UN's, so the factors are close to 1 and the map is GHS's.
- 1950, 1960, 1970: no open gridded source reachable by script (GHS starts in 1975; HYDE 3.5's own modern
  grids sit behind a bot check). Each cell is a ROUGH blend of HYDE 1900 and GHS 1975 in log1p space, at the
  year's share of the way from 1900 to 1975, then scaled to UN. Labelled "rough" in the app.

Regions are crude lon/lat boxes for the six UN regions (region_of). Same encoding as grid_image.py, so the
app reads humans_<year>.webp unchanged. Land use and habitat use are copies of 1900's (modern farmland is
not built yet).

Usage: python footstep-generator/modern_population.py [--ghs DIR] [--grid DIR] [--habitat DIR] [YEAR ...]
  --ghs     folder of GHS_POP_E<year>_GLOBE_R2023A_4326_30ss_V1_0.zip (default data/raw/ghs-pop)
  --grid    folder holding humans_1900.webp and landuse_1900.png; output goes here (default data/tiles/grid)
  --habitat folder holding use_1900.webp (default data/tiles/habitat); skipped if absent
"""
import argparse
import shutil
import tempfile
import zipfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image

from grid_image import MAX_PEOPLE, decode, quantise

ROOT = Path(__file__).resolve().parent.parent

HYDE_LAST = 1900
GHS_FIRST = 1975  # GHS-POP R2023A epochs: 1975-2030 every 5 years
GHS_NAME = "GHS_POP_E{year}_GLOBE_R2023A_4326_30ss_V1_0"
GHS_URL = ("https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/"
           "GHS_POP_E{year}_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E{year}_GLOBE_R2023A_4326_30ss_V1_0.zip")
CELLS_PER_DEGREE = 12  # HYDE's 5 arc-minute grid
GRID_SHAPE = (180 * CELLS_PER_DEGREE, 360 * CELLS_PER_DEGREE)

REGIONS = ("africa", "asia", "europe", "latin_america", "north_america", "oceania")
# UN WPP 2024 medium variant, millions, by UN region (Europe includes all of Russia).
# 1950, 2000 and 2025 are the figures the app has shown since the slider reached 2025 (kept so the
# world total is unchanged); the others are from WPP2024_TotalPopulationBySex.csv.gz (LocIDs 903, 935,
# 908, 904, 905, 909), read 2026-11-29.
UN_TOTALS = {
    1950: {"africa": 227, "asia": 1379, "europe": 549, "latin_america": 168, "north_america": 172, "oceania": 13},
    1960: {"africa": 284, "asia": 1692, "europe": 606, "latin_america": 219, "north_america": 198, "oceania": 16},
    1970: {"africa": 366, "asia": 2138, "europe": 657, "latin_america": 286, "north_america": 229, "oceania": 19},
    1975: {"africa": 418, "asia": 2389, "europe": 677, "latin_america": 322, "north_america": 242, "oceania": 22},
    1980: {"africa": 483, "asia": 2632, "europe": 694, "latin_america": 360, "north_america": 255, "oceania": 23},
    1990: {"africa": 644, "asia": 3210, "europe": 724, "latin_america": 442, "north_america": 281, "oceania": 27},
    2000: {"africa": 819, "asia": 3741, "europe": 726, "latin_america": 523, "north_america": 312, "oceania": 31},
    2010: {"africa": 1072, "asia": 4240, "europe": 738, "latin_america": 589, "north_america": 345, "oceania": 37},
    2020: {"africa": 1381, "asia": 4688, "europe": 750, "latin_america": 647, "north_america": 378, "oceania": 44},
    2025: {"africa": 1549, "asia": 4836, "europe": 744, "latin_america": 667, "north_america": 383, "oceania": 46},
}
# The years the app shows (MODERN_YEARS in footsteps-web/lib/constants.ts). 1975 is only the blend's anchor.
YEARS = (1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2025)


@dataclass(frozen=True)
class Recipe:
    """How one modern year's map is made: a GHS epoch, or a blend from HYDE 1900 toward GHS 1975."""
    year: int

    @property
    def blended(self) -> bool:
        return self.year < GHS_FIRST

    @property
    def weight(self) -> float:
        """Share of the way from HYDE 1900 to GHS 1975 (1 for a GHS year)."""
        return min(1.0, (self.year - HYDE_LAST) / (GHS_FIRST - HYDE_LAST))


def region_of(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """Index into REGIONS per cell, from rough boxes. Good enough for regional totals."""
    r = np.full(lon.shape, REGIONS.index("asia"), dtype=np.int8)
    europe = ((lon >= -30) & (lon <= 60) & (lat >= 36)
              & ~((lon > 26) & (lat < 41.5)) & ~((lon > 45) & (lat < 47))) \
        | ((lon > 60) & (lat >= 52.5))
    r[europe] = REGIONS.index("europe")
    africa = ((lon >= -30) & (lon <= 52) & (lat < 37.5)
              & ~((lat >= 12) & (lon > 32.5 + (30 - lat) * 0.6))  # east of the Red Sea
              & ~((lat >= 29.5) & (lon > 34.2)))  # Levant
    r[africa] = REGIONS.index("africa")
    americas = lon < -30
    north = americas & ((lat >= 29) | ((lat >= 24.5) & (lon > -98) & (lon < -79)))
    r[americas] = REGIONS.index("latin_america")
    r[north] = REGIONS.index("north_america")
    oceania = (((lat < -10) & (lon >= 112)) | ((lon >= 141) & (lat < 20))
               | ((lon < -120) & (lat < 25))) & (lat > -60)
    r[oceania] = REGIONS.index("oceania")
    return r


def cell_regions(shape: tuple[int, int]) -> np.ndarray:
    rows, cols = shape
    lat = 90 - (np.arange(rows) + 0.5) * 180 / rows
    lon = -180 + (np.arange(cols) + 0.5) * 360 / cols
    return region_of(*np.meshgrid(lon, lat))


def sum_to_cells(tile: np.ndarray, lon0: float, lat0: float, step: float, out: np.ndarray) -> None:
    """Add a north-up block of people (top-left corner lon0, lat0; square pixels of `step` degrees) into
    the 5' grid `out`, each pixel going to the cell holding its centre. Pixels off the grid and
    negative (no-data) values are dropped."""
    rows, cols = tile.shape
    lat = lat0 - (np.arange(rows) + 0.5) * step
    lon = lon0 + (np.arange(cols) + 0.5) * step
    r = np.floor((90 - lat) * CELLS_PER_DEGREE).astype(np.int64)
    c = np.floor((lon + 180) * CELLS_PER_DEGREE).astype(np.int64)
    keep_r, keep_c = (r >= 0) & (r < out.shape[0]), (c >= 0) & (c < out.shape[1])
    block = tile[np.ix_(keep_r, keep_c)]
    block = np.where(block > 0, block, 0.0)
    if not block.any():
        return
    r, c = r[keep_r], c[keep_c]
    height, width = r.max() - r.min() + 1, c.max() - c.min() + 1
    local = (r - r.min())[:, None] * width + (c - c.min())[None, :]
    sums = np.bincount(local.ravel(), weights=block.ravel(), minlength=height * width)
    out[r.min():r.max() + 1, c.min():c.max() + 1] += sums.reshape(height, width)


def read_ghs_tif(path: Path) -> np.ndarray:
    """People per 5' cell from one GHS-POP 30'' WGS84 GeoTIFF, read one 256-pixel tile at a time."""
    out = np.zeros(GRID_SHAPE)
    with tifffile.TiffFile(path) as tif:
        page = tif.pages[0]
        step, _ = page.tags["ModelPixelScaleTag"].value[:2]
        lon0, lat0 = page.tags["ModelTiepointTag"].value[3:5]
        across = -(-page.imagewidth // page.tilewidth)
        for i, (data, _, shape) in enumerate(page.segments()):
            tile = data.reshape(shape[1:3])
            ty, tx = divmod(i, across)
            sum_to_cells(tile.astype(np.float64), lon0 + tx * page.tilewidth * step,
                         lat0 - ty * page.tilelength * step, step, out)
    return out


def read_ghs(folder: Path, year: int) -> np.ndarray:
    """GHS-POP people per 5' cell for an epoch, from its zip (the .tif is extracted to a temp dir)."""
    name = GHS_NAME.format(year=year)
    archive = folder / f"{name}.zip"
    if not archive.exists():
        raise FileNotFoundError(f"{archive} missing; download {GHS_URL.format(year=year)}")
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(archive) as z:
        z.extract(f"{name}.tif", tmp)
        return read_ghs_tif(Path(tmp) / f"{name}.tif")


def blend(hyde_1900: np.ndarray, ghs_1975: np.ndarray, weight: float) -> np.ndarray:
    """Per-cell geometric path from 1900 to 1975 in log1p space: growth goes where it went by 1975."""
    return np.expm1((1 - weight) * np.log1p(hyde_1900) + weight * np.log1p(ghs_1975))


def scale_to_un(people: np.ndarray, regions: np.ndarray, year: int) -> tuple[np.ndarray, np.ndarray]:
    """Scale every cell of a region by one factor so the region sums to UN WPP. Returns (people, factors)."""
    totals = np.bincount(regions.ravel(), weights=people.ravel(), minlength=len(REGIONS))
    factors = np.array([UN_TOTALS[year][k] * 1e6 / totals[i] for i, k in enumerate(REGIONS)])
    return people * factors[regions], factors


def encode(people: np.ndarray, out: Path) -> None:
    q = quantise(np.minimum(people, MAX_PEOPLE))
    rgb = np.zeros((*q.shape, 3), dtype=np.uint8)
    rgb[..., 0] = q >> 8
    rgb[..., 1] = q & 0xFF
    Image.fromarray(rgb, "RGB").save(out, lossless=True, quality=100, method=6)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ghs", type=Path, default=ROOT / "data" / "raw" / "ghs-pop")
    ap.add_argument("--grid", type=Path, default=ROOT / "data" / "tiles" / "grid")
    ap.add_argument("--habitat", type=Path, default=ROOT / "data" / "tiles" / "habitat")
    ap.add_argument("years", type=int, nargs="*", default=list(YEARS))
    args = ap.parse_args()

    regions = cell_regions(GRID_SHAPE)
    hyde_1900 = decode(args.grid / "humans_1900.webp")
    ghs_1975 = None

    for year in args.years:
        recipe = Recipe(year)
        if recipe.blended:
            if ghs_1975 is None:
                ghs_1975, _ = scale_to_un(read_ghs(args.ghs, GHS_FIRST), regions, GHS_FIRST)
            source = blend(hyde_1900, ghs_1975, recipe.weight)
        else:
            source = read_ghs(args.ghs, year)
        people, factors = scale_to_un(source, regions, year)
        clipped = int((people > MAX_PEOPLE).sum())
        out = args.grid / f"humans_{year}.webp"
        encode(people, out)
        total = decode(out).sum()
        print(f"{year} ({'blend' if recipe.blended else 'GHS'}): {total / 1e6:,.0f} M people, "
              f"x{np.round(factors, 3).tolist()}, max cell {people.max():,.0f}, {clipped} cells clipped, "
              f"{out.stat().st_size / 1e6:.2f} MB -> {out.name}", flush=True)
        landuse = args.grid / "landuse_1900.png"
        if landuse.exists():
            shutil.copyfile(landuse, args.grid / f"landuse_{year}.png")
        use = args.habitat / "use_1900.webp"
        if use.exists():
            shutil.copyfile(use, args.habitat / f"use_{year}.webp")


if __name__ == "__main__":
    main()
