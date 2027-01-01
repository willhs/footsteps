#!/usr/bin/env python3
"""
A MODELLED world population per 0.5 degree cell, every 1,000 years, 100,000-11,000 BCE.

Nothing here is measured. Each step from evidence to number is one function, listed in order in `STEPS`; its docstring
says what goes in, what comes out and whose work it rests on. `Model.step` runs them for one year:

    climate_npp           past climate              -> plant growth
    forager_density       plant growth              -> people per 100 km2
    habitat_multiplier    cold, drought, water      -> a multiplier on that density
    potential_and_climate density x habitat x land  -> people the land could hold
    presence              arrival dates             -> the share of that present
    world_range           published world totals    -> low / central / high for the year
    scale_to_world        presence, central total   -> people per cell
    hand_over             HYDE at 10,000 BCE        -> people per cell, joined to HYDE without a jump
    encode_people         people per cell           -> the image

Every number names its source or says it is our guess (provenance.py; tests/test_prehistory_sources.py fails otherwise).
The numbers per region and habitat are in prehistory/arrivals.yaml under the same rule.
Method, limits and history: docs/ops/prehistory-population.md. Recipe: docs/research/0002-pre-hyde-population-model.

Output (data/tiles/prehistory/): humans_{year}.webp, 720x360 RGB lossless, the SAME
encoding as grid_image.py (LEVELS, MAX_PEOPLE, row 0 = 90N, column 0 = 180W; the app takes
the cell size from the image width), and totals.json (low / central / high per year).

Usage: python footstep-generator/prehistory_population.py [--dates central|early|late]
           [--verify] [years ...]      (no years: every 1,000 years, -100000 to -11000)
"""
from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from functools import cached_property, lru_cache
from pathlib import Path
from typing import Annotated, NamedTuple

import numpy as np
import yaml
from PIL import Image, ImageDraw

import grid_image
import terrain_image
from provenance import Guess, Source

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
BEYER = RAW / "beyer2020" / "LateQuaternary_Environment.nc"
NATURAL_EARTH = RAW / "naturalearth"
ARRIVALS = Path(__file__).resolve().parent / "prehistory" / "arrivals.yaml"
OUT = ROOT / "data" / "tiles" / "prehistory"
# The app imports the totals at build time (lib/time.ts), as it does climate_series.json.
WEB_TOTALS = ROOT / "footsteps-web" / "public" / "prehistory_totals.json"

# --- grid, calendar and units

_CLIMATE_GRID = Source("the 0.5 degree grid of Beyer et al. 2020 and Krapp et al. 2021; row 0 = north")
NX: Annotated[int, _CLIMATE_GRID] = 720
NY: Annotated[int, _CLIMATE_GRID] = 360
CELL_DEG: Annotated[float, _CLIMATE_GRID] = 0.5
HYDE_CELLS_PER_BLOCK: Annotated[int, Source("HYDE 3.5 cells are 5 arc-minutes, so 6 fit along 0.5 degrees")] = 6

_GEOMETRY = Source("geometry: degrees of latitude and longitude, measured to the middle of a cell")
NORTH_EDGE: Annotated[int, _GEOMETRY] = 90
WEST_EDGE: Annotated[int, _GEOMETRY] = -180
CELL_CENTRE: Annotated[float, _GEOMETRY] = 0.5

BP_ZERO: Annotated[int, Source("radiocarbon convention: years before present count back from 1950")] = 1950
YEARS_PER_KA: Annotated[float, Source("unit: 1 ka is 1,000 years")] = 1000.0
PEOPLE_PER_MILLION: Annotated[float, Source("unit")] = 1e6
DENSITY_AREA_KM2: Annotated[float, Source("unit: Tallavaara et al. 2018 count people per 100 km2")] = 100.0

FIRST_YEAR: Annotated[int, Guess("where the slider starts; Beyer's climate goes back to 120 ka BP")] = -100_000
LAST_YEAR: Annotated[int, Guess("the last slider step before HYDE's first map")] = -11_000
STEP: Annotated[int, Guess("the slider's step; Krapp's biomes also come every 1,000 years")] = 1000

# --- numbers in the steps

