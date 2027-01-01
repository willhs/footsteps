#!/usr/bin/env python3
"""Offline test for research 0034: gather Europe's modelled people at 20,000 BCE into core areas, and score
what predicts where dated Last Glacial Maximum sites lie. Writes nothing the app reads.

Needs, besides the repo's Python environment: scipy, scikit-learn, matplotlib, xlrd, pyshp, pyproj.
Usage: python docs/research/0034-ice-age-clustering/cluster_test.py <download-dir> <output.webp>
"""
from __future__ import annotations

import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

import matplotlib
import numpy as np
import shapefile
import xlrd
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "footstep-generator"))
import grid_image  # noqa: E402

PUBLIC = ROOT / "footsteps-web" / "public"
SITE = "https://footsteps.willhs.me"
CRC806 = "https://crc806db.uni-koeln.de/data/E/E1"  # University of Cologne, CC BY 3.0
SITES_XLS, CORES_ZIP = "CRC806_E1_LGM_Sites_Database_20150313.xls", "5_LGM.zip"
CORES_SHP = "23-5_LGM/LGM_iso_43_kor_region"

YEAR, HABITAT_KA = -20_000, 22
WEST, EAST, SOUTH, NORTH = -12, 45, 34, 60
PER_DEG, BLOCK = 12, 6            # 5' cells per degree; 5' cells along a 0.5 degree block
KM_PER_DEG = 111.2

BAND = 42.5                       # mean group size, Schmidt & Zimmermann 2019 (doi:10.1371/journal.pone.0211562)
CORE_LAND = 0.12                  # core area share of the land studied: 275,413 of 2.3 M km2 (Schmidt et al. 2021, table 3, LGM)
CORE_PEOPLE = 0.85                # share of the Cologne database's sites (in the comparison area) that lie in its core areas
SITE_KERNEL_KM = 40               # best of the two widths scored below (choice)
SUITABILITY_KM = 35               # smoothing before choosing where a modelled core goes (choice)
CORE_GAP_KM = 130                 # least gap between modelled cores, plus 1.3 x both radii (choice)
TOP_LAND = 0.12                   # "capture" asks how many held-out sites fall in a model's best 12% of land
SEED = 5


def fetch(name: str, url: str, folder: Path) -> Path:
    path = folder / name
    if not path.exists():
        request = urllib.request.Request(url, headers={"User-Agent": "research-script"})
        path.write_bytes(urllib.request.urlopen(request, timeout=120).read())
    return path


def halve(a: np.ndarray) -> np.ndarray:
    """2.5' pixels to 5' cells."""
    return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3))


def spread_blocks(a: np.ndarray) -> np.ndarray:
    return np.repeat(np.repeat(a, BLOCK, 0), BLOCK, 1)


