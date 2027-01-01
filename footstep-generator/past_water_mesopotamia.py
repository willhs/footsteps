"""The `Figure` shape: coast stages traced from a published figure's map panels (`past_water_places.MESOPOTAMIA`).

Source: Giosan, L. & Goodman, R. C. 2025, "Tidal irrigation and the rise of Sumer" (PLOS ONE 20(8): e0329084,
doi:10.1371/journal.pone.0329084), licence CC BY 4.0. The paper's data (SI tables, DOCX) are geochemistry and radiocarbon
dates, not coastlines; its coast stages exist only as Fig 6, "Sequential historical geography of coastal Mesopotamia", three
map panels on a 2-degree graticule. This traces the panels' water (blue) at 2.5', so the geometry is ours, traced from their
schematic figure: INTERPRETED, not measured, and attributed to them.

What is modelled
  * STAGES: the three panels (their dates are in the place's entry), never interpolated between them. a is "~8000 BP" on the panel and
    "7,000 years ago" in the caption; at b (~6,000 BP) the Mesopotamian Bay is open, reaching past Ur and Lagash; at c (~4,000 BP) it
    is a closed remnant and the Shatt al-Arab delta has formed.
  * WATER is the panel's blue inside the entry's region (the head of the Gulf). Elsewhere the panels show today's coast generalised,
    and the app's own sea (Terrarium heights against the year's sea level) is better there. It is SEA, not fresh: it keeps groups out
    but gives no freshwater distance. Its level is the year's sea level ("level": {"kind": "sea"}).
  * NOT MODELLED: the panels' green tidal-freshwater zones (land with channels, not open water; the rivers already count), the
    panels' river arrows, marsh, and anything between the stages.

Georeferencing: the panels are plate carree at 76.17 figure pixels per degree on both axes, fitted to the graticule tick marks
(residuals under a pixel). Black outlines and arrows are filled from the pixels round them before sampling.
"""

from __future__ import annotations

import hashlib
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

import past_water as pw
from past_water_places import Figure, Place


def fetch(shape: Figure, src: Path) -> Path:
    src.mkdir(parents=True, exist_ok=True)
    path = src / shape.file
    if not path.exists():
        urllib.request.urlretrieve(shape.url, path)
    got = hashlib.sha256(path.read_bytes()).hexdigest()
    if got != shape.sha256:
        raise ValueError(f"{shape.file}: sha256 {got}, expected {shape.sha256} (the figure changed; review it before updating the pin)")
    return path


def fit(ticks: tuple[tuple[int, int], ...]) -> tuple[float, float]:
    """(slope, intercept) of pixel = slope * degrees + intercept, least squares over the ticks."""
    px, deg = np.array(ticks, float).T
    slope, intercept = np.polyfit(deg, px, 1)
    return float(slope), float(intercept)


def classify(rgb: np.ndarray) -> np.ndarray:
    """Per figure pixel: 1 water (the panels' blue), 0 anything else, -1 unknown (black outline or arrow)."""
    r, g, b = (rgb[..., i].astype(np.int32) for i in range(3))
    water = (b > 140) & (b - r > 70) & (r < 110)
    dark = np.maximum(np.maximum(r, g), b) < 90
    return np.where(water, 1, np.where(dark, -1, 0)).astype(np.int8)


def fill_unknown(c: np.ndarray, rounds: int = 12) -> np.ndarray:
    """Unknown pixels take the majority of their known 4-neighbours, repeated until none is left (or `rounds`); leftovers are land."""
    c = c.copy()
    for _ in range(rounds):
        unknown = c < 0
        if not unknown.any():
            break
        votes = np.zeros(c.shape, np.int32)
        known = np.zeros(c.shape, np.int32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s = np.roll(c, (dy, dx), axis=(0, 1))
            votes += s == 1
            known += s >= 0
        settle = unknown & (known > 0)
        c[settle] = (votes[settle] * 2 > known[settle]).astype(np.int8)
    c[c < 0] = 0
    return c


def stage_mask(figure: np.ndarray, shape: Figure, panel: str) -> tuple[pw.Patch, np.ndarray]:
    """The panel's water inside the region on the 2.5' world grid: a pixel is water when at least half of the figure under it is."""
    sx, ix = fit(shape.ticks_x)
    sy, iy = fit([(p + shape.panel_offset_px[panel], d) for p, d in shape.ticks_y])
    south, north, west, east = shape.region
    c0, c1 = int(round((west + 180) / pw.PIXEL_DEG)), int(round((east + 180) / pw.PIXEL_DEG))
    r0, r1 = int(round((90 - north) / pw.PIXEL_DEG)), int(round((90 - south) / pw.PIXEL_DEG))
    # the figure pixels under the region, classified and filled
    fx0, fx1 = int(np.floor(sx * west + ix)), int(np.ceil(sx * east + ix)) + 1
    fy0, fy1 = int(np.floor(sy * north + iy)), int(np.ceil(sy * south + iy)) + 1
    c = fill_unknown(classify(figure[fy0 - 4:fy1 + 4, fx0 - 4:fx1 + 4]))[4:-4, 4:-4]
    out = np.zeros((r1 - r0, c1 - c0), bool)
    sub = 4  # samples per 2.5' pixel, across
    s = (np.arange(sub) + 0.5) / sub
    for j in range(r1 - r0):
        lat = 90 - (r0 + j + s) * pw.PIXEL_DEG
        ys = np.clip(np.floor(sy * lat + iy).astype(int) - fy0, 0, c.shape[0] - 1)
        for i in range(c1 - c0):
            lon = -180 + (c0 + i + s) * pw.PIXEL_DEG
            xs = np.clip(np.floor(sx * lon + ix).astype(int) - fx0, 0, c.shape[1] - 1)
            out[j, i] = c[ys][:, xs].mean() >= 0.5
    return pw.Patch(c0, r0, c1 - c0, r1 - r0), out


def trace(place: Place, src: Path) -> pw.Traced:
    shape: Figure = place.shape
    with Image.open(fetch(shape, src)) as im:
        figure = np.asarray(im.convert("RGB"))
    waters, areas = [], {}
    for panel in shape.panel_offset_px:
        patch, wet = stage_mask(figure, shape, panel)
        areas[panel] = round(pw.area_km2(patch, wet))
        waters.append(pw.Water(
            patch, (wet * 255).astype(np.uint8), tag=f"_{panel}",
            mask_facts={"red": "255 = water (the panel's blue), 0 = not", "water_pixels": int(wet.sum()), "area_km2": areas[panel]},
        ))
    south, north, west, east = shape.region
    return pw.Traced(
        waters, paint="sea",
        level={"kind": "sea", "clip_to_dem": False, "rule": "the year's global sea level, as the app's own sea"},
        facts={
            "region": {"south": south, "north": north, "west": west, "east": east, "why": shape.region_why},
            "georeference": {"ticks_x": shape.ticks_x, "ticks_y": shape.ticks_y, "panel_offset_px": shape.panel_offset_px,
                             "px_per_degree": [round(fit(shape.ticks_x)[0], 3), round(fit(shape.ticks_y)[0], 3)]},
            "area_km2": areas,
        },
        digest=lambda entries: [[vars(s.epoch) for s in place.stages], [e["mask"]["sha256"] for e in entries]],
    )
