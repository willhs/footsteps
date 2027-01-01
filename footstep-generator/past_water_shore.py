"""The close-up's finer shore of a flooded lake (`past_water_places.Shore`), its own modelling: only the Basin of Mexico has one.

The 2.5′ mask is ~4.6 km a pixel, so in the close-up its edge read as straight diagonal bands, and a plane clipped to a modern DEM
left Mexico City's buildings and fill standing in the water as fragments. This samples a finer Terrarium zoom, smooths it, floods it
from the lake's seed, carves the islands as discs of their size and keeps the result within a pixel of the coarse mask. Its water is
flat at the shore's level, not clipped to the DEM. Groups still use the coarse mask.
"""

from __future__ import annotations

import hashlib
import math
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

import past_water as pw
from past_water_places import Flood, Shore

EARTH_RADIUS_KM = 6371.0


def _tile(folder: Path, zoom: int, x: int, y: int) -> np.ndarray:
    path = folder / f"z{zoom}" / f"{x}_{y}.png"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(pw.st.TILE_URL.format(z=zoom, x=x, y=y), timeout=60) as r:
            path.write_bytes(r.read())
    with Image.open(path) as im:
        a = np.asarray(im.convert("RGB")).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def shore_elevation(folder: Path, shore: Shore) -> tuple[np.ndarray, int, int]:
    """Terrarium metres sampled at the centres of the shore grid inside the shore's window, and the grid's column, row origin."""
    south, north, west, east = shore.window
    step = pw.PIXEL_DEG / shore.scale
    c0, c1 = math.floor((west + 180) / step), math.ceil((east + 180) / step)
    r0, r1 = math.floor((90 - north) / step), math.ceil((90 - south) / step)
    lon = (np.arange(c0, c1) + 0.5) * step - 180
    lat = 90 - (np.arange(r0, r1) + 0.5) * step
    n = 2**shore.zoom
    fx = (lon + 180) / 360 * n
    fy = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    tx0, tx1, ty0, ty1 = int(fx.min()), int(fx.max()), int(fy.min()), int(fy.max())
    mosaic = np.zeros((256 * (ty1 - ty0 + 1), 256 * (tx1 - tx0 + 1)))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = _tile(folder, shore.zoom, tx, ty)
    rows = ((fy - ty0) * 256).astype(int)
    cols = ((fx - tx0) * 256).astype(int)
    return mosaic[rows[:, None], cols[None, :]], c0, r0


def _box_blur(a: np.ndarray, r: int) -> np.ndarray:
    k = 2 * r + 1
    p = np.pad(a, r, mode="edge")
    c = np.vstack([np.zeros((1, p.shape[1])), p.cumsum(0)])
    a = (c[k:] - c[:-k]) / k
    c = np.hstack([np.zeros((a.shape[0], 1)), a.cumsum(1)])
    return (c[:, k:] - c[:, :-k]) / k


def shore(elev: np.ndarray, c0: int, r0: int, lake: Flood, coarse: pw.Patch, coarse_wet: np.ndarray) -> tuple[np.ndarray, float]:
    """The close-up's lake on the shore grid (bool) and its area (km2). Raises if a named lake is missed or the area leaves its range."""
    fine = lake.shore
    step = pw.PIXEL_DEG / fine.scale
    smooth = np.maximum(elev, fine.floor_m)
    for _ in range(3):
        smooth = _box_blur(smooth, fine.smooth_px)
    lat = 90 - (np.arange(r0, r0 + elev.shape[0]) + 0.5) * step
    lon = (np.arange(c0, c0 + elev.shape[1]) + 0.5) * step - 180
    at = lambda la, lo: (int((90 - la) / step) - r0, int((lo + 180) / step) - c0)  # noqa: E731
    wet = pw.connected_below(smooth, fine.level_m, at(*lake.seed))
    if wet[0].any() or wet[-1].any() or wet[:, 0].any() or wet[:, -1].any():
        raise ValueError("the shore flood reaches its window's edge")
    missed = [name for name, (la, lo) in fine.lakes.items() if not wet[at(la, lo)]]
    if missed:
        raise ValueError(f"the shore flood misses {missed}")
    # Within a pixel of the coarse mask, so the close-up never draws water where groups are placed as on dry land far from it.
    cr = (r0 + np.arange(elev.shape[0])) // fine.scale - coarse.y0
    cc = (c0 + np.arange(elev.shape[1])) // fine.scale - coarse.x0
    near = np.zeros((coarse.height + 2, coarse.width + 2), dtype=bool)
    for dy in range(3):
        for dx in range(3):
            near[dy:dy + coarse.height, dx:dx + coarse.width] |= coarse_wet
    inside = (cr[:, None] >= -1) & (cr[:, None] <= coarse.height) & (cc[None, :] >= -1) & (cc[None, :] <= coarse.width)
    wet &= inside & near[np.clip(cr + 1, 0, coarse.height + 1)[:, None], np.clip(cc + 1, 0, coarse.width + 1)[None, :]]
    km_lat = EARTH_RADIUS_KM * math.pi / 180
    for la, lo, name in lake.islands:
        d = np.hypot((lat[:, None] - la) * km_lat, (lon[None, :] - lo) * km_lat * math.cos(math.radians(la)))
        wet &= d > fine.island_km[name]
    area = float(((math.radians(step) * EARTH_RADIUS_KM) ** 2 * np.cos(np.radians(lat)))[:, None].repeat(wet.shape[1], 1)[wet].sum())
    if not fine.area_range_km2[0] <= area <= fine.area_range_km2[1]:
        raise ValueError(f"the shore lakes cover {area:.0f} km2, outside {fine.area_range_km2}")
    return wet, area


def trace(lake: Flood, tiles: Path, coarse: pw.Patch, coarse_wet: np.ndarray) -> tuple[pw.Patch, np.ndarray, float]:
    """The shore cropped to its water plus one pixel: (patch on the shore grid, uint8 0/255, area km2)."""
    elev, c0, r0 = shore_elevation(tiles, lake.shore)
    wet, area = shore(elev, c0, r0, lake, coarse, coarse_wet)
    rows, cols = np.nonzero(wet)
    top, bottom, left, right = rows.min() - 1, rows.max() + 2, cols.min() - 1, cols.max() + 2
    patch = pw.Patch(c0 + int(left), r0 + int(top), int(right - left), int(bottom - top))
    return patch, (wet[top:bottom, left:right] * 255).astype(np.uint8), area


def manifest_entry(fine: Shore, path: Path, patch: pw.Patch, area: float) -> dict:
    return {
        "file": path.name, **vars(patch), "scale": fine.scale, "m": fine.level_m,
        "grid": f"{pw.NX * fine.scale} x {pw.NY * fine.scale} world pixels of 7.5\"; x0, y0 = column, row of the patch's north-west pixel",
        "bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "red": "255 = lake, 0 = not", "area_km2": round(area),
        "rule": f"close-up only: Terrarium zoom {fine.zoom}, smoothed ~0.5 km, flooded from the seed at {fine.level_m:g} m, "
                "islands carved as discs, within a pixel of the mask; flat water at that level, not clipped to the DEM",
    }
