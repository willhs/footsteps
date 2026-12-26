"""The map's cited corrections to HYDE and the forager model, applied to a whole-world population image in Python.

The app corrects the people it draws in named steps, run in a fixed order (CORRECTION_STEPS in
footsteps-web/components/footsteps/hooks/correctWorld.ts): islands emptied before their first settlers and ice-age
abandonments (lib/firstSettlement.ts), islands HYDE misses (lib/missingIslands.ts), the forager model's blocks spread to their
land, regional totals moved toward published figures (lib/regionTotals.ts), continental shares across the hand-over to HYDE
(lib/holoceneShares.ts), ice age people gathered into core areas (lib/coreAreas.ts) and at likely
places (lib/likelyPlaces.ts), each cell's way of life (lib/waysOfLife.ts), and the
world total kept after the shares. The anthropology atlas behind the person cards (anthropology/build.py, deep.py) reads the
same images, so it runs the same steps here (`correct_world`, CORRECTION_STEPS), from the same tables, and the card and the
map describe one world.

Tables, all in footsteps-web/lib/ (one source of truth):
    firstSettlement.json        islands and their first-settlement years
    holoceneShares.json         continent boxes and multipliers, 13,000-4,000 BCE (holocene_shares.py)
    coreAreas.json              where most ice age camps of Europe are found, by period (core_areas.py)
    likelyPlaces.json           the pattern of likely places in the rest of the ice age world (likely_places.py)
    domesticatesGate.json       first era any crop / herd animal reached each 1 degree cell (food/gate.py)
    worldCorrections.json       abandonments, missing islands, region totals: exported from the TS tables by
                                lib/worldCorrections.test.ts, with answers the TS gives (tests/test_world_corrections.py checks them)
    worldCorrectionsCheck.json  classifyCell's thresholds and answers, the first cities, a hash of every arrival, and what the map
                                draws for small synthetic worlds, cell for cell (lib/worldCorrectionsCheck.test.ts; the same test file compares)

Grids are whole-world, north-up, column 0 at 180 W, as grid_image.py writes them: HYDE's 5' (4320 x 2160) or the forager
model's 0.5 degree (720 x 360).
"""
from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import numpy as np

import grid_image  # the image's people levels (quantise, dequantise)

LIB = Path(__file__).resolve().parents[1] / "footsteps-web" / "lib"

HYDE_WIDTH = 4320  # 5' cells: grid_image.GLOBAL_GRID
# The boxes are finer than a coarse image's cells, so like the app (`sw >= 720` in gridDataFrom, MIN_WORLD_WIDTH in
# holoceneShares.ts) nothing is applied to anything coarser than the forager model's 0.5 degree grid.
MIN_WORLD_WIDTH = 720

# domesticatesGate.json: one letter per 1 degree cell, the index of the first era; '.' never.
GATE_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij"
GATE_NEVER = 255
GATE_COLS, GATE_ROWS = 360, 180

# Land-use channels, as grid_image.encode_landuse writes them (R, G, B).
CROPLAND, GRAZING, IRRIGATED = 0, 1, 2


@lru_cache(maxsize=None)
def _table(name: str) -> dict | list:
    return json.loads((LIB / name).read_text())


TABLES = ("firstSettlement.json", "holoceneShares.json", "coreAreas.json", "likelyPlaces.json", "domesticatesGate.json", "worldCorrections.json",
          "../public/climate_series.json")  # the sea level that moves the likely places


def tables_digest() -> str:
    """A short hash of the tables. The atlas stores the digest it was built with, and a test compares it with the
    tables in the tree, so a correction changed in the app without a rebuilt atlas fails CI."""
    digest = hashlib.sha256()
    for name in TABLES:
        digest.update((LIB / name).read_bytes())
    return digest.hexdigest()[:16]


def first_settlements() -> list[dict]:
    return _table("firstSettlement.json")


def corrections() -> dict:
    return _table("worldCorrections.json")


# --- grids -------------------------------------------------------------------------------------------------------------

def cell_centres(height: int, width: int) -> tuple[np.ndarray, np.ndarray]:
    """(lat per row, lon per column) of each cell's centre."""
    deg = 360 / width
    lat = 90 - (np.arange(height) + 0.5) * deg
    lon = -180 + (np.arange(width) + 0.5) * deg
    return lat, lon


def _inside_closed(height: int, width: int, west: float, east: float, south: float, north: float) -> np.ndarray:
    """Cells whose centre is in the box, edges included (unsettledCells in firstSettlement.ts)."""
    lat, lon = cell_centres(height, width)
    return ((lat >= south) & (lat <= north))[:, None] & ((lon >= west) & (lon <= east))[None, :]


def _inside_half_open(height: int, width: int, west: float, south: float, east: float, north: float) -> np.ndarray:
    """Cells whose centre is in [west, east) x [south, north) (regionTotals.ts, holoceneShares.ts)."""
    lat, lon = cell_centres(height, width)
    return ((lat >= south) & (lat < north))[:, None] & ((lon >= west) & (lon < east))[None, :]


