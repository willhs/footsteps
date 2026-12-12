"""The map's cited corrections to HYDE and the forager model, applied to a whole-world population image in Python.

The app corrects the people it draws in `gridDataFrom` (footsteps-web/components/footsteps/hooks/gridData.ts): islands
emptied before their first settlers and ice-age abandonments (lib/firstSettlement.ts), islands HYDE misses
(lib/missingIslands.ts), continental shares across the hand-over to HYDE (lib/holoceneShares.ts) and regional totals moved
toward published figures (lib/regionTotals.ts). Its way of life also needs a crop or herd animal to have arrived
(lib/domesticatesGate.ts). The anthropology atlas behind the person cards (anthropology/build.py, deep.py) reads the same
images, so it applies the same steps here, from the same tables, and the card and the map describe one world.

Tables, all in footsteps-web/lib/ (one source of truth):
    firstSettlement.json    islands and their first-settlement years
    holoceneShares.json     continent boxes and multipliers, 13,000-4,000 BCE (holocene_shares.py)
    domesticatesGate.json   first era any crop / herd animal reached each 1 degree cell (food/gate.py)
    worldCorrections.json   abandonments, missing islands, region totals: exported from the TS tables by
                            lib/worldCorrections.test.ts, with answers the TS gives (tests/test_world_corrections.py checks them)

Grids are whole-world, north-up, column 0 at 180 W, as grid_image.py writes them: HYDE's 5' (4320 x 2160) or the forager
model's 0.5 degree (720 x 360).
"""
from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from pathlib import Path

import numpy as np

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


TABLES = ("firstSettlement.json", "holoceneShares.json", "domesticatesGate.json", "worldCorrections.json")


def tables_digest() -> str:
    """A short hash of the four tables. The atlas stores the digest it was built with, and a test compares it with the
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


def region_factors(year: int, people: np.ndarray) -> np.ndarray | None:
    """Per-cell multipliers that move each weighted region's total toward its target, or None when no region applies."""
    height, width = people.shape
    factors = None
    for region in corrections()["region_totals"]:
        weight = region_weight_at(region, year)
        if weight == 0:
            continue
        inside = np.zeros((height, width), dtype=bool)
        for west, south, east, north in region["boxes"]:
            inside |= _inside_half_open(height, width, west, south, east, north)
        inside &= people > 0
        total = float(people[inside].sum())
        if total <= 0:
            continue
        target = total + weight * (region_target_at(region, year) - total)
        if factors is None:
            factors = np.ones((height, width), dtype=np.float64)
        factors[inside] = target / total
    return factors


# --- the people, as the map draws them (gridDataFrom) ------------------------------------------------------------------

def corrected_people(people: np.ndarray, year: int) -> np.ndarray:
    """A whole-world population image with the map's corrections, in gridDataFrom's order: unsettled cells emptied,
    missing islands filled (HYDE's grid only), then region totals (measured on the image after those two steps, HYDE's
    grid only) and continental shares, which are then scaled back to the world total they started from. The two
    multipliers never apply in the same year."""
    height, width = people.shape
    out = people.astype(np.float64, copy=True)
    if width < MIN_WORLD_WIDTH:
        return out

    out[unsettled_mask(year, height, width)] = 0

    if width == HYDE_WIDTH:
        flat = out.reshape(-1)
        for island in corrections()["missing_islands"]:
            n = island_people_at(island, year)
            cells = island_cells(island, width)
            if n >= 1 and not flat[cells].any():
                flat[cells] = n / len(cells)
        if (regions := region_factors(year, out)) is not None:
            out *= regions

    if (shares := share_factors(year, height, width)) is not None:
        # gridDataFrom: the multipliers keep the world total of the image they were fitted on, so scale back to the total
        # before them (the unsettled cells and missing islands already applied). Cells in no continent box keep their 1.
        total_before_shares = float(out.sum())
        out *= shares
        total_after_shares = float(out.sum())
        if total_after_shares > 0:
            out *= total_before_shares / total_after_shares
    return out


# --- farming and herding only where a domesticate had arrived (lib/domesticatesGate.ts) --------------------------------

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
    """1 when a crop, 2 when a herd animal (both: 3) had reached the 1 degree cell holding the point (`domesticatesBits`)."""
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


def settled_people(people: np.ndarray, year: int) -> np.ndarray:
    """Of a corrected whole-world image, the people the map draws as farmers or townspeople whatever their land use: those
    in cells of at least `settled_min_cell` where a crop had arrived, and everyone on an island first settled by farmers
    (`classifyCell`, waysOfLife.ts)."""
    crops, _ = gate_masks(year, *people.shape)
    settled = (people >= corrections()["settled_min_cell"]) | farmer_settled_mask(*people.shape)
    return np.where(crops & settled, people, 0)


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