MIAMI: Annotated[dict[str, float], Source(
    "Lieth 1975, the Miami model: limit = max / (1 + exp(t0 - t1 T)) and max (1 - exp(-p P)), g/m2/yr")] = {
    "max": 3000.0, "t0": 1.315, "t1": 0.119, "p": 0.000664}

# Slope above the break is npp + U1.npp in their script.
TALLAVAARA: Annotated[dict[str, float], Source(
    "Tallavaara et al. 2018 (PNAS 115:1232), Data_analyses.pdf section 4.1 (Zenodo 1167852): segmented fit of "
    "ln(people / 100 km2) on Miami NPP, n = 299 ethnographic groups, R2 = 0.45")] = {
    "intercept": -0.1352714, "slope": 0.0028623, "break": 1371.664,
    "slope_above": 0.0028623 - 0.0030745}

SEA_NEIGHBOUR_LAND: Annotated[float, Guess("a neighbour under half land counts as sea")] = 0.5
NEARER_STEP: Annotated[float, Source("arithmetic: below half way, the first of two time steps is the nearer")] = 0.5
WATER_OVERSAMPLE: Annotated[int, Guess("rivers and lakes are drawn 4x finer, so thin ones still mark their cell")] = 4

EDGE_BLUR_CELLS: Annotated[float, Guess(
    "about 80 km: enough to hide the straight box edges of arrivals.yaml")] = 1.5

UNEVIDENCED_FACTOR: Annotated[float, Guess(
    "people in `weight_evidence: none` rows could be this many times fewer or more: the size of west Europe's "
    "model-against-evidence disagreement, where there is evidence (research 0009 P8)")] = 2.0

HYDE_YEAR: Annotated[int, Source("the first map of HYDE 3.5")] = -10_000
BLEND_START: Annotated[int, Guess(
    "4,000 years, so at most about half the people move between two images; 2,000 years moved 73%")] = -14_000

DECODE_TOLERANCE: Annotated[float, Guess("--verify stops when an image's total is more than 1% off")] = 0.01


class Totals(NamedTuple):
    low: float
    central: float
    high: float


class CurveFigure(NamedTuple):
    """One end of the world curve. The basis is required, so a figure cannot be added without one."""
    millions: float
    basis: Source | Guess


class CurveAnchor(NamedTuple):
    age_ka: float
    low: CurveFigure
    central: CurveFigure
    high: CurveFigure


_OUR_12_KA = Guess("our reading of the literature, 4-6 M at about 12 ka (research 0002)")
_BETWEEN = Guess("chosen between the figures for 21 and 40 ka")
_OUR_40_KA = Guess("our reading of the literature, 1-3 M (research 0002); Biraben's 1.5 M was not verified")
_OUR_70_KA = Guess("our reading of the literature, 0.3-1 M (research 0002); not a published consensus")
_FROM_130_KA = Guess("raised a little from Sjodin et al. 2012's 0.1-0.3 M at 130 ka (from genetics, read secondhand)")

# The columns come from different studies, so low and high are NOT one family of curves.
WORLD_CURVE: Annotated[tuple[CurveAnchor, ...], Guess(
    "which dates get an anchor. Between them the total is log-interpolated; beyond them it is held flat")] = (
    CurveAnchor(11.95, CurveFigure(4.0, _OUR_12_KA),
                CurveFigure(4.6, Source("HYDE 3.5's own total at 10,000 BCE, so the join is level")),
                CurveFigure(6.0, _OUR_12_KA)),
    CurveAnchor(21.0,
                CurveFigure(2.1, Source("Gautney & Holliday 2015, Old World at carnivore densities (read secondhand)")),
                CurveFigure(4.0, Guess("chosen inside Gautney & Holliday's 2.1-8.3 M")),
                CurveFigure(8.3, Source("Gautney & Holliday 2015, Old World at forager densities (read secondhand)"))),
    CurveAnchor(30.0, CurveFigure(1.4, _BETWEEN), CurveFigure(2.8, _BETWEEN), CurveFigure(5.0, _BETWEEN)),
    CurveAnchor(40.0, CurveFigure(1.0, _OUR_40_KA), CurveFigure(1.8, _OUR_40_KA), CurveFigure(3.0, _OUR_40_KA)),
    CurveAnchor(70.0, CurveFigure(0.3, _OUR_70_KA), CurveFigure(0.55, _OUR_70_KA), CurveFigure(1.0, _OUR_70_KA)),
    CurveAnchor(100.0, CurveFigure(0.10, _FROM_130_KA), CurveFigure(0.20, _FROM_130_KA),
                CurveFigure(0.40, _FROM_130_KA)),
)