# --- first settlement and abandonments (lib/firstSettlement.ts) ---------------------------------------------------------

def unsettled_at(lon: float, lat: float, year: int) -> bool:
    """Whether nobody should be at a point in a year: before its island's first settlers, or in an abandonment window."""
    for s in first_settlements():
        west, east, south, north = s["box"]
        if year < s["year"] and west <= lon <= east and south <= lat <= north:
            return True
    for a in corrections()["abandonments"]:
        west, east, south, north = a["box"]
        if a["from"] <= year < a["to"] and west <= lon <= east and south <= lat <= north:
            return True
    return False


def unsettled_mask(year: int, height: int, width: int) -> np.ndarray:
    """True on the cells that must be empty in `year` (`unsettledCells`)."""
    boxes = [s["box"] for s in first_settlements() if year < s["year"]]
    boxes += [a["box"] for a in corrections()["abandonments"] if a["from"] <= year < a["to"]]
    mask = np.zeros((height, width), dtype=bool)
    for west, east, south, north in boxes:
        mask |= _inside_closed(height, width, west, east, south, north)
    return mask


KM_PER_DEG = 111.195  # a degree of latitude on a sphere of 6,371 km, as the app's


def abandonment_shares(year: int, height: int, width: int) -> np.ndarray | None:
    """The share (0..1) of the model's people that stay in each cell: 0 in the regions left empty in `year`, rising to 1
    `abandonment_fade_km` outside them; None when no region was empty (`abandonmentShares`)."""
    boxes = [a["box"] for a in corrections()["abandonments"] if a["from"] <= year < a["to"]]
    if not boxes:
        return None
    lat, lon = cell_centres(height, width)
    km_per_deg_lon = KM_PER_DEG * np.cos(np.radians(lat))[:, None]
    shares = np.ones((height, width))
    for west, east, south, north in boxes:
        dy = np.maximum(np.maximum(south - lat, lat - north), 0)[:, None] * KM_PER_DEG
        dx = np.maximum(np.maximum(west - lon, lon - east), 0)[None, :] * km_per_deg_lon
        t = np.clip(np.sqrt(dx * dx + dy * dy) / corrections()["abandonment_fade_km"], 0, 1)
        shares = np.minimum(shares, t * t * (3 - 2 * t))
    return shares


# --- islands HYDE leaves empty (lib/missingIslands.ts) -----------------------------------------------------------------

def island_people_at(island: dict, year: float) -> float:
    """People on the island in `year`: 0 before the first row, linear between rows, held after the last."""
    rows = island["people"]
    if year <= rows[0][0]:
        return 0.0
    for (y0, n0), (y1, n1) in zip(rows, rows[1:]):
        if year <= y1:
            return n0 + (n1 - n0) * (year - y0) / (y1 - y0)
    return float(rows[-1][1])


def island_cells(island: dict, width: int) -> list[int]:
    """Flat indices (row * width + col) of the cells within `radius_deg` of any of the island's centres (`islandCells`)."""
    deg = 360 / width
    radius = island["radius_deg"]
    reach = int(np.ceil(radius / deg))
    out: set[int] = set()
    for lon, lat in island["centres"]:
        col0 = int(np.floor((lon + 180) / deg))
        row0 = int(np.floor((90 - lat) / deg))
        for dr in range(-reach, reach + 1):
            for dc in range(-reach, reach + 1):
                clon = -180 + (col0 + dc + 0.5) * deg
                clat = 90 - (row0 + dr + 0.5) * deg
                if (clon - lon) ** 2 + (clat - lat) ** 2 <= radius ** 2:
                    out.add((row0 + dr) * width + col0 + dc)
    return sorted(out)


# --- continental shares, 13,000-4,000 BCE (lib/holoceneShares.ts) ------------------------------------------------------

def continent_at(lon: float, lat: float) -> str | None:
    for continent in _table("holoceneShares.json")["continents"]:
        for west, south, east, north in continent["boxes"]:
            if west <= lon < east and south <= lat < north:
                return continent["id"]
    return None


def share_factors(year: int, height: int, width: int) -> np.ndarray | None:
    """One multiplier per cell for `year`, or None when the year has no row or the grid is not a whole-world one."""
    table = _table("holoceneShares.json")
    row = table["factors"].get(str(year))
    if row is None or width < MIN_WORLD_WIDTH or width != height * 2:
        return None
    factors = np.ones((height, width), dtype=np.float64)
    claimed = np.zeros((height, width), dtype=bool)  # the first continent whose box holds a cell wins
    for continent in table["continents"]:
        inside = np.zeros((height, width), dtype=bool)
        for west, south, east, north in continent["boxes"]:
            inside |= _inside_half_open(height, width, west, south, east, north)
        inside &= ~claimed
        factors[inside] = row.get(continent["id"], 1.0)
        claimed |= inside
    return factors


# --- ice age core areas (lib/coreAreas.ts) ------------------------------------------------------------------------------