def sum_blocks(a: np.ndarray) -> np.ndarray:
    return a.reshape(a.shape[0] // BLOCK, BLOCK, a.shape[1] // BLOCK, BLOCK).sum((1, 3))


class World:
    """The test window on the 5' grid: land, ice, terrain and the people the app shows today."""

    def __init__(self, folder: Path):
        row0, row1 = (90 - NORTH) * PER_DEG, (90 - SOUTH) * PER_DEG
        col0, col1 = (WEST + 180) * PER_DEG, (EAST + 180) * PER_DEG
        self.lat = 90 - (np.arange(row0, row1) + 0.5) / PER_DEG
        self.lon = -180 + (np.arange(col0, col1) + 0.5) / PER_DEG
        self.LON, self.LAT = np.meshgrid(self.lon, self.lat)
        self.km_y = KM_PER_DEG / PER_DEG
        self.km_x = self.km_y * np.cos(np.radians(self.LAT))

        climate = json.loads((PUBLIC / "climate_series.json").read_text())
        sea_level = np.interp(YEAR, climate["years"], climate["seaLevel"]["values"])
        meta = json.loads((PUBLIC / "sites/site_terrain.json").read_text())
        terrain = np.asarray(Image.open(PUBLIC / "sites/site_terrain.webp"))[row0 * 2:row1 * 2, col0 * 2:col1 * 2]
        depth, packed = terrain[..., 0].astype(int), terrain[..., 1]
        self.wet = halve((depth > -sea_level) * (packed >> 4) / meta["sea_levels"])
        edges = [0, *meta["slope_upper_deg"], meta["slope_upper_deg"][-1] * 1.5]
        self.slope = halve(np.convolve(edges, [0.5, 0.5], "valid")[packed & 7])
        self.land = self.wet < 0.5

        ice = np.zeros((2160 * 2, 4320 * 2))
        epochs = json.loads((PUBLIC / "ice/ice_sheets.json").read_text())["epochs"]
        for p in min(epochs, key=lambda e: abs(e["bp"] - (1950 - YEAR)))["patches"]:
            mask = np.asarray(Image.open(PUBLIC / "ice" / p["file"]))[..., 0] > 127
            ice[p["y0"]:p["y0"] + p["height"], p["x0"]:p["x0"] + p["width"]] += mask
        self.ice = halve(ice[row0 * 2:row1 * 2, col0 * 2:col1 * 2]) > 0.5
        self.usable = self.land & ~self.ice

        water = np.asarray(Image.open(PUBLIC / "water/water_distance.webp"))[row0:row1, col0:col1, 0]
        self.water_m = 2_000_000 * (water / 255.0) ** 2  # docs/ops/water-distance.md
        self.area = grid_image.cell_areas_km2(2160, 1 / PER_DEG, -90.0)[row0:row1, None] * np.ones((1, col1 - col0))

        image = fetch(f"humans_{YEAR}.webp", f"{SITE}/grid/humans_{YEAR}.webp?v=2", folder)
        blocks = grid_image.decode(image)[row0 // BLOCK:row1 // BLOCK, col0 // BLOCK:col1 // BLOCK]
        shares = self.land / np.maximum(spread_blocks(sum_blocks(self.land.astype(float))), 1)
        people = spread_blocks(blocks) * shares * ~self.ice
        # The app empties these two boxes at this date (ABANDONMENTS in lib/firstSettlement.ts).
        self.people = np.where(self.box(-11, 2, 49.9, 61) | self.box(2, 20, 52, 58), 0, people)

        habitat = np.asarray(Image.open(fetch(f"bp_{HABITAT_KA}.webp", f"{SITE}/habitat/bp_{HABITAT_KA}.webp", folder)))
        habitat = habitat[row0 // BLOCK:row1 // BLOCK, col0 // BLOCK:col1 // BLOCK].astype(float)
        finer = lambda a: zoom(a, BLOCK, order=1, grid_mode=True, mode="nearest")  # noqa: E731
        self.temperature = finer((habitat[..., 1] - 1) * 0.5 - 50)
        self.log_rain = finer(habitat[..., 2] / 255 * np.log1p(10_000))

        near_coast = np.clip(gaussian_filter(self.wet, 1.5) * 3, 0, 1)
        self.siting = (1 / (1 + (self.slope / 3) ** 2)) * (0.35 + 0.65 / (1 + self.water_m / 8000)) * (1 + 0.5 * near_coast)

    def box(self, west, east, south, north) -> np.ndarray:
        return (self.LON >= west) & (self.LON <= east) & (self.LAT >= south) & (self.LAT <= north)

    def blur(self, a: np.ndarray, km: float) -> np.ndarray:
        return gaussian_filter(a.astype(float), (km / self.km_y, km / float(self.km_x.mean())))

    def km_to(self, mask: np.ndarray) -> np.ndarray:
        return distance_transform_edt(~mask, sampling=(self.km_y, float(self.km_x.mean())))

    def km_from(self, y: int, x: int) -> np.ndarray:
        rows, cols = np.ogrid[:self.lat.size, :self.lon.size]
        return np.hypot((rows - y) * self.km_y, (cols - x) * self.km_x)


def load_evidence(world: World, folder: Path):
    """The Cologne LGM sites as cell indexes, its core areas as a mask and as outlines, and each core's size."""
    sheet = xlrd.open_workbook(fetch(SITES_XLS, f"{CRC806}/{SITES_XLS}", folder)).sheet_by_index(0)
    rows = [sheet.row_values(i) for i in range(1, sheet.nrows)]
    lon, lat = (np.array([float(r[c]) for r in rows]) for c in (3, 4))
    sites = np.stack([((NORTH - lat) * PER_DEG).astype(int), ((lon - WEST) * PER_DEG).astype(int)], 1)

    archive = zipfile.ZipFile(fetch(CORES_ZIP, f"{CRC806}/{CORES_ZIP}", folder))
    reader = shapefile.Reader(**{k: io.BytesIO(archive.read(f"{CORES_SHP}.{k}")) for k in ("shp", "shx", "dbf")})
    to_degrees = Transformer.from_crs(32632, 4326, always_xy=True)
    canvas = Image.new("1", (world.lon.size, world.lat.size))
    draw, outlines = ImageDraw.Draw(canvas), []
    for shape in reader.shapes():
        for start, end in zip(shape.parts, [*shape.parts[1:], len(shape.points)]):
            x, y = to_degrees.transform(*np.array(shape.points[start:end]).T)
            outlines.append((x, y))
            draw.polygon([((a - WEST) * PER_DEG, (NORTH - b) * PER_DEG) for a, b in zip(x, y)], fill=1)
    sizes = np.array([record["AREA"] for record in reader.records()])
    return sites, np.asarray(canvas) & world.usable, outlines, sizes


def comparison_area(world: World) -> np.ndarray:
    """Western and central Europe, roughly the Cologne study's extent: no Africa, Italy or southern Balkans."""
    return (world.box(-10.5, 24, 36, 55) & world.usable
            & ~((world.LAT < 37.4) & (world.LON > -1)) & ~((world.LAT < 46) & (world.LON > 7.6)))


def one_per_block(sites: np.ndarray) -> np.ndarray:
    """One site per 0.5 degree block, so heavily dug valleys do not count many times."""
    _, first = np.unique(sites // BLOCK, axis=0, return_index=True)
    return sites[first]


def score_predictors(world: World, sites: np.ndarray, region: np.ndarray) -> None:
    """Five-fold tests on held-out sites: random folds, then whole 3 x 4 degree blocks held out."""
    rng = np.random.default_rng(0)
    cells, weights = np.flatnonzero(region), world.area[region]
    background = rng.choice(cells, 6000, p=weights / weights.sum())
    found = sites[:, 0] * region.shape[1] + sites[:, 1]
    features = np.stack([world.temperature, world.log_rain, np.log1p(world.km_to(~world.land)), np.log1p(world.km_to(world.ice)),
                         gaussian_filter(world.slope, 3), np.log1p(world.water_m / 1000)], -1).reshape(region.size, -1)

    def fitted(train):
        x = np.r_[features[train], features[background]]
        y = np.r_[np.ones(len(train)), np.zeros(len(background))]
        model = make_pipeline(StandardScaler(), PolynomialFeatures(2), LogisticRegression(class_weight="balanced", max_iter=3000))
        return model.fit(x, y).predict_proba(features)[:, 1]

    def near_sites(train, km):
        return world.blur(np.bincount(train, minlength=region.size).reshape(region.shape), km).ravel()

    density = (world.people / world.area).ravel()
    predictors = {
        "today's model": lambda _: density,
        "today's model x slope, water, coast": lambda _: density * world.siting.ravel(),
        "environment fitted to the sites": fitted,
        "nearness to known sites, 40 km": lambda train: near_sites(train, 40),
        "nearness to known sites, 80 km": lambda train: near_sites(train, 80),
    }
    lat, lon = world.LAT.ravel()[found], world.LON.ravel()[found]
    _, block = np.unique(np.stack([(lat - 36) // 3, (lon + 12) // 4]), axis=1, return_inverse=True)
    block = block.ravel()
    folds = {"random": rng.integers(0, 5, len(found)), "blocks": (rng.permutation(block.max() + 1) % 5)[block]}
    for kind, fold in folds.items():
        for name, predict in predictors.items():
            results = []
            for k in range(5):
                test, m = found[fold == k], predict(found[fold != k])
                order = cells[np.argsort(-m[cells])]
                reached = np.searchsorted(np.cumsum(world.area.ravel()[order]), TOP_LAND * weights.sum())
                truth = np.r_[np.ones(len(test)), np.zeros(len(background))]
                results.append(((m[test] >= m[order[reached]]).mean(), roc_auc_score(truth, m[np.r_[test, background]]), len(test)))
            capture, auc, n = np.array(results).T
            print(f"{kind:7} {name:38} capture {np.average(capture, weights=n):.2f}  AUC {np.average(auc, weights=n):.2f}")


def share_out(total: float, weight: np.ndarray) -> np.ndarray:
    return total * weight / weight.sum()


def gather(world: World, sites: np.ndarray, cores: np.ndarray, sizes: np.ndarray, region: np.ndarray) -> np.ndarray:
    """The same people, CORE_PEOPLE of them in core areas: the published ones in `region`, modelled ones elsewhere."""
    people = np.zeros(region.shape)
    pull = np.zeros(region.shape)
    pull[tuple(sites.T)] = 1
    pull = world.blur(pull, SITE_KERNEL_KM) * world.siting * world.area
    inside = world.people[region].sum()
    people += share_out(CORE_PEOPLE * inside, np.where(cores & region, pull, 0))
    people += share_out((1 - CORE_PEOPLE) * inside, np.where(region & ~cores, world.people * world.siting, 0))

    rng = np.random.default_rng(SEED)
    base = np.where(region, 0, world.people)
    occupied = base > 0
    suitable = world.blur(base / world.area * world.siting, SUITABILITY_KM) * occupied
    luck = gaussian_filter(rng.normal(size=region.shape), 6)
    ranked = suitable * np.exp(0.6 * luck / luck.std())
    placed, used, pull = [], 0.0, np.zeros(region.shape)
    for i in np.argsort(-ranked.ravel()):
        if used >= CORE_LAND * world.area[occupied].sum() or ranked.flat[i] <= 0:
            break
        y, x = np.unravel_index(i, region.shape)
        size = rng.choice(sizes)
        radius = np.sqrt(size / np.pi)
        apart = (np.hypot((py - y) * world.km_y, (px - x) * world.km_x[y, x]) >= CORE_GAP_KM + 1.3 * (radius + pr) for py, px, pr in placed)
        if not all(apart):
            continue
        placed.append((y, x, radius))
        used += size
        reach = np.exp(-0.5 * (world.km_from(y, x) / (0.6 * radius)) ** 2)
        pull = np.maximum(pull, reach * np.sqrt(suitable.flat[i] / suitable.max()))
    people += share_out(CORE_PEOPLE * base.sum(), np.where(pull > 0.02, pull * world.siting * occupied, 0))
    people += share_out((1 - CORE_PEOPLE) * base.sum(), base * world.siting)
    return people


def bands(world: World, people: np.ndarray):
    rng = np.random.default_rng(7)
    cells = rng.choice(people.size, round(people.sum() / BAND), p=(people / people.sum()).ravel())
    y, x = np.unravel_index(cells, people.shape)
    jitter = (rng.random((2, len(cells))) - 0.5) / PER_DEG
    return world.lon[x] + jitter[0], world.lat[y] + jitter[1]


def half_the_people(world: World, people: np.ndarray) -> float:
    """Smallest share of the usable land that holds half the people."""
    order = np.argsort(-(people / world.area)[world.usable])
    held, land = np.cumsum(people[world.usable][order]), np.cumsum(world.area[world.usable][order])
    return float(np.interp(0.5 * held[-1], held, land) / land[-1])


def draw(world: World, gathered: np.ndarray, outlines, out: Path) -> None:
    ground = np.full((*world.land.shape, 3), (0.07, 0.10, 0.16))
    ground[world.land] = (0.21, 0.25, 0.20)
    ground[world.ice] = (0.80, 0.85, 0.90)
    y, x = np.nonzero(world.people)
    even, clustered = bands(world, world.people), bands(world, gathered)
    panels = [
        ((world.lon[x], world.lat[y]), 0.35, "Today", f"{len(x):,} marks, one in every 9 km cell, about 1 person each"),
        (even, 6, "Whole bands only (the drawing fix)", f"{len(even[0]):,} bands of about 42 people, spread as the model has them"),
        (clustered, 6, "Bands gathered into core areas (proposed)",
         "Same bands, same totals. In west and central Europe the core areas are published ones;\n"
         "elsewhere (Italy, the Balkans, the east, Anatolia, North Africa) their places are modelled"),
    ]
    figure, axes = plt.subplots(3, 1, figsize=(11, 22.5), facecolor="white")
    for axis, ((px, py), size, title, note) in zip(axes, panels):
        axis.imshow(ground, extent=(WEST, EAST, SOUTH, NORTH), aspect=1.47, interpolation="nearest")
        axis.scatter(px, py, s=size, c="#ffc04d", lw=0)
        axis.set(xlim=(WEST, EAST), ylim=(SOUTH, 58.5), xticks=[], yticks=[])
        axis.set_title(title, loc="left", fontsize=16, fontweight="bold", pad=44 if "\n" in note else 26)
        axis.text(0, 1.012, note, transform=axis.transAxes, fontsize=11.5, color="#444", va="bottom")
    for x, y in outlines:
        axes[2].plot(x, y, c="white", lw=0.8, alpha=0.8)
    figure.text(0.01, 0.004, "Europe at 20,000 BC, sea 125 m lower. White outlines: published core areas (University of Cologne, "
                "CRC 806, CC BY 3.0). Test map, not the app.", fontsize=10, color="#444")
    plt.tight_layout(rect=(0, 0.012, 1, 1), h_pad=2)
    figure.savefig(out, dpi=130, pil_kwargs={"quality": 88})


def main() -> None:
    folder, out = Path(sys.argv[1]), Path(sys.argv[2])
    folder.mkdir(parents=True, exist_ok=True)
    world = World(folder)
    sites, cores, outlines, sizes = load_evidence(world, folder)
    region = comparison_area(world)
    core_sites = one_per_block(sites[(region | cores)[tuple(sites.T)]])
    sites = sites[region[tuple(sites.T)]]
    people = world.people
    print(f"window: {people.sum():,.0f} people, {(people > 0).sum():,} marks today, {people.sum() / BAND:,.0f} bands")
    print(f"comparison area: {world.area[region].sum() / 1e6:.2f} M km2, {people[region].sum():,.0f} people, {len(sites)} sites, "
          f"{cores[tuple(sites.T)].mean():.0%} of them in core areas, which are {world.area[cores & region].sum() / world.area[region].sum():.0%} of its land")
    thinned = one_per_block(sites)
    print(f"{len(thinned)} sites after keeping one per half-degree block")
    score_predictors(world, thinned, region)
    gathered = gather(world, core_sites, cores, sizes, region | cores)  # one published core lies east of the comparison area
    for name, grid in (("today", people), ("gathered", gathered)):
        print(f"{name}: {grid.sum():,.0f} people, half of them on {half_the_people(world, grid):.0%} of the land, "
              f"{grid[cores & region].sum() / grid[region].sum():.0%} of the comparison area's people in its core areas")
    draw(world, gathered, outlines, out)


if __name__ == "__main__":
    main()
