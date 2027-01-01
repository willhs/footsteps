"""What every past-water place shares: the grids, the flood, the files, and the readers every consumer uses.

The places are data entries in past_water_places.py; past_water_build.py writes them to `footsteps-web/public/pastwater/`. The terrain
paint (`terrain_image.py --pastwater`), the wet exclusion that keeps groups out of the water and the freshwater distance
(`siteRanking.ts`) and the close-up water (`lib/worldAt.ts`) all read those files. See docs/ops/past-water.md.

A place (a "scenario" in the app) is a manifest grouping dated epochs with its sources, licence and uncertainty. The EPOCH is the unit
every consumer reads: an id unique across places (so one cached byte names it), a mask patch on the 2.5' world grid, an optional
freshwater-distance patch on the HYDE 5' grid, and the rule for the level its water stands at. Outside its epochs a place is INACTIVE:
the geography is unknown, which is not the same as dry.
"""

from __future__ import annotations

import hashlib
import json
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image

import site_terrain as st
import water_distance as wd
from past_water_places import BP_ZERO, MEGA_CHAD, PLACES, Epoch, Flood

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "footsteps-web" / "public" / "pastwater"
SRC = ROOT / "data" / "pastwater_src"  # downloaded sources (git-ignored)
TERRARIUM = Path(st.TERRARIUM)
NAME = MEGA_CHAD.id  # the first place: terrain_image.py and past_water_check.py single it out
SCENARIOS = tuple(p.id for p in PLACES)
SCHEMA_VERSION = 2
SAMPLES = st.SAMPLES

NX, NY = st.NX, st.NY  # the 2.5' world grid
PIXEL_DEG = st.PIXEL_DEG
CELL = 2  # 2.5' pixels per HYDE 5' cell, across
LEVEL_OFFSET = 32768  # a "pixel" level mask carries metres as green * 256 + blue - LEVEL_OFFSET (whole metres)


# --- the relief and the flood -----------------------------------------------------------------------------------------

def window_pixels(window: tuple[float, float, float, float]) -> tuple[int, int, int, int]:
    """A (south, north, west, east) box as (row0, row1, col0, col1) on the 2.5' world grid."""
    south, north, west, east = window
    return int((90 - north) / PIXEL_DEG), int((90 - south) / PIXEL_DEG), int((west + 180) / PIXEL_DEG), int((east + 180) / PIXEL_DEG)


def fetch_window_tiles(folder: Path, window: tuple[float, float, float, float]) -> None:
    """Only the zoom-6 Terrarium tiles a window needs, into `folder`. Idempotent."""
    south, north, west, east = window
    xs = range(int((west + 180) / 360 * st.TILES), int((east + 180) / 360 * st.TILES) + 1)
    top, bottom = st.mercator_row(np.array([north, south]))
    ys = range(int(top / 256), int(bottom / 256) + 1)
    folder.mkdir(parents=True, exist_ok=True)
    for y in ys:
        for x in xs:
            st._get_tile((x, y, folder))