# --- pure helpers (tested) ----------------------------------------------------

def age_ka(year: float) -> float:
    """Thousands of years before 1950."""
    return (BP_ZERO - year) / YEARS_PER_KA


def world_totals(year: float) -> Totals:
    """People in the world (not millions) on the documented curve at a calendar year."""
    ages = [anchor.age_ka for anchor in WORLD_CURVE]
    out = []
    for column in Totals._fields:
        logs = [np.log(getattr(anchor, column).millions * PEOPLE_PER_MILLION) for anchor in WORLD_CURVE]
        out.append(float(np.exp(np.interp(age_ka(year), ages, logs))))
    return Totals(*out)


def hyde_weight(year: float) -> float:
    """Share of HYDE in the blend: 0 at 14,000 BCE, 1 at 10,000 BCE."""
    return float(np.clip((year - BLEND_START) / (HYDE_YEAR - BLEND_START), 0.0, 1.0))


def miami_npp(temp_c, precip_mm):
    """Lieth's Miami model, g dry matter / m2 / yr: the lesser of a temperature and a
    precipitation limit. Depends on neither CO2 nor seasonality."""
    m = MIAMI
    t = m["max"] / (1.0 + np.exp(m["t0"] - m["t1"] * np.asarray(temp_c, dtype=np.float64)))
    p = m["max"] * (1.0 - np.exp(-m["p"] * np.asarray(precip_mm, dtype=np.float64)))
    return np.minimum(t, np.maximum(p, 0.0))


def forager_density(npp):
    """People that much plant growth feeds.

    In: NPP, g/m2/yr. Out: people per 100 km2 (the fit's median, not its mean).
    Source: Tallavaara et al. 2018, NPP-only fit to recent foragers; rises to a break, then about flat."""
    c = TALLAVAARA
    npp = np.asarray(npp, dtype=np.float64)
    ln = np.where(npp <= c["break"],
                  c["intercept"] + c["slope"] * npp,
                  c["intercept"] + c["slope"] * c["break"] + c["slope_above"] * (npp - c["break"]))
    return np.exp(ln)


def ramp(value, zero_at, full_at):
    """0 at `zero_at`, 1 at `full_at`, linear between (either direction), clipped."""
    return np.clip((np.asarray(value, dtype=np.float64) - zero_at) / (full_at - zero_at), 0.0, 1.0)


def occupancy(age: float, arrival_ka, ramp_ka):
    """How much of its potential density a cell has `age` ka BP: 0 before its region's
    arrival, then linear to 1 over `ramp_ka`; a zero ramp is a step."""
    elapsed = np.asarray(arrival_ka, dtype=np.float64) - age
    ramp_ka = np.asarray(ramp_ka, dtype=np.float64)
    return np.where(ramp_ka > 0, np.clip(elapsed / np.where(ramp_ka > 0, ramp_ka, 1.0), 0, 1),
                    (elapsed >= 0).astype(np.float64))


def density_multiplier(curve, age: float) -> float:
    """A region's `density_multiplier` (arrivals.yaml: [[ka_bp, m], ...], each m in 0..1) at `age`
    ka BP: linear between the points, held at the end values outside them; no curve is 1. It scales
    the region's occupancy, so the world rescale hands what it removes to the other regions."""
    if not curve:
        return 1.0
    ages, values = zip(*sorted((float(a), float(m)) for a, m in curve))
    return float(np.interp(age, ages, values))


def widen_for_unevidenced(t: Totals, share: float, factor: float) -> Totals:
    """Widen low / high for the people whose regional weight has no evidence behind it (research
    0009 P8): if that `share` of the people could be `factor` times fewer or more, the world could
    be that much smaller or larger. Central is unchanged."""
    return Totals(t.low * (1 - share * (1 - 1 / factor)), t.central, t.high * (1 + share * (factor - 1)))


