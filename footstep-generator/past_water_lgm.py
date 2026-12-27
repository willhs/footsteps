"""The `Polygons` shape: published lake outlines and river lines (the European Last Glacial Maximum, `past_water_places.LGM_EUROPE`).

Source: Verheul, Zickel, Becker & Willmes 2015, "LGM major inland waters of Europe - GIS dataset", CRC806-Database,
doi:10.5880/SFB806.14: two zipped shapefiles in WGS84, compiled from published maps (Ehlers et al. 2011, Harrison et al. 1991,
Toucanne et al. 2010, Grosswald 1980, Orombelli et al. 2004, Torfstein et al. 2013 and others), with gaps in river courses filled by
GEBCO flow routing.

What is modelled
  * LAKES are wet: every 2.5' pixel whose centre is inside a lake polygon. Polygons smaller than a pixel (most of the Alpine ones)
    vanish; the manifest counts them. Their water stands at one level per polygon: the median ETOPO1 height of its shore pixels (the
    polygon's own pixels beside a dry one), carried per pixel in the mask's green and blue. An estimate, not a dated shoreline.
  * FRESH WATER: rivers and every lake the entry does not name as not fresh, assumed; they give the freshwater distance. Rivers are
    never wet: a line is not a 4.6 km pixel.
  * NOT IN THE DATA: the Black Sea (no polygon), modern lakes and rivers that were under ice or did not exist (they are kept: Natural
    Earth water is never removed), ice sheets themselves.
"""

from __future__ import annotations

import hashlib
import urllib.request
from pathlib import Path

import numpy as np

import past_water as pw
import water_distance as wd
from past_water_places import Place, Polygons

ETOPO = pw.ROOT / "data" / "raw" / "etopo" / "etopo_4min.nc"
MARGIN = 2  # pixels kept round the lakes in their patch
LISTED_PIXELS = 400  # the manifest lists every named lake and the unnamed ones larger than this


def fetch(shape: Polygons, src: Path) -> dict[str, Path]:
    """The zips in `src` (downloaded once), each checked against its pinned sha256."""
    src.mkdir(parents=True, exist_ok=True)
    paths = {}
    for name, sha in shape.files.items():
        path = src / name
        if not path.exists():
            urllib.request.urlretrieve(shape.base_url + name, path)
        got = hashlib.sha256(path.read_bytes()).hexdigest()
        if got != sha:
            raise ValueError(f"{name}: sha256 {got}, expected {sha} (the source changed; review it before updating the pin)")
        paths[name] = path
    return paths


def read(paths: dict[str, Path]):
    import geopandas as gpd
    lakes = gpd.read_file(f"zip://{paths['LGM_Lakes.zip']}!LGM_Lakes.shp")
    rivers = gpd.read_file(f"zip://{paths['LGM_River.zip']}!LGM_River.shp")
    return lakes, rivers


def lake_labels(lakes) -> tuple[pw.Patch, np.ndarray]:
    """Each 2.5' pixel's lake (index + 1 in the shapefile; later polygons win where two overlap), 0 = none, cropped to the lakes' box."""
    import shapely
    west, south, east, north = lakes.total_bounds
    c0, c1 = int((west + 180) / pw.PIXEL_DEG) - MARGIN, int((east + 180) / pw.PIXEL_DEG) + MARGIN + 1
    r0, r1 = int((90 - north) / pw.PIXEL_DEG) - MARGIN, int((90 - south) / pw.PIXEL_DEG) + MARGIN + 1
    lon = -180 + (np.arange(c0, c1) + 0.5) * pw.PIXEL_DEG
    lat = 90 - (np.arange(r0, r1) + 0.5) * pw.PIXEL_DEG
    lon2, lat2 = np.meshgrid(lon, lat)
    labels = np.zeros(lon2.shape, np.int32)
    for i, geom in enumerate(lakes.geometry):
        a, b, c, d = geom.bounds
        sel = (lon2 >= a) & (lon2 <= c) & (lat2 >= b) & (lat2 <= d)
        if sel.any():
            inside = shapely.contains_xy(geom, lon2[sel], lat2[sel])
            labels[np.nonzero(sel)[0][inside], np.nonzero(sel)[1][inside]] = i + 1
    return pw.Patch(c0, r0, c1 - c0, r1 - r0), labels