def window_elevation(folder: Path, window: tuple[float, float, float, float]) -> np.ndarray:
    """Terrarium metres on the 2.5' grid inside a window: the mean of SAMPLES x SAMPLES zoom-6 pixels per output pixel, the same
    resampling as `site_terrain.resample`. Shape is (rows, cols) of `window_pixels(window)`."""
    r0, r1, c0, c1 = window_pixels(window)
    s = (np.arange(SAMPLES) + 0.5) / SAMPLES
    col_f = ((np.arange(c0, c1)[:, None] + s[None, :]) / NX).ravel() * st.MOSAIC
    cols = np.minimum(col_f.astype(np.int64), st.MOSAIC - 1)
    tile_rows = np.minimum(st.mercator_row(np.array([90 - r0 * PIXEL_DEG, 90 - r1 * PIXEL_DEG])).astype(np.int64), st.MOSAIC - 1)
    y0, y1 = int(tile_rows[0] // 256), int(tile_rows[1] // 256)
    x0, x1 = int(cols.min() // 256), int(cols.max() // 256)
    z = np.empty(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), dtype=np.int16)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            with Image.open(folder / f"{st.ZOOM}_{x}_{y}.png") as im:
                a = np.asarray(im.convert("RGB")).astype(np.float32)
            z[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = np.rint(a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768)
    elev = np.empty((r1 - r0, c1 - c0), dtype=np.float32)
    for j in range(r1 - r0):
        lat = 90 - (r0 + j + s) * PIXEL_DEG
        rows = np.minimum(st.mercator_row(lat).astype(np.int64), st.MOSAIC - 1) - y0 * 256
        e = z[rows][:, cols - x0 * 256].astype(np.float32).reshape(SAMPLES, c1 - c0, SAMPLES)
        elev[j] = e.mean(axis=(0, 2))
    return elev


def connected_below(elev: np.ndarray, level: float, seed: tuple[int, int]) -> np.ndarray:
    """Pixels at or below `level` joined to `seed` by a 4-connected path of such pixels (the basin's own floor, not every dip)."""
    below = elev <= level
    sr, sc = seed
    if not below[sr, sc]:
        raise ValueError(f"the seed is {elev[sr, sc]:.0f} m, above the {level:.0f} m level")
    seen = np.zeros(below.shape, dtype=bool)
    seen[sr, sc] = True
    queue = deque([(sr, sc)])
    rows, cols = below.shape
    while queue:
        r, c = queue.popleft()
        for rr, cc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= rr < rows and 0 <= cc < cols and below[rr, cc] and not seen[rr, cc]:
                seen[rr, cc] = True
                queue.append((rr, cc))
    return seen


def flood_lake(elev: np.ndarray, lake: Flood) -> np.ndarray:
    """A flooded place's water inside its window (bool), islands carved out. Raises if the flood reaches the window's edge (it would
    have leaked) or the area leaves the entry's range."""
    r0, _, c0, _ = window_pixels(lake.window)
    pixel = lambda lat, lon: (int((90 - lat) / PIXEL_DEG) - r0, int((lon + 180) / PIXEL_DEG) - c0)  # noqa: E731
    wet = connected_below(elev, lake.level_m, pixel(*lake.seed))
    if wet[0].any() or wet[-1].any() or wet[:, 0].any() or wet[:, -1].any():
        raise ValueError("the flood reaches the fill window's edge: the lake leaked out of its basin")
    for lat, lon, _name in lake.islands:
        wet[pixel(lat, lon)] = False
    if lake.area_range_km2:
        area = float(pixel_area_km2(np.nonzero(wet)[0] + r0).sum())
        if not lake.area_range_km2[0] <= area <= lake.area_range_km2[1]:
            raise ValueError(f"the lake covers {area:.0f} km2, outside {lake.area_range_km2}")
    return wet


# --- patches ----------------------------------------------------------------------------------------------------------

@dataclass(frozen=True)
class Patch:
    """A rectangle of a grid: `x0`, `y0` = column and row of its north-west pixel in the full grid, then its size."""
    x0: int
    y0: int
    width: int
    height: int


def crop(wet: np.ndarray, window: tuple[float, float, float, float], margin: int) -> tuple[Patch, np.ndarray]:
    """Water found inside a window cropped to its bounding box plus `margin` pixels, in 2.5' world coordinates: (patch, bool)."""
    r0, _, c0, _ = window_pixels(window)
    rows, cols = np.nonzero(wet)
    top, bottom = rows.min() - margin, rows.max() + margin + 1
    left, right = cols.min() - margin, cols.max() + margin + 1
    return Patch(c0 + int(left), r0 + int(top), int(right - left), int(bottom - top)), wet[top:bottom, left:right]


def pixel_area_km2(row: np.ndarray) -> np.ndarray:
    """Area (km2) of a 2.5' pixel in each world row index `row`."""
    lat = np.radians(90 - (row + 0.5) * PIXEL_DEG)
    return (np.radians(PIXEL_DEG) * wd.EARTH_RADIUS_M / 1000) ** 2 * np.cos(lat)


def area_km2(patch: Patch, wet: np.ndarray) -> float:
    """Area of a mask patch's wet pixels."""
    return float(pixel_area_km2(np.nonzero(wet)[0] + patch.y0).sum())


def south_of(patch: Patch, wet: np.ndarray, latitude: float) -> np.ndarray:
    """A mask's pixels whose centre is south of a latitude."""
    lat = 90 - (patch.y0 + np.arange(patch.height) + 0.5) * PIXEL_DEG
    return wet & (lat < latitude)[:, None]


def place_on_world(patch: Patch, values: np.ndarray, width: int = NX, height: int = NY) -> np.ndarray:
    """The patch's values dropped onto an otherwise-zero world grid of (height, width)."""
    out = np.zeros((height, width), dtype=values.dtype)
    out[patch.y0:patch.y0 + patch.height, patch.x0:patch.x0 + patch.width] = values
    return out


def read_gray(path: Path) -> np.ndarray:
    """Red channel of a patch image, as the browser reads it."""
    with Image.open(path) as im:
        return np.asarray(im.convert("RGB"))[:, :, 0].copy()


def write_gray(path: Path, values: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.repeat(values[:, :, None], 3, axis=2)).save(path, lossless=True, quality=100, method=6)


def write_rgb(path: Path, rgb: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb.astype(np.uint8)).save(path, lossless=True, quality=100, method=6)


# --- what a shape's tracer hands the build ------------------------------------------------------------------------------

@dataclass(frozen=True)
class Water:
    """One stage's water, traced on the 2.5' world grid."""
    patch: Patch
    image: np.ndarray  # the mask as written: uint8, grey 0/255, or RGB when green and blue carry levels
    mask_facts: dict  # what the manifest says of the mask beyond its file
    fresh_cells: np.ndarray | None = None  # HYDE 5' cells holding its fresh water (bool); None: it adds none
    distance_facts: dict = field(default_factory=dict)
    shore: tuple[Patch, np.ndarray, float] | None = None  # the close-up's finer shore: patch, image, area km2
    tag: str = ""  # tells the files of a place with several stages apart


@dataclass(frozen=True)
class Traced:
    """A place's shape, traced."""
    waters: list[Water]  # one per stage, in the entry's order
    paint: str  # "lake" or "sea"
    level: dict  # where the water stands, for the close-up
    facts: dict  # manifest fields measured from the water
    digest: Callable[[list[dict]], list]  # from the finished epoch entries: what the manifest's digest is taken over
    distance_to: str = ""  # in words, what the freshwater distance is measured to
    build: dict | None = None  # settings and readings worth keeping beside the output


# --- the written places: manifests, epochs, patches ---------------------------------------------------------------------

def mask_meta(path: Path, patch: Patch) -> dict:
    """The manifest entry of a mask patch file (2.5' world grid)."""
    return {
        "file": path.name, **vars(patch), "grid": f"{NX} x {NY} world pixels of {PIXEL_DEG * 60:g}'; x0, y0 = column, row of the patch's "
        "north-west pixel (row 0 north, column 0 180 W)", "bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
    }


def distance_meta(path: Path, patch: Patch, changed: int) -> dict:
    """The manifest entry of a freshwater-distance patch file (HYDE 5' grid, water_distance.py's encoding)."""
    return {
        "file": path.name, **vars(patch), "grid": f"{NX // CELL} x {NY // CELL} HYDE 5' cells; x0, y0 = column, row of the patch's north-west cell",
        "encoding": "water_distance.json: metres = max_metres * (code / 255) ** 2, code 0 = water in the cell",
        "bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "cells_changed": changed,
    }


def epoch_dates(e: Epoch) -> dict:
    return {"id": e.id, "name": e.name, "from_bp": e.from_bp, "to_bp": e.to_bp, "from_year": e.from_year, "to_year": e.to_year}


def load_manifest(name: str, out: Path = OUT) -> dict:
    return json.loads((out / f"{name}.json").read_text())


def manifests(out: Path = OUT) -> list[dict]:
    """Every place's manifest, in SCENARIOS order."""
    return [load_manifest(name, out) for name in SCENARIOS]


def active_epochs(year: float, out: Path = OUT) -> list[tuple[dict, dict]]:
    """(manifest, epoch) of every place's epoch holding at a calendar year (both ends inclusive). Empty: no place says anything."""
    return [(m, e) for m in manifests(out) for e in m["epochs"] if e["from_year"] <= year <= e["to_year"]]


def load_mask(epoch: dict, out: Path = OUT) -> tuple[Patch, np.ndarray, np.ndarray | None]:
    """An epoch's mask: (patch, bool wet, metres of its water level per pixel or None when the level is not per pixel)."""
    p = epoch["mask"]
    patch = Patch(p["x0"], p["y0"], p["width"], p["height"])
    with Image.open(out / p["file"]) as im:
        rgb = np.asarray(im.convert("RGB")).astype(np.int32)
    wet = rgb[:, :, 0] > 127
    level = (rgb[:, :, 1] * 256 + rgb[:, :, 2] - LEVEL_OFFSET).astype(np.float32) if epoch["level"]["kind"] == "pixel" else None
    return patch, wet, level


def load_lake(out: Path = OUT) -> tuple[Patch, np.ndarray, dict]:
    """The committed Mega-Chad mask: (patch, bool mask of the patch, manifest)."""
    manifest = load_manifest(NAME, out)
    patch, wet, _ = load_mask(manifest["epochs"][0], out)
    return patch, wet, manifest


def load_distance(epoch: dict, out: Path = OUT) -> tuple[Patch, np.ndarray] | None:
    """An epoch's freshwater-distance patch (patch, codes), or None when the epoch adds no fresh water."""
    d = epoch.get("distance")
    if not d:
        return None
    return Patch(d["x0"], d["y0"], d["width"], d["height"]), read_gray(out / d["file"])


def epoch_region(epoch: dict) -> tuple[int, int, int, int]:
    """(row0, row1, col0, col1) on the HYDE 5' grid that an epoch can change: its patches (not the ranker's extra reach)."""
    m = epoch["mask"]
    boxes = [(m["y0"] // CELL, -(-(m["y0"] + m["height"]) // CELL), m["x0"] // CELL, -(-(m["x0"] + m["width"]) // CELL))]
    d = epoch.get("distance")
    if d:
        boxes.append((d["y0"], d["y0"] + d["height"], d["x0"], d["x0"] + d["width"]))
    return min(b[0] for b in boxes), max(b[1] for b in boxes), min(b[2] for b in boxes), max(b[3] for b in boxes)


# --- fresh water distance ---------------------------------------------------------------------------------------------

def lake_cells(patch: Patch, mask: np.ndarray) -> np.ndarray:
    """The HYDE 5' cells (2160 x 4320) that hold any lake: a cell with any of its 2 x 2 pixels wet is water (distance code 0)."""
    world = place_on_world(patch, mask.astype(np.uint8)).astype(bool)
    return world.reshape(NY // CELL, CELL, NX // CELL, CELL).any(axis=(1, 3))


def distance_patch(cells: np.ndarray, baseline: np.ndarray) -> tuple[Patch, np.ndarray, int]:
    """The distance image where the new water is the nearest fresh water: min(static code, code of the distance to it) over the box
    of cells that change (plus one cell round it). `cells` are its 5' cells; `baseline` the static image's codes (2160 x 4320).
    Returns (patch, codes, cells changed). Cells outside the patch are exactly the static image's."""
    lake_codes = wd.quantise(wd.distance_metres(cells))
    new = np.minimum(baseline, lake_codes)
    changed = new != baseline
    rows, cols = np.nonzero(changed)
    r0, r1 = max(0, rows.min() - 1), min(new.shape[0], rows.max() + 2)
    c0, c1 = max(0, cols.min() - 1), min(new.shape[1], cols.max() + 2)
    return Patch(int(c0), int(r0), int(c1 - c0), int(r1 - r0)), new[r0:r1, c0:c1].astype(np.uint8), int(changed.sum())


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