PRESENT = 1950  # "before present" counts back from 1950 CE
GATHERING_LOOSENS_FROM, GATHERING_GONE_BY = -14_000, -10_000  # LOOSENS_FROM, GONE_BY


def gathering_strength(year: float) -> float:
    """How strongly people are gathered in a year: 1 is fully, 0 not at all (`gatheringStrength`)."""
    return float(np.clip((GATHERING_GONE_BY - year) / (GATHERING_GONE_BY - GATHERING_LOOSENS_FROM), 0, 1))


def period_weights(year: float) -> np.ndarray:
    """Weight of each period's areas in a year: one while it holds, two while they cross-fade (`periodWeights`)."""
    holds = [period["hold"] for period in _table("coreAreas.json")["periods"]]
    edges = [-edge for hold in holds for edge in hold]  # years after the first hold, ascending
    owners = np.repeat(np.eye(len(holds)), 2, axis=0)
    return np.array([np.interp(year - PRESENT, edges, column) for column in owners.T])


@lru_cache(maxsize=None)
def _core_area_grids() -> tuple[np.ndarray, list[np.ndarray]]:
    """(how far each cell is in the studied region, each period's areas), 0..1, flat, row 0 = north."""
    table = _table("coreAreas.json")

    def decode(rows: list[str]) -> np.ndarray:
        runs = [(int(count), 0 if letter == "." else ord(letter) - ord("A") + 1)
                for row in rows for count, letter in re.findall(r"(\d+)([.A-Z])", row)]
        counts, levels = zip(*runs)
        return np.repeat(levels, counts) / table["grid"]["levels"]

    return decode(table["region"]), [decode(period["areas"]) for period in table["periods"]]