def neighbours(a: np.ndarray, fill):
    """The eight shifted copies of `a`: wraps east-west, `fill` beyond the poles."""
    padded = np.pad(a, ((1, 1), (0, 0)), constant_values=fill)
    padded = np.concatenate([padded[:, -1:], padded, padded[:, :1]], axis=1)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                yield padded[1 + dy:1 + dy + a.shape[0], 1 + dx:1 + dx + a.shape[1]]


def coastal(land: np.ndarray) -> np.ndarray:
    """Land cells that touch sea: partly sea themselves or with a sea neighbour."""
    sea_next_door = np.any([n < SEA_NEIGHBOUR_LAND for n in neighbours(land, 0.0)], axis=0)
    return (land > 0) & ((land < 1) | sea_next_door)


def ecotone(biome: np.ndarray) -> np.ndarray:
    """Cells whose 3x3 neighbourhood holds a second biome (sea and ice are not biomes)."""
    is_biome = (biome > 0) & (biome != terrain_image.ICE)
    differs = np.any([(n != biome) & (n > 0) & (n != terrain_image.ICE)
                      for n in neighbours(biome, 0)], axis=0)
    return is_biome & differs


def grid_lats() -> np.ndarray:
    return NORTH_EDGE - CELL_DEG * (np.arange(NY) + CELL_CENTRE)


def grid_lons() -> np.ndarray:
    return WEST_EDGE + CELL_DEG * (np.arange(NX) + CELL_CENTRE)


def assign_regions(bboxes: list[list[float]]) -> np.ndarray:
    """Region index per cell: the first bbox containing the cell centre, else the nearest
    bbox (so coasts and gaps between the coarse boxes are never left undefined)."""
    lon, lat = np.meshgrid(grid_lons(), grid_lats())
    dist = []
    for west, south, east, north in bboxes:
        dx = np.maximum(np.maximum(west - lon, lon - east), 0.0)
        dy = np.maximum(np.maximum(south - lat, lat - north), 0.0)
        dist.append(dx * dx + dy * dy)
    return np.argmin(np.stack(dist), axis=0)  # ties (distance 0) go to the first region


def blend_with_hyde(model, hyde, weight: float):
    """Linear hand-over, per cell or per total."""
    return (1 - weight) * model + weight * hyde


