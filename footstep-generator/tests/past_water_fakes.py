"""Invented inputs for the past-water tests, in place of the data the repo does not hold. Imports none of the past-water code."""
import io
import re
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image


def no_distance(water: np.ndarray) -> np.ndarray:
    """A stand-in for `water_distance.distance_metres`, which takes over a minute on the world grid: water where the cells are, and
    none anywhere else."""
    return np.where(water, 0.0, np.inf)


# --- Terrarium -----------------------------------------------------------------------------------------------------------------

def terrarium_png(height_of, z: int, x: int, y: int) -> bytes:
    """One Terrarium tile of an invented surface `height_of(lat, lon)` in metres."""
    px = (np.arange(256) + 0.5) / 256
    lon = (x + px) / 2**z * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + px) / 2**z))))
    v = height_of(lat[:, None], lon[None, :]) + 32768
    rgb = np.dstack([v // 256, np.floor(v % 256), np.floor(v % 1 * 256)]).astype(np.uint8)
    out = io.BytesIO()
    Image.fromarray(rgb).save(out, "PNG")
    return out.getvalue()


def serve_tiles(patch, height_of) -> None:
    """Answer every tile download with that surface (and so make any other download fail)."""
    def urlopen(url, timeout=None):
        z, x, y = (int(n) for n in re.search(r"/(\d+)/(\d+)/(\d+)\.png$", url).groups())
        return io.BytesIO(terrarium_png(height_of, z, x, y))

    patch.setattr(urllib.request, "urlopen", urlopen)


def chad_bowl(lat, lon):
    """An elliptical basin under 329 m round Lake Chad, and a lower dip walled off from it."""
    bowl = 250 + 79 * (((lat - 13.0) / 3.0) ** 2 + ((lon - 14.3) / 3.5) ** 2)
    dip = ((lat - 21.0) ** 2 + (lon - 23.0) ** 2) < 1.0
    return np.where(dip, 200.0, np.minimum(bowl, 2000.0))


def mexico_bowl(lat, lon):
    """A long flat-floored basin holding the five lakes, its rim reaching 2250 m at the close-up's shore."""
    q = ((lat - 19.52) / 0.32) ** 4 + ((lon + 99.04) / 0.11) ** 4
    return np.minimum(2250 + 60 * (q - 1), 2600.0)


# --- a figure --------------------------------------------------------------------------------------------------------------------

def scribbled_figure(path: Path, fit, ticks_x, ticks_y, panel_offset_px: dict[str, int]) -> Path:
    """Blue bays with black outlines and arrows across them and green zones beside them, different in each panel. `fit` turns
    graticule ticks into (pixels per degree, pixel at 0 degrees)."""
    rgb = np.full((3200, 1500, 3), 255, np.uint8)
    sx, ix = fit(ticks_x)
    for k, offset in enumerate(panel_offset_px.values()):
        sy, iy = fit([(p + offset, d) for p, d in ticks_y])
        ys, xs = np.mgrid[0:3200, 0:1500]
        lat, lon = (ys - iy) / sy, (xs - ix) / sx
        here = (lat > 29.0) & (lat < 34.0) & (lon > 43.5) & (lon < 50.0)
        bay = ((lat - 30.4) / (1.4 - 0.4 * k)) ** 2 + ((lon - 47.6 - 0.3 * k) / 1.6) ** 2 < 1
        rgb[here & bay] = (0, 100, 200)
        rgb[here & (((lat - 31.8) ** 2 + (lon - 46.0 + 0.2 * k) ** 2) < 0.1)] = (60, 170, 90)  # tidal freshwater: not water
        rgb[here & (((xs + ys) % 90) < 3)] = (10, 10, 10)  # outlines and arrows
    Image.fromarray(rgb).save(path)
    return path


# --- lakes, rivers and heights ----------------------------------------------------------------------------------------------------

def lgm_sources(work: Path) -> tuple[dict[str, Path], Path]:
    """Five invented lakes (one too small for the grid, one salt) and two rivers as the zipped shapefiles the source comes in, and a
    sloping ETOPO: ({zip name: path}, netCDF path)."""
    import geopandas as gpd
    import xarray as xr
    from shapely.geometry import LineString, Point, box
    lakes = gpd.GeoDataFrame(
        {"Name_2": [None, "Lake Lisan", None, "Caspian Sea", "Lake NS"]},
        geometry=[Point(20.0, 52.0).buffer(1.3), box(35.0, 31.0, 36.0, 33.0), box(10.001, 46.001, 10.002, 46.002),
                  Point(49.0, 45.0).buffer(3.0).difference(Point(49.0, 45.0).buffer(0.5)), box(22.0, 50.0, 25.0, 52.0)],
        crs="EPSG:4326")
    rivers = gpd.GeoDataFrame({"Name": ["Po", None]}, geometry=[LineString([(8, 45), (10, 45.2), (12, 44.9)]), LineString([(30, 50), (31, 47)])],
                              crs="EPSG:4326")
    paths = {}
    for name, frame in (("LGM_Lakes", lakes), ("LGM_River", rivers)):
        folder = work / name
        folder.mkdir()
        frame.to_file(folder / f"{name}.shp")
        paths[f"{name}.zip"] = work / f"{name}.zip"
        with zipfile.ZipFile(paths[f"{name}.zip"], "w") as z:
            for part in folder.iterdir():
                z.write(part, part.name)
    lat, lon = np.arange(25.0, 60.01, 0.25), np.arange(0.0, 60.01, 0.25)
    altitude = np.rint((lat[:, None] - 45) * 12 + (lon[None, :] - 30) * 3).astype(np.int16)
    etopo = work / "etopo.nc"
    xr.Dataset({"altitude": (("latitude", "longitude"), altitude)}, coords={"latitude": lat, "longitude": lon}).to_netcdf(etopo)
    return paths, etopo