def etopo_at(patch: pw.Patch) -> np.ndarray:
    """ETOPO1 (4' grid-registered) metres at the patch's pixel centres, nearest sample."""
    import xarray as xr
    with xr.open_dataset(ETOPO) as ds:
        z = ds["altitude"]
        lat = 90 - (patch.y0 + np.arange(patch.height) + 0.5) * pw.PIXEL_DEG
        lon = -180 + (patch.x0 + np.arange(patch.width) + 0.5) * pw.PIXEL_DEG
        return z.sel(latitude=xr.DataArray(lat, dims="y"), longitude=xr.DataArray(lon, dims="x"), method="nearest").values.astype(np.float32)


def shore_levels(labels: np.ndarray, elev: np.ndarray) -> dict[int, float]:
    """Per lake label, the median height of its shore pixels (its own pixels with a 4-neighbour that is no lake), whole metres."""
    wet = labels > 0
    dry_next = np.zeros_like(wet)
    dry_next[1:, :] |= ~wet[:-1, :]; dry_next[:-1, :] |= ~wet[1:, :]; dry_next[:, 1:] |= ~wet[:, :-1]; dry_next[:, :-1] |= ~wet[:, 1:]
    out = {}
    for label in np.unique(labels[wet]):
        own = labels == label
        shore = own & dry_next
        out[int(label)] = float(np.rint(np.median(elev[shore if shore.any() else own])))
    return out


def mask_rgb(labels: np.ndarray, levels: dict[int, float]) -> np.ndarray:
    """Red 255 where lake; green, blue = level + 32768 (whole metres) where lake, 0 elsewhere."""
    level = np.zeros(labels.shape, np.int32)
    for label, m in levels.items():
        level[labels == label] = int(m) + pw.LEVEL_OFFSET
    rgb = np.zeros(labels.shape + (3,), np.uint8)
    wet = labels > 0
    rgb[wet, 0] = 255
    rgb[..., 1] = np.where(wet, level >> 8, 0)
    rgb[..., 2] = np.where(wet, level & 255, 0)
    return rgb


def fresh_cells(lakes, rivers, not_fresh: tuple[str, ...]) -> np.ndarray:
    """HYDE 5' cells holding fresh water: every river line, every lake not in `not_fresh` (water_distance.py's any-pixel rule)."""
    from shapely.geometry import mapping
    lines, polys = [], []
    for geom in rivers.geometry:
        a, _ = wd._lines_and_polygons(mapping(geom))
        lines += a
    for name, geom in zip(lakes["Name_2"], lakes.geometry):
        if name in not_fresh:
            continue
        _, b = wd._lines_and_polygons(mapping(geom))
        polys += b
    return wd.water_cells(lines, polys)


def trace(place: Place, src: Path) -> pw.Traced:
    shape: Polygons = place.shape
    lakes, rivers = read(fetch(shape, src))
    patch, labels = lake_labels(lakes)
    levels = shore_levels(labels, etopo_at(patch))
    wet = labels > 0
    rows = []
    for i, name in enumerate(lakes["Name_2"]):
        n = int((labels == i + 1).sum())
        if name or n > LISTED_PIXELS:
            rows.append({"index": i, "name": name or None, "pixels": n, "level_m": levels.get(i + 1), "fresh": name not in shape.not_fresh})
    water = pw.Water(
        patch, mask_rgb(labels, levels), mask_facts={"red": "255 = lake, 0 = not", "lake_pixels": int(wet.sum())},
        fresh_cells=fresh_cells(lakes, rivers, shape.not_fresh),
    )
    return pw.Traced(
        [water], paint="lake",
        level={"kind": "pixel", "clip_to_dem": False,
               "rule": "per lake: median ETOPO1 height of its shore pixels, whole metres, carried as green * 256 + blue - 32768"},
        distance_to=shape.distance_to,
        facts={
            "area_km2": round(pw.area_km2(patch, wet)),
            "lakes": rows,
            "lakes_below_the_grid": int(sum(1 for i in range(len(lakes)) if not (labels == i + 1).any())),
            "lakes_total": int(len(lakes)),
            "rivers_total": int(len(rivers)),
            "level_check": {str(i): {"stated_m": m, "shore_median_m": levels.get(i + 1)} for i, m in shape.stated_level_m.items()},
        },
        digest=lambda entries: [[vars(place.stages[0].epoch)], entries[0]["mask"]["sha256"], entries[0]["distance"]["sha256"]],
    )