def sum_blocks(a: np.ndarray, k: int) -> np.ndarray:
    """Sum k x k blocks (HYDE 5 arc-min people -> 0.5 degree people)."""
    h, w = a.shape
    return a.reshape(h // k, k, w // k, k).sum(axis=(1, 3))


# --- inputs -------------------------------------------------------------------

@dataclass(frozen=True)
class Climate:
    bio1: np.ndarray      # annual mean temperature, deg C
    bio12: np.ndarray     # annual precipitation, mm
    coldest: np.ndarray   # mean temperature of the coldest month, deg C


class BeyerSteps:
    """Beyer et al. 2020 (Figshare 12293345 v4, CC BY 4.0), 0.5 degree, 1-2 ka steps.
    Cells are NaN where Beyer has no land (sea, and south of 60S)."""

    def __init__(self, path: Path = BEYER):
        import xarray as xr
        self.ds = xr.open_dataset(path, decode_times=False)
        self.bp = -self.ds["time"].values.astype(float)  # years BP (0 = 1950)
        self.lat = self.ds["latitude"].values

    def _north_up(self, a: np.ndarray) -> np.ndarray:
        full = np.full((NY, NX), np.nan, dtype=np.float32)
        row0 = int(round((self.lat.min() + NORTH_EDGE - CELL_DEG * CELL_CENTRE) / CELL_DEG))  # first south-up row
        full[row0:row0 + a.shape[0]] = a
        return full[::-1].copy()

    @lru_cache(maxsize=8)
    def step(self, index: int) -> Climate:
        ds = self.ds
        monthly = ds["temperature"].isel(time=index).values  # (month, lat, lon)
        return Climate(self._north_up(ds["BIO1"].isel(time=index).values),
                       self._north_up(ds["BIO12"].isel(time=index).values),
                       self._north_up(monthly.min(axis=0)))

    def at(self, bp: float) -> Climate:
        """Linear interpolation between the two steps around `bp` years BP."""
        bp = float(np.clip(bp, self.bp.min(), self.bp.max()))
        order = np.argsort(self.bp)
        hi = int(np.searchsorted(self.bp[order], bp, side="left"))
        hi = min(max(hi, 1), len(order) - 1)
        i0, i1 = int(order[hi - 1]), int(order[hi])
        w = (bp - self.bp[i0]) / (self.bp[i1] - self.bp[i0])
        a, b = self.step(i0), self.step(i1)
        mix = lambda x, y: ((1 - w) * x + w * y).astype(np.float32)  # noqa: E731
        return Climate(mix(a.bio1, b.bio1), mix(a.bio12, b.bio12), mix(a.coldest, b.coldest))


@dataclass(frozen=True)
class Land:
    """Krapp et al. 2021 via terrain_image: the same land, sea and ice as the terrain images."""
    land: np.ndarray       # fraction of the cell that is land (ice counts), 0..1
    habitable: np.ndarray  # fraction that is ice-free land, 0..1
    biome: np.ndarray      # BIOME4 class at the nearer 1 ka step; 0 = sea, 28 = ice


def land_at(year: float) -> Land:
    young, old, w = terrain_image.step_bracket(year)
    a, b = terrain_image.biome(young), terrain_image.biome(old)
    mix = lambda x, y: (1 - w) * x.astype(np.float64) + w * y.astype(np.float64)  # noqa: E731
    land = mix(a > 0, b > 0)
    ice = mix(a == terrain_image.ICE, b == terrain_image.ICE)
    return Land(land, np.clip(land - ice, 0, 1), a if w < NEARER_STEP else b)


@lru_cache(maxsize=1)
def water_cells(root: Path = NATURAL_EARTH) -> tuple[np.ndarray, np.ndarray]:
    """(river, lake) flags per cell from Natural Earth 10m (public domain, v5.1.2): cells a
    present-day major river runs through or that hold a lake. Present-day courses stand in
    for the past; there is no palaeo hydrography at this scale."""
    s = WATER_OVERSAMPLE  # draw finer, then any-pixel per cell
    rivers = Image.new("1", (NX * s, NY * s))
    lakes = Image.new("1", (NX * s, NY * s))
    px = lambda c: ((c[0] - WEST_EDGE) / CELL_DEG * s, (NORTH_EDGE - c[1]) / CELL_DEG * s)  # noqa: E731

    def draw(path: Path, image: Image.Image, keep=lambda _: True):
        d = ImageDraw.Draw(image)
        for f in json.loads(path.read_text())["features"]:
            if not keep(f["properties"]) or not f.get("geometry"):
                continue
            g = f["geometry"]
            lines = {"LineString": [g["coordinates"]], "MultiLineString": g["coordinates"],
                     "Polygon": [r for r in g["coordinates"][:1]],
                     "MultiPolygon": [p[0] for p in g["coordinates"]]}[g["type"]]
            for line in lines:
                pts = [px(c) for c in line]
                if g["type"].endswith("Polygon"):
                    d.polygon(pts, fill=1)
                else:
                    d.line(pts, fill=1, width=1)

    draw(root / "ne_10m_rivers_lake_centerlines.geojson", rivers,
         lambda p: p.get("featurecla") == "River")
    draw(root / "ne_10m_lakes.geojson", lakes)
    cells = lambda im: np.asarray(im).reshape(NY, s, NX, s).any(axis=(1, 3))  # noqa: E731
    return cells(rivers), cells(lakes)


@lru_cache(maxsize=1)
def hyde_half_degree() -> np.ndarray:
    """HYDE 3.5 people at 10,000 BCE summed to 0.5 degree cells."""
    return sum_blocks(grid_image.source_people(HYDE_YEAR), HYDE_CELLS_PER_BLOCK)


# --- the model ----------------------------------------------------------------

def habitat_multiplier(npp, coldest, land: Land, water: tuple[np.ndarray, np.ndarray], rules: dict) -> np.ndarray:
    """Where that density would be lower or higher.

    In: NPP, coldest-month temperature, land, (river, lake) flags, arrivals.yaml `habitat_rules`.
    Out: a multiplier on density per cell, 0 where it is too cold or dry.
    Source: directions from Kelly 2013 and Tallavaara et al. 2015 and 2018; the sizes are guesses (arrivals.yaml)."""
    cold, dry = rules["cold_limit"]["coldest_month_mean_c"], rules["aridity"]
    river, lake = water
    m = ramp(coldest, cold["zero_below"], cold["full_above"])
    m = m * ramp(npp, dry["npp_floor_g_m2_yr"], dry["npp_ramp_to"])
    for name, flag in (("coast", coastal(land.land)), ("river", river),
                       ("lake", lake), ("ecotone", ecotone(land.biome))):
        m = m * np.where(flag, rules[name]["bonus"], 1.0)
    return m


def world_range(year: float, unevidenced_share: float) -> Totals:
    """How many people there were in all.

    In: a year, and the share of people in regions no dated evidence tests. Out: low / central / high people.
    Source: WORLD_CURVE, figure by figure; the widening is our choice (research 0009 P8)."""
    return widen_for_unevidenced(world_totals(year), unevidenced_share, UNEVIDENCED_FACTOR)


def scale_to_world(present: np.ndarray, world: float) -> np.ndarray:
    """Make the cells add up to the world total. Only the pattern of the steps before survives, not their level.

    In: people per cell that the land and arrivals allow, and the world total. Out: people per cell.
    Source: arithmetic; the total is `world_range`'s central figure."""
    return present * (world / present.sum())


@dataclass(frozen=True)
class Step:
    year: int
    people: np.ndarray    # central curve, after the HYDE blend
    totals: Totals        # low / central / high, after the same blend
    hyde_weight: float
    potential: float      # people if every habitable cell held Tallavaara density, all regions occupied
    occupied_cells: int
    unevidenced_share: float = 0.0  # of the model's people (before the blend), in `weight_evidence: none` rows


class Model:
    def __init__(self, table: dict, dates: str = "central", climate: BeyerSteps | None = None,
                 hyde: np.ndarray | None = None, water=None, land_fn=land_at):
        self.land_fn = land_fn
        self.rules = table["habitat_rules"]
        regions = table["regions"]
        self.dates = dates
        self.region_index = assign_regions([r["bbox"] for r in regions])
        self.arrival = np.array([r["arrival_ka_bp"][dates] for r in regions], dtype=np.float64)
        self.ramp_ka = np.array([r["ramp_ka"] for r in regions], dtype=np.float64)
        self.region_ids = [r["id"] for r in regions]
        self.multiplier_curves = [r.get("density_multiplier") for r in regions]
        self.unevidenced = np.array([r.get("weight_evidence") == "none" for r in regions])
        self.hyde_after_arrival = np.array([bool(r.get("hyde_after_arrival")) for r in regions])
        self.area = grid_image.cell_areas_km2(NY, CELL_DEG, -NORTH_EDGE)[:, None]
        self._climate, self._hyde, self._water = climate, hyde, water

    @cached_property
    def climate(self) -> BeyerSteps:
        return self._climate or BeyerSteps()

    @cached_property
    def hyde(self) -> np.ndarray:
        return self._hyde if self._hyde is not None else hyde_half_degree()

    @cached_property
    def water(self) -> tuple[np.ndarray, np.ndarray]:
        return self._water or water_cells()

    def climate_npp(self, year: float) -> tuple[np.ndarray, np.ndarray]:
        """How much plants grew.

        In: a year. Out: NPP (g/m2/yr) and the coldest month's mean temperature (deg C) per cell.
        Source: climate from Beyer et al. 2020; NPP by the Miami model (Lieth 1975)."""
        c = self.climate.at(BP_ZERO - year)
        # Cells Beyer has no data for (shelf, south of 60S) borrow their neighbours' climate.
        stack = np.stack([c.bio1, c.bio12, c.coldest], axis=-1)
        t, p, cold = np.moveaxis(
            terrain_image.fill_unknown(stack, np.isfinite(c.bio1) & np.isfinite(c.bio12)), -1, 0)
        return miami_npp(t, p), cold

    def adjust_npp(self, npp: np.ndarray, year: float) -> np.ndarray:
        """Hook for a subclass to correct the climate's NPP (none here)."""
        return npp

    def potential_and_climate(self, year: float) -> tuple[np.ndarray, Land]:
        """How many foragers the land could hold with every region occupied.

        In: a year. Out: people per cell, and that year's land.
        Source: density and habitat from the steps before; ice-free land from Krapp et al. 2021 (`land_at`)."""
        land = self.land_fn(year)
        npp, cold = self.climate_npp(year)
        npp = self.adjust_npp(npp, year)
        habitat = habitat_multiplier(npp, cold, land, self.water, self.rules)
        density_km2 = forager_density(npp) / DENSITY_AREA_KM2 * habitat
        return density_km2 * land.habitable * self.area, land

    def hyde_target(self, arrived: np.ndarray, w: float) -> np.ndarray:
        """HYDE's grid as the hand-over target: `hyde_after_arrival` regions hold nobody before
        their arrival (research 0009 P9), their HYDE people given back pro rata to the rest so the
        blend's total is HYDE's. At weight 1 (10,000 BCE) it is HYDE itself, the measured image."""
        held = self.hyde_after_arrival[self.region_index] & ~arrived
        if w >= 1 or not held.any():
            return self.hyde
        kept = np.where(held, 0.0, self.hyde)
        return kept * (self.hyde.sum() / kept.sum())

    def presence(self, year: float) -> tuple[np.ndarray, np.ndarray]:
        """Who had arrived.

        In: a year. Out: the share (0..1) of its potential each cell holds, and which cells anyone had reached.
        Source: arrival dates cited per region in arrivals.yaml; ramps and multipliers there are mostly guesses."""
        age = age_ka(year)
        occ = occupancy(age, self.arrival[self.region_index], self.ramp_ka[self.region_index])
        arrived = occ > 0
        mult = np.array([density_multiplier(c, age) for c in self.multiplier_curves])[self.region_index]
        # Soften density within occupied regions without leaking across an arrival frontier.
        softened = np.clip(terrain_image.blur(occ * mult, EDGE_BLUR_CELLS), 0.0, 1.0)
        return np.where(arrived, softened, 0.0), arrived

    def hand_over(self, people: np.ndarray, arrived: np.ndarray, year: float) -> np.ndarray:
        """Join HYDE's first map without a jump.

        In: modelled people per cell, which cells were reached, a year. Out: people per cell, all HYDE by 10,000 BCE.
        Source: HYDE 3.5 at 10,000 BCE; the 4,000-year linear blend is our choice."""
        w = hyde_weight(year)
        return blend_with_hyde(people, self.hyde_target(arrived, w), w)

    def step(self, year: int) -> Step:
        potential, _ = self.potential_and_climate(year)
        present, arrived = self.presence(year)
        raw = potential * present
        if raw.sum() <= 0:
            raise ValueError(f"{year}: nobody can live anywhere in the model")

        unevidenced = float(raw[self.unevidenced[self.region_index]].sum() / raw.sum())
        totals = world_range(year, unevidenced)
        people = self.hand_over(scale_to_world(raw, totals.central), arrived, year)

        w = hyde_weight(year)
        hyde_total = float(self.hyde.sum())
        blended = Totals(*(float(blend_with_hyde(t, hyde_total, w)) for t in totals))
        return Step(year, people, blended, w, float(potential.sum()), int((people > 0).sum()), unevidenced)




def load_table(path: Path = ARRIVALS) -> dict:
    return yaml.safe_load(path.read_text())


# --- output ------------------------------------------------------------------

def encode_people(people: np.ndarray, path: Path) -> None:
    """Write the image the app reads.

    In: people per cell, a path. Out: a lossless WebP (R = high byte, G = low byte).
    Source: grid_image.py's encoding, the same as HYDE's images."""
    q = grid_image.quantise(people)
    rgb = np.zeros((*q.shape, 3), dtype=np.uint8)
    rgb[..., 0] = q >> 8
    rgb[..., 1] = q & 0xFF
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb).save(path, lossless=True, quality=100, method=6)