def mapped_europe(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """How far each point is in the studied region, 0..1 (`studiedAt`)."""
    grid = _table("coreAreas.json")["grid"]
    col = np.floor((lon - grid["west"]) * grid["per_deg"]).astype(int)
    row = np.floor((grid["north"] - lat) * grid["per_deg"]).astype(int)
    inside = (col >= 0) & (col < grid["width"]) & (row >= 0) & (row < grid["height"])
    out = np.zeros(len(lon))
    out[inside] = _core_area_grids()[0][row[inside] * grid["width"] + col[inside]]
    return out


def core_area_factors(year: int, lon: np.ndarray, lat: np.ndarray, people: np.ndarray) -> np.ndarray:
    """A multiplier per cell that gathers people into the year's core areas and keeps the region's total
    (`coreAreaFactors`)."""
    table = _table("coreAreas.json")
    grid = table["grid"]
    region_grid, area_grids = _core_area_grids()
    factors = np.ones(len(people))
    col = np.floor((lon - grid["west"]) * grid["per_deg"]).astype(int)
    row = np.floor((grid["north"] - lat) * grid["per_deg"]).astype(int)
    inside_grid = np.flatnonzero((col >= 0) & (col < grid["width"]) & (row >= 0) & (row < grid["height"]))
    at = row[inside_grid] * grid["width"] + col[inside_grid]
    region = region_grid[at]
    weighted = people[inside_grid] * region
    total = float(weighted.sum())
    strength = gathering_strength(year)
    if strength == 0 or total <= 0:
        return factors

    gathered = np.zeros(len(at))
    share_inside = table["people_in_cores"]
    for weight, areas in zip(period_weights(year), area_grids):
        if weight == 0:
            continue
        area = areas[at]
        inside = float((weighted * area).sum())
        outside = total - inside
        applies = inside > 0 and outside > 0
        inside_factor = share_inside * total / inside if applies else 1.0
        outside_factor = (1 - share_inside) * total / outside if applies else 1.0
        gathered += weight * (inside_factor * area + outside_factor * (1 - area))
    factors[inside_grid] = 1 + strength * region * (gathered - 1)
    return factors


# --- likely places in the rest of the ice age world (lib/likelyPlaces.ts) -----------------------------------------------

BLOCK_ROWS, BLOCK_COLS = 360, 720  # half-degree blocks, the forager model's own cells
BLOCK_KM = KM_PER_DEG / 2


def sea_level(year: float) -> float:
    """Metres against today (`seaLevelAt`, lib/climate.ts)."""
    series = _table("../public/climate_series.json")
    return float(np.interp(year, series["years"], series["seaLevel"]["values"]))


def refuge_strength(year: float) -> float:
    """How strongly the refuges count in a year (`refugeStrength`)."""
    refuges = _table("likelyPlaces.json")["refuges"]
    bp = PRESENT - year
    start, end = refuges["bp"]
    return max(0.0, 1 - max(bp - start, end - bp, 0) / refuges["fade_years"])


@lru_cache(maxsize=None)
def _place_patterns() -> list[np.ndarray]:
    """The fixed pattern and the climate's two at every block's centre."""
    lat, lon = (np.radians(axis) for axis in cell_centres(BLOCK_ROWS, BLOCK_COLS))
    x = np.cos(lat)[:, None] * np.cos(lon)[None, :]
    y = np.cos(lat)[:, None] * np.sin(lon)[None, :]
    z = np.sin(lat)[:, None]
    waves = _table("likelyPlaces.json")["waves"]
    return [sum(amplitude * np.sin(kx * x + ky * y + kz * z + phase) for kx, ky, kz, phase, amplitude in rows)
            for rows in (waves["fixed"], *waves["climate"])]


def likely_places(year: int, cells: np.ndarray, width: int) -> np.ndarray:
    """How much each cell of a whole-world grid is part of a likely place in a year, 0..1 (`likelyPlaces`)."""
    table = _table("likelyPlaces.json")
    fixed, first, second = _place_patterns()
    share, turn = table["climate_share"], sea_level(year) / table["sea_level_turn_m"]
    likelihood = np.sqrt(1 - share**2) * fixed + share * np.cos(turn) * first + share * np.sin(turn) * second

    lat, lon = cell_centres(BLOCK_ROWS, BLOCK_COLS)
    boost = np.zeros_like(likelihood)  # the full boost at a centre, none at the radius
    for refuge in table["refuges"]["places"]:
        north = (lat - refuge["lat"])[:, None] * KM_PER_DEG
        east = (lon - refuge["lon"])[None, :] * KM_PER_DEG * np.cos(np.radians(refuge["lat"]))
        boost = np.maximum(boost, 1 - (north**2 + east**2) / refuge["radius_km"] ** 2)
    likelihood = likelihood + boost * refuge_strength(year) * table["refuges"]["boost"]

    per_block = width / BLOCK_COLS
    y = np.clip((cells // width + 0.5) / per_block - 0.5, 0, BLOCK_ROWS - 1)
    x = (cells % width + 0.5) / per_block - 0.5
    top = np.minimum(np.floor(y).astype(int), BLOCK_ROWS - 2)
    left = np.floor(x).astype(int)
    down, right = y - top, x - left
    west, east = left % BLOCK_COLS, (left + 1) % BLOCK_COLS
    value = ((1 - down) * ((1 - right) * likelihood[top, west] + right * likelihood[top, east])
             + down * ((1 - right) * likelihood[top + 1, west] + right * likelihood[top + 1, east]))
    return 1 / (1 + np.exp(-table["sharpness"] * (value - table["threshold"])))


def _nearness(step_km: float, steps: np.ndarray) -> np.ndarray:
    """Weight of a distance in steps, from 1 at 0 to 0 at the reach (`nearness`)."""
    return np.clip(1 - (steps * step_km / _table("likelyPlaces.json")["reach_km"]) ** 2, 0, None) ** 2


def _sum_down(values: np.ndarray) -> np.ndarray:
    """Each block's sum over the blocks above and below it, by nearness (`sumDown`)."""
    rows = np.arange(BLOCK_ROWS)
    return _nearness(BLOCK_KM, np.abs(rows[:, None] - rows[None, :])) @ values


def _sum_across(values: np.ndarray) -> np.ndarray:
    """Each block's sum along its own row, round the globe, by nearness at that latitude (`sumAcross`)."""
    out = np.zeros_like(values)
    lat, _ = cell_centres(BLOCK_ROWS, BLOCK_COLS)
    for row in np.flatnonzero(values.any(axis=1)):
        weights = _nearness(BLOCK_KM * np.cos(np.radians(lat[row])), np.arange(BLOCK_COLS // 2 + 1))
        for step in np.flatnonzero(weights):
            if step == 0:
                out[row] += values[row]
            elif step == BLOCK_COLS // 2:
                out[row] += weights[step] * np.roll(values[row], step)
            else:
                out[row] += weights[step] * (np.roll(values[row], step) + np.roll(values[row], -step))
    return out


def likely_place_factors(year: int, cells: np.ndarray, width: int, people: np.ndarray, mapped: np.ndarray) -> np.ndarray:
    """A multiplier per cell that gathers people outside mapped Europe at the year's likely places and keeps their total
    (`likelyPlaceFactors`)."""
    strength = gathering_strength(year)
    if strength == 0:
        return np.ones(len(cells))
    share = _table("coreAreas.json")["people_in_cores"]
    likely = likely_places(year, cells, width)
    per_block = width // BLOCK_COLS
    block = (cells // width // per_block) * BLOCK_COLS + cells % width // per_block
    shape, size = (BLOCK_ROWS, BLOCK_COLS), BLOCK_ROWS * BLOCK_COLS
    taking = people * (1 - mapped)
    in_block = np.bincount(block, taking, size).reshape(shape)
    in_places = np.bincount(block, taking * likely, size).reshape(shape)

    lat, _ = cell_centres(*shape)
    density = in_block / np.cos(np.radians(lat))[:, None]
    draw = in_places * density ** (_table("likelyPlaces.json")["density_power"] - 1)
    within_reach = _sum_across(_sum_down(draw))
    has_reach = within_reach > 0
    leavers_per_draw = np.divide(share * in_block, within_reach, out=np.zeros(shape), where=has_reach)
    arriving = _sum_down(_sum_across(leavers_per_draw)) * draw  # the same sums in the opposite order: nobody is lost
    per_place = np.divide(arriving, in_places, out=np.zeros(shape), where=in_places > 0).reshape(-1)
    stay = np.where(has_reach, 1 - share, 1.0).reshape(-1)
    return 1 + strength * (1 - mapped) * (stay[block] + per_place[block] * likely - 1)


# --- regional totals (lib/regionTotals.ts) -----------------------------------------------------------------------------

def region_weight_at(region: dict, year: float) -> float:
    """0 is HYDE's total as it is, 1 the target; linear between the listed years, 0 outside them."""
    weights = region["weights"]
    if year <= weights[0][0] or year >= weights[-1][0]:
        return 0.0
    for (y0, a), (y1, b) in zip(weights, weights[1:]):
        if year <= y1:
            return a + (b - a) * (year - y0) / (y1 - y0)
    return 0.0


def region_target_at(region: dict, year: float) -> float:
    """The published figure the region moves toward: its targets read linearly, held flat outside the first and last."""
    years, people = zip(*region["targets"])
    return float(np.interp(year, years, people))


def in_region(region: dict, lon: float, lat: float) -> bool:
    return any(west <= lon < east and south <= lat < north for west, south, east, north in region["boxes"])


def region_factors(year: int, cells: np.ndarray, people: np.ndarray, height: int, width: int) -> np.ndarray | None:
    """A multiplier per listed cell (flat indices of a whole-world grid, with their people) that moves each weighted region's
    total toward its target, or None when no region applies (`regionScales`, `mergedScales`). A cell in two regions takes the
    first one's, as the app's merged scales do (no two regions overlap today)."""
    factors = None
    claimed = np.zeros(len(cells), dtype=bool)
    deg = 360 / width
    lat = 90 - (cells // width + 0.5) * deg
    lon = -180 + (cells % width + 0.5) * deg
    for region in corrections()["region_totals"]:
        weight = region_weight_at(region, year)
        if weight == 0:
            continue
        inside = np.zeros(len(cells), dtype=bool)
        for west, south, east, north in region["boxes"]:
            inside |= (lon >= west) & (lon < east) & (lat >= south) & (lat < north)
        inside &= people > 0
        total = float(people[inside].sum())
        if total <= 0:
            continue
        target = total + weight * (region_target_at(region, year) - total)
        if factors is None:
            factors = np.ones(len(cells), dtype=np.float64)
        factors[inside & ~claimed] = target / total
        claimed |= inside
    return factors


# --- farming and herding only where a domesticate had arrived (lib/waysOfLife.ts `arrivedAt`) --------------------------

def gate_era(year: int) -> int:
    """Index of the HYDE era holding `year`, -1 before them (nothing domesticated in the modelled deep past)."""
    eras = _table("domesticatesGate.json")["eras"]
    if year < eras[0]:
        return -1
    return max(i for i, start in enumerate(eras) if start <= year)


@lru_cache(maxsize=None)
def _gate_grid(kind: str) -> np.ndarray:
    rows = _table("domesticatesGate.json")[kind]
    grid = np.full((GATE_ROWS, GATE_COLS), GATE_NEVER, dtype=np.uint8)
    for r, row in enumerate(rows):
        col, digits = 0, ""
        for ch in row:
            if ch.isdigit():
                digits += ch
                continue
            count = int(digits)
            digits = ""
            grid[r, col:col + count] = GATE_NEVER if ch == "." else GATE_LETTERS.index(ch)
            col += count
    return grid


def domesticates_bits(lon: float, lat: float, year: int) -> int:
    """1 when a crop, 2 when a herd animal (both: 3) had reached the 1 degree cell holding the point (`arrivedAt`)."""
    era = gate_era(year)
    if era < 0:
        return 0
    col = min(GATE_COLS - 1, max(0, int(np.floor(lon + 180))))
    row = min(GATE_ROWS - 1, max(0, int(np.floor(90 - lat))))
    return (1 if _gate_grid("crop")[row, col] <= era else 0) | (2 if _gate_grid("herd")[row, col] <= era else 0)


@lru_cache(maxsize=None)
def farmer_settled_mask(height: int, width: int) -> np.ndarray:
    """True on the islands whose first settlers brought farming (`farmerSettledCells`, lib/farmerIslands.ts)."""
    mask = np.zeros((height, width), dtype=bool)
    if width >= MIN_WORLD_WIDTH:
        for s in first_settlements():
            if s.get("settled_by_farmers"):
                mask |= _inside_closed(height, width, *s["box"])
        for island in corrections()["missing_islands"]:
            if island["settled_by_farmers"]:
                mask.reshape(-1)[island_cells(island, width)] = True
    mask.setflags(write=False)  # cached
    return mask


def gate_masks(year: int, height: int, width: int) -> tuple[np.ndarray, np.ndarray]:
    """(crops had arrived, herd animals had arrived) per cell of a whole-world grid, from the 1 degree cell holding its centre.
    Crops have also arrived wherever farmers were the first settlers."""
    era = gate_era(year)
    if era < 0:
        none = np.zeros((height, width), dtype=bool)
        return none, none
    lat, lon = cell_centres(height, width)
    rows = np.clip(np.floor(90 - lat).astype(int), 0, GATE_ROWS - 1)
    cols = np.clip(np.floor(lon + 180).astype(int), 0, GATE_COLS - 1)
    crops = (_gate_grid("crop")[np.ix_(rows, cols)] <= era) | farmer_settled_mask(height, width)
    herds = _gate_grid("herd")[np.ix_(rows, cols)] <= era
    return crops, herds


def arrivals(year: int) -> np.ndarray:
    """`domesticates_bits` for every 1 degree cell of the world (180 rows from the north, 360 columns from 180 W)."""
    era = gate_era(year)
    if era < 0:
        return np.zeros((GATE_ROWS, GATE_COLS), dtype=np.uint8)
    return ((_gate_grid("crop") <= era) + 2 * (_gate_grid("herd") <= era)).astype(np.uint8)


def gated_landuse(landuse: np.ndarray, year: int) -> np.ndarray:
    """HYDE's land-use shares (H, W, 3) with cropland and irrigation cleared where no crop had arrived, and grazing where
    no herd animal had: HYDE allocates land use from population, so it has grazing in Australia before 1788 and cropland
    in the Americas at 10,000 BCE (`gatedLandUse`)."""
    height, width = landuse.shape[:2]
    crops, herds = gate_masks(year, height, width)
    out = landuse.copy()
    out[..., CROPLAND] = np.where(crops, out[..., CROPLAND], 0)
    out[..., IRRIGATED] = np.where(crops, out[..., IRRIGATED], 0)
    out[..., GRAZING] = np.where(herds, out[..., GRAZING], 0)
    return out


# --- ways of life (lib/waysOfLife.ts classifyCell, lib/firstCities.ts) -------------------------------------------------

FORAGER, FARMER, HERDER, URBAN = 0, 1, 2, 3  # WayOfLife


def classification() -> dict:
    """classifyCell's thresholds and the first-cities table, exported from the TS by lib/worldCorrectionsCheck.test.ts.
    Not in tables_digest(): the atlas reads only settled_min_cell, from worldCorrections.json."""
    return _table("worldCorrectionsCheck.json")["classification"]


def first_city_years(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    """The first year a cell centred at each (lat, lon) may be a town (`firstCityYear`): the first box holding it, edges
    included, else first_cities_elsewhere."""
    rules = classification()
    years = np.full(lat.shape, float(rules["first_cities_elsewhere"]))
    decided = np.zeros(lat.shape, dtype=bool)
    for city in rules["first_cities"]:
        west, east, south, north = city["box"]
        inside = (lon >= west) & (lon <= east) & (lat >= south) & (lat <= north) & ~decided
        years[inside] = city["year"]
        decided |= inside
    return years


def classify_cells(people: np.ndarray, crop: np.ndarray, grazing: np.ndarray, can_farm: np.ndarray, can_herd: np.ndarray,
                   can_city: np.ndarray, farmer_settled: np.ndarray) -> np.ndarray:
    """`classifyCell` for arrays of cells, its rules in its order (the first that holds decides)."""
    rules = classification()
    crops = can_farm | farmer_settled
    c = np.where(crops, crop, 0.0)
    g = np.where(can_herd, grazing, 0.0)
    herd_or_mixed = np.where(crops & (people >= rules["pastoral_max_cell"]), FARMER, HERDER)
    settled = np.where(crops, FARMER, np.where(g > 0, HERDER, FORAGER))
    return np.select(
        [
            (people >= rules["urban_min_cell"]) & crops & can_city,
            c >= rules["farmer_crop_share"],
            g >= rules["herder_grazing_share"],
            people >= rules["settled_min_cell"],
            g >= rules["light_grazing_share"],
            farmer_settled | (c >= rules["light_crop_share"]),
        ],
        [URBAN, FARMER, herd_or_mixed, settled, herd_or_mixed, FARMER],
        FORAGER,
    ).astype(np.uint8)


# --- the steps, as the map runs them (components/footsteps/hooks/correctWorld.ts) ---------------------------------------

# A 0.5 degree block's 5' sub-cell is land when under this share of it is sea at the year's level (landSubcells.ts WET_EDGE).
WET_EDGE = 0.5


@dataclass
class World:
    """One year on its way through the steps. Before `spread` the people are the source image's grid; from it on they are
    the drawn cells: flat indices into a `width` x `width / 2` grid, ascending, with their people (and, from `classify`,
    their way of life)."""
    year: int
    source: np.ndarray  # people per source cell, (H, W)
    landuse: np.ndarray | None = None  # HYDE land-use shares (H, W, >= 2) on the drawn grid, or None
    sea_share: Callable[[np.ndarray], np.ndarray] | None = None  # drawn cell ids -> share that is sea at the year's level
    scale: int = 1  # drawn cells across a source cell: 6 for the forager model's 0.5 degree blocks with the terrain
    width: int = 0  # drawn grid
    cells: np.ndarray | None = None
    people: np.ndarray | None = None
    total_before_shares: float | None = None
    classified: np.ndarray | None = None  # the people `classify` read: before `renormalise`, as the map
    crops: np.ndarray | None = None  # per drawn cell: a crop had arrived (the gate, or farmer settlers)
    farmer_settled: np.ndarray | None = None
    ways: np.ndarray | None = None
    steps_run: list[str] = field(default_factory=list)

    def dense(self, values: np.ndarray | None = None) -> np.ndarray:
        """Drawn-cell values (default: the people) as a whole (width / 2, width) grid."""
        out = np.zeros(self.width * (self.width // 2))
        out[self.cells] = self.people if values is None else values
        return out.reshape(self.width // 2, self.width)


def empty_unsettled(world: World) -> None:
    """Islands before their first settlers and ice-age abandonments are emptied, people thinning out toward the latter
    (stored as the image stores people, one level; lib/firstSettlement.ts)."""
    height, width = world.source.shape
    if width < MIN_WORLD_WIDTH:
        return
    world.source[unsettled_mask(world.year, height, width)] = 0
    if (shares := abandonment_shares(world.year, height, width)) is not None:
        thinned = (shares < 1) & (world.source > 0)
        world.source[thinned] = grid_image.dequantise(grid_image.quantise(world.source[thinned] * shares[thinned]))


def fill_missing_islands(world: World) -> None:
    """Islands HYDE leaves empty get a rough count over their cells, only where the image has none (lib/missingIslands.ts),
    stored as the image stores people (one level), HYDE's grid only."""
    if world.source.shape[1] != HYDE_WIDTH:
        return
    flat = world.source.reshape(-1)
    for island in corrections()["missing_islands"]:
        n = island_people_at(island, world.year)
        cells = island_cells(island, HYDE_WIDTH)
        if n >= 1 and not flat[cells].any():
            flat[cells] = grid_image.dequantise(grid_image.quantise(np.array(n / len(cells))))


def spread(world: World) -> None:
    """The drawn cells. HYDE's (from its first year, the gate's first era) are its own cells. A forager-model block's people go to its land sub-cells at the year's sea
    level (under WET_EDGE sea), else to those with some land, else to all, equally (landSubcells.ts). Without the terrain the
    blocks stay whole: the atlas counts per block, and the map's spread keeps each block's total."""
    height, width = world.source.shape
    flat = world.source.reshape(-1)
    blocks = np.flatnonzero(flat)
    if world.sea_share is None or width >= HYDE_WIDTH or world.year >= _table("domesticatesGate.json")["eras"][0]:
        world.scale, world.width = 1, width
        world.cells, world.people = blocks, flat[blocks].copy()
        return
    scale = HYDE_WIDTH // width
    world.scale, world.width = scale, HYDE_WIDTH
    k = np.arange(scale * scale)
    rows = (blocks // width)[:, None] * scale + k // scale
    cols = (blocks % width)[:, None] * scale + k % scale
    ids = rows * HYDE_WIDTH + cols  # (blocks, sub-cells)
    share = world.sea_share(ids)
    land, some = share < WET_EDGE, share < 1
    keep = np.where(land.any(axis=1)[:, None], land, np.where(some.any(axis=1)[:, None], some, True))
    people = np.broadcast_to((flat[blocks] / keep.sum(axis=1))[:, None], ids.shape)
    order = np.argsort(ids[keep], kind="stable")
    world.cells, world.people = ids[keep][order], people[keep][order]


def scale_region_totals(world: World) -> None:
    """Regions moved toward a published figure (lib/regionTotals.ts), measured on the cells after the steps above. HYDE's
    grid only."""
    if world.width != HYDE_WIDTH or world.scale != 1:
        return
    if (factors := region_factors(world.year, world.cells, world.people, HYDE_WIDTH // 2, HYDE_WIDTH)) is not None:
        world.people = world.people * factors


def scale_continental_shares(world: World) -> None:
    """13,000-4,000 BCE: each continent's total set by one multiplier per source cell (lib/holoceneShares.ts)."""
    height, width = world.source.shape
    if (shares := share_factors(world.year, height, width)) is None:
        return
    rows, cols = divmod(world.cells, world.width)
    world.total_before_shares = float(world.people.sum())
    world.people = world.people * shares[rows // world.scale, cols // world.scale]


def gather_into_core_areas(world: World) -> None:
    """Ice age people gathered into the period's core areas in mapped Europe (lib/coreAreas.ts) and at likely places elsewhere
    (lib/likelyPlaces.ts), the forager model's years only. The areas are finer than the model's blocks, so a whole block is gathered as its 5' sub-cells, equally peopled, and summed
    (the map leaves out the ones under the sea)."""
    if world.year >= _table("domesticatesGate.json")["eras"][0] or world.source.shape[1] < MIN_WORLD_WIDTH:
        return
    split = HYDE_WIDTH // world.width
    k = np.arange(split * split)
    rows = (world.cells // world.width)[:, None] * split + k // split
    cols = (world.cells % world.width)[:, None] * split + k % split
    lat = 90 - (rows + 0.5) * (360 / HYDE_WIDTH)
    lon = -180 + (cols + 0.5) * (360 / HYDE_WIDTH)
    people = np.repeat(world.people / len(k), len(k))
    lon, lat, ids = lon.reshape(-1), lat.reshape(-1), (rows * HYDE_WIDTH + cols).reshape(-1)
    factors = (core_area_factors(world.year, lon, lat, people) - 1
               + likely_place_factors(world.year, ids, HYDE_WIDTH, people, mapped_europe(lon, lat)))
    world.people = (people * factors).reshape(-1, len(k)).sum(axis=1)


def classify(world: World) -> None:
    """Each drawn cell's way of life (`classifyCell`): its people now, HYDE land use, the domesticates gate at its centre
    (nothing before HYDE's first year), crops brought by farmer settlers, and whether towns had begun."""
    height = world.width // 2
    lat = 90 - (world.cells // world.width + 0.5) * (360 / world.width)
    lon = -180 + (world.cells % world.width + 0.5) * (360 / world.width)
    era = gate_era(world.year)
    if era < 0:
        can_farm = can_herd = np.zeros(len(world.cells), dtype=bool)
    else:
        rows = np.clip(np.floor(90 - lat).astype(int), 0, GATE_ROWS - 1)
        cols = np.clip(np.floor(lon + 180).astype(int), 0, GATE_COLS - 1)
        can_farm = _gate_grid("crop")[rows, cols] <= era
        can_herd = _gate_grid("herd")[rows, cols] <= era
    # Nobody farms before HYDE's first year, on the settlers' islands either (`waysIn`).
    farmers = farmer_settled_mask(height, world.width).reshape(-1)[world.cells] & (era >= 0)
    if world.landuse is not None:
        use = world.landuse.reshape(-1, world.landuse.shape[-1])[world.cells]
        crop, grazing = use[:, CROPLAND], use[:, GRAZING]
    else:
        crop = grazing = np.zeros(len(world.cells))
    people = world.people
    can_city = (people < classification()["urban_min_cell"]) | (world.year >= first_city_years(lat, lon))
    world.classified = people.copy()
    world.crops = can_farm | farmers
    world.farmer_settled = farmers
    world.ways = classify_cells(people, crop, grazing, can_farm, can_herd, can_city, farmers)


def renormalise(world: World) -> None:
    """The continental multipliers keep the world total of the image they were fitted on; scale back so any image keeps its
    own. After `classify`, as the map: the way of life reads the people before this near-1 world-wide constant."""
    if world.total_before_shares is None:
        return
    after = float(world.people.sum())
    if after > 0:
        world.people = world.people * (world.total_before_shares / after)


# The map's order (correctWorld.ts CORRECTION_STEPS): worldCorrectionsCheck.json lists it and a test compares.
CORRECTION_STEPS: tuple[tuple[str, Callable[[World], None]], ...] = (
    ("unsettled", empty_unsettled),
    ("missingIslands", fill_missing_islands),
    ("spread", spread),
    ("regionTotals", scale_region_totals),
    ("continentalShares", scale_continental_shares),
    ("coreAreas", gather_into_core_areas),
    ("classify", classify),
    ("renormalise", renormalise),
)


def correct_world(people: np.ndarray, year: int, landuse: np.ndarray | None = None,
                  sea_share: Callable[[np.ndarray], np.ndarray] | None = None) -> World:
    """A whole-world population image (people per cell) through every step, in order. Each step skips what it does not
    apply to, as the map's do: the tables' boxes are finer than a grid coarser than the forager model's 0.5 degrees."""
    world = World(year=year, source=people.astype(np.float64, copy=True), landuse=landuse, sea_share=sea_share)
    for name, step in CORRECTION_STEPS:
        step(world)
        world.steps_run.append(name)
    return world


def corrected_people(people: np.ndarray, year: int) -> np.ndarray:
    """The people the map draws, on the image's own grid (a forager-model block whole: the map's spread keeps its total)."""
    return correct_world(people, year).dense()


def settled_people(world: World) -> np.ndarray:
    """On the image's grid, the people the map draws as farmers or townspeople whatever their land use: in cells where a crop
    had arrived that held at least `settled_min_cell` when classified, and everyone on an island first settled by farmers
    (`classifyCell`, waysOfLife.ts)."""
    settled = world.crops & ((world.classified >= corrections()["settled_min_cell"]) | world.farmer_settled)
    return world.dense(np.where(settled, world.people, 0.0))