# The steps from evidence to number, in order.
STEPS = (Model.climate_npp, forager_density, habitat_multiplier, Model.potential_and_climate, Model.presence,
         world_range, scale_to_world, Model.hand_over, encode_people)


def sources_note() -> dict:
    return {
        "climate": "Beyer, Krapp & Manica 2020, Figshare 12293345 v4 (CC BY 4.0), "
                   "LateQuaternary_Environment.nc md5 d23abb7ce8671433ea36a2cae814ebab",
        "density": "Tallavaara, Eronen & Luoto 2018 PNAS 115:1232, NPP-only segmented fit, "
                   "Zenodo 1167852 Data_analyses.pdf md5 84e487576cf03b9668311267e8ae1a1d (CC BY 4.0)",
        "land_sea_ice": "Krapp et al. 2021 biomes (CC BY 4.0), as in terrain_image.py",
        "handover": "HYDE 3.5 population density at 10,000 BCE, summed to 0.5 degrees",
        "water": "Natural Earth 10m rivers and lakes v5.1.2 (public domain), present-day courses",
    }


def run(years: list[int], dates: str, out: Path, verify: bool) -> dict:
    model = Model(load_table(), dates)
    rows = []
    for year in years:
        s = model.step(year)
        path = out / f"humans_{year}.webp"
        encode_people(s.people, path)
        decoded = grid_image.decode(path).sum()
        if verify and abs(decoded - s.people.sum()) / s.people.sum() > DECODE_TOLERANCE:
            raise ValueError(f"{year}: decoded total {decoded:,.0f} vs {s.people.sum():,.0f}")
        rows.append(s)
        print(f"{year}: {s.totals.central:,.0f} people (range {s.totals.low:,.0f}-{s.totals.high:,.0f}), "
              f"{s.occupied_cells:,} cells, {s.people.sum() / s.potential:.1%} of potential, "
              f"hyde {s.hyde_weight:.0%}, {path.stat().st_size / 1e3:.0f} KB", flush=True)
    data = {
        "description": "MODELLED world population per slider year, not measured. Totals are "
                       "low / central / high people; the images show the central curve.",
        "dates": dates,
        "grid": {"width": NX, "height": NY, "cell_deg": CELL_DEG, "encoding": "grid_image.py"},
        "sources": sources_note(),
        "curve_anchors_m": [{"age_ka_bp": a.age_ka, "low": a.low.millions, "central": a.central.millions,
                             "high": a.high.millions} for a in WORLD_CURVE],
        "years": [s.year for s in rows],
        "low": [round(s.totals.low) for s in rows],
        "central": [round(s.totals.central) for s in rows],
        "high": [round(s.totals.high) for s in rows],
        "hyde_weight": [round(s.hyde_weight, 3) for s in rows],
        "unevidenced_share": [round(s.unevidenced_share, 3) for s in rows],
        "range_widening": {
            "rows": [r for r, none in zip(model.region_ids, model.unevidenced) if none],
            "factor": UNEVIDENCED_FACTOR,
            "rule": "unevidenced_share = the model's people (before the HYDE blend) in rows whose regional weight "
                    "no dated evidence tests (research 0009 P8). Those people could be `factor` times fewer or more: "
                    "low x (1 - share x (1 - 1/factor)), high x (1 + share x (factor - 1)), then the HYDE blend. "
                    "Central is the literature curve, unchanged.",
        },
    }
    text = json.dumps(data, separators=(",", ":")) + "\n"
    (out / "totals.json").write_text(text)
    if out == OUT and years == list(range(FIRST_YEAR, LAST_YEAR + 1, STEP)):
        WEB_TOTALS.write_text(text)  # only a full default run: a partial one would drop years
    return data


def main() -> None:
    p = argparse.ArgumentParser(description=(__doc__ or '').strip().splitlines()[0])
    p.add_argument("years", type=int, nargs="*",
                   default=list(range(FIRST_YEAR, LAST_YEAR + 1, STEP)))
    p.add_argument("--dates", choices=["central", "early", "late"], default="central",
                   help="which arrival-date column of arrivals.yaml to use")
    p.add_argument("--out", type=Path, default=OUT)
    p.add_argument("--verify", action="store_true", help="decode each image and check its total")
    a = p.parse_args()
    run(a.years, a.dates, a.out, a.verify)


if __name__ == "__main__":
    main()
