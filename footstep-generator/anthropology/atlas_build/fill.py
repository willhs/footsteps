"""The facts per 5 degree cell. HYDE gives people and land use; what it does not say (how people lived) is filled from the
nearest D-PLACE societies and from the Seshat sites in the cell.

    images --hyde_cells--> {CellKey: one row per era} --cell_entries--> {CellKey: {hyde, analogues, biome, seshat}}
"""
from __future__ import annotations

import re
from collections.abc import Callable
from pathlib import Path

import numpy as np

import atlas_record as anth
import grid_image
import world_corrections  # the map's corrections to HYDE, from the app's own tables
from atlas_build import read

# --- HYDE -----------------------------------------------------------------------------------

def aggregate_cells(people: np.ndarray, landuse: np.ndarray, land: np.ndarray,
                    pixel_km2: np.ndarray, cell_px: int, settled: np.ndarray) -> np.ndarray:
    """Per-pixel grids (rows north to south) -> per-cell [people, land_km2, crop, graze, irri, lived, settled].

    people: (H, W) people per pixel; landuse: (H, W, 3) shares of pixel area; land: (H, W) bool;
    pixel_km2: (H, 1) area per row. Shares are of the cell's land area. `lived` is the
    people-weighted mean pixel density: the people per km2 the average person lives among.
    `settled` comes in as people per pixel the map draws as farmers whatever their land use
    (world_corrections.settled_people) and goes out as their share of the cell's people.
    Returns (H/cell_px, W/cell_px, 7), row 0 = northernmost cell.
    """
    h, w = people.shape
    rows, cols = h // cell_px, w // cell_px

    def cell_sum(a: np.ndarray) -> np.ndarray:
        total: np.ndarray = a.reshape(rows, cell_px, cols, cell_px).sum(axis=(1, 3))
        return total

    area = np.broadcast_to(pixel_km2, (h, w))
    land_km2 = cell_sum(np.where(land, area, 0.0))
    out = np.zeros((rows, cols, 7))
    out[..., 0] = cell_sum(people)
    out[..., 6] = np.divide(cell_sum(settled), out[..., 0], out=np.zeros((rows, cols)), where=out[..., 0] > 0)
    weighted = cell_sum(people * people / area)
    out[..., 5] = np.divide(weighted, out[..., 0], out=np.zeros_like(weighted), where=out[..., 0] > 0)
    out[..., 1] = land_km2
    for i in range(3):
        km2 = cell_sum(landuse[..., i] * area)
        out[..., 2 + i] = np.divide(km2, land_km2, out=np.zeros_like(km2), where=land_km2 > 0)
    np.clip(out[..., 2:5], 0, 1, out=out[..., 2:5])
    return out


def hyde_cells(images: read.Images) -> dict[str, list]:
    """CellKey -> 30 rows of [people, land_km2, crop, graze, irri, lived, settled] for every cell with land.

    Which cells have land comes from the land use as published and the people the map draws, so islands HYDE leaves empty
    (Tahiti, the Marquesas, Rapa Nui, the Azores) have a cell; the rows from the people and land use the map draws
    (world_corrections.correct_world, gated_landuse)."""
    g = grid_image.GLOBAL_GRID
    nrows, ncols = int(g["nrows"]), int(g["ncols"])  # GLOBAL_GRID also holds floats
    cell_px = round(anth.CELL_DEG / g["cellsize"])
    pixel_km2 = grid_image.cell_areas_km2(nrows, g["cellsize"], g["yllcorner"])[:, None]
    land = np.zeros((nrows, ncols), dtype=bool)
    for year in anth.ERAS:  # land = people or land use in any era, people as the map draws them (missing islands count)
        land |= (world_corrections.corrected_people(images.people(year), year) > 0) | (images.landuse(year).max(axis=2) > 0)
    per_era = []
    for year in anth.ERAS:
        people, landuse = images.people(year), images.landuse(year)
        world = world_corrections.correct_world(people, year)
        corrected = world.dense()
        per_era.append(aggregate_cells(corrected, world_corrections.gated_landuse(landuse, year), land, pixel_km2, cell_px,
                                       world_corrections.settled_people(world)))
        print(f"HYDE {year}: {people.sum() / 1e6:,.1f}M people, {corrected.sum() / 1e6:,.1f}M as the map draws them", flush=True)
    stack = np.stack(per_era)  # (eras, rows, cols, 7)
    cells = {}
    rows, cols = stack.shape[1:3]
    for r in range(rows):
        for c in range(cols):
            if stack[0, r, c, 1] <= 0:
                continue
            key = anth.cell_of(90 - (r + 0.5) * anth.CELL_DEG, -180 + (c + 0.5) * anth.CELL_DEG)
            cells[key] = [[round(float(p)), round(float(a)), round(float(cr), 4), round(float(gr), 4),
                           round(float(ir), 4), round(float(lv), 3), round(float(se), 3)]
                          for p, a, cr, gr, ir, lv, se in stack[:, r, c]]
    return cells


# --- D-PLACE --------------------------------------------------------------------------------

EA030_SETTLEMENT = {1: "mobile camp", 2: "seasonal camp", 3: "seasonal camp", 4: "village",
                    5: "hamlet", 6: "hamlet", 7: "village", 8: "town"}
EA079_PLAN = {1: "semicircular", 2: "circular", 3: "oval", 4: "polygonal", 5: "rectangular",
              6: "courtyard"}
EA081_WALL = {1: "stone, stucco or fired brick", 2: "plaster, mud and dung or wattle and daub",
              3: "wood, poles or bamboo", 4: "bark", 5: "hides or skins", 6: "felt or cloth",
              7: "mats or wattle", 8: "grass, leaves or thatch", 9: "adobe or dried brick"}
EA083_ROOF = {1: "stone or slate", 2: "clay, mud and dung", 3: "wood or bamboo", 4: "bark",
              5: "hides or skins", 6: "felt or cloth", 7: "mats", 8: "grass, leaves or thatch",
              9: "earth or turf", 10: "ice or snow", 11: "tile or fired brick"}
# No example crops: an analogue from another continent or century would name the wrong ones.
EA029_CROP = {3: "vegetables and legumes", 4: "tree fruits", 5: "roots or tubers", 6: "cereal grains"}
EA040_ANIMALS = {2: "pigs", 3: "sheep and goats", 4: "horses or donkeys", 5: "reindeer",
                 6: "camels, llamas or alpacas", 7: "cattle, yaks or water buffalo"}
EA042_CLASS = {1: "foraging", 2: "fishing", 3: "foraging", 4: "herding", 5: "farming",
               6: "farming", 7: "farming", 9: "farming"}


Codes = dict[str, int]  # one society's Ethnographic Atlas answers, variable -> code; -1 below stands for unanswered


def dwelling(codes: Codes) -> dict[str, str | None] | None:
    plan, wall, roof = (EA079_PLAN.get(codes.get("EA079", -1)), codes.get("EA081", -1),
                        EA083_ROOF.get(codes.get("EA083", -1)))
    material: str | None
    if wall == 11 and roof:
        phrase, material = f"walls and roof of {roof}", roof
    elif EA081_WALL.get(wall) or roof:
        parts = [f"walls of {EA081_WALL[wall]}" if wall in EA081_WALL else None,
                 f"roof of {roof}" if roof else None]
        phrase, material = ", ".join(p for p in parts if p), EA081_WALL.get(wall) or roof
    else:
        return None
    noun = f"{plan} house" if plan else "house"
    return {"phrase": f"{noun}, {phrase}", "material": material}


def diet(codes: Codes) -> list[str] | None:
    items = []
    if crop := EA029_CROP.get(codes.get("EA029", -1)):
        items.append(crop)
    if animals := EA040_ANIMALS.get(codes.get("EA040", -1)):
        items.append(f"meat from {animals}")
        if codes.get("EA041") == 2:
            items.append("milk")
    return items or None


def way_class(codes: Codes) -> str | None:
    dep = {"foraging": codes.get("EA001", -1) + codes.get("EA002", -1) + 1,
           "fishing": codes.get("EA003", -1), "herding": codes.get("EA004", -1),
           "farming": codes.get("EA005", -1)}
    best = max(dep, key=dep.__getitem__)
    if dep[best] < 0:
        return EA042_CLASS.get(codes.get("EA042", -1))
    if sorted(dep.values())[-2] == dep[best]:  # a tie: the coder's dominant activity decides
        return EA042_CLASS.get(codes.get("EA042", -1), best)
    return best


def decode_societies(ea_zip: Path, teow_zip: Path) -> dict[str, dict]:
    societies = {r["ID"]: r for r in read.read_csv(ea_zip, "cldf/societies.csv")}
    codes: dict[str, Codes] = {sid: {} for sid in societies}
    for row in read.read_csv(ea_zip, "cldf/data.csv"):
        m = re.fullmatch(r"(EA\d+)-(\d+)", row["Code_ID"] or "")
        if m and row["Soc_ID"] in codes:
            codes[row["Soc_ID"]].setdefault(m.group(1), int(m.group(2)))
    biomes = {r["Soc_ID"]: r["Value"] for r in read.read_csv(teow_zip, "cldf/data.csv")
              if r["Var_ID"] == "Biome" and r["Code_ID"] != "Biome-NA"}
    out = {}
    for sid, s in societies.items():
        c = codes[sid]
        out[sid] = {
            "name": s["Name"], "glottocode": s["Glottocode"] or None,
            "lat": float(s["Latitude"]), "lon": float(s["Longitude"]),
            "year": int(s["main_focal_year"]) if s["main_focal_year"] else None,
            "region": s["region"], "class": way_class(c),
            "settlement": EA030_SETTLEMENT.get(c.get("EA030", -1)),
            "dwelling": dwelling(c), "diet": diet(c), "biome": biomes.get(sid),
        }
    return out


def distances_km(lat: np.ndarray, lon: np.ndarray, lat2: np.ndarray, lon2: np.ndarray) -> np.ndarray:
    """Great-circle km, (cells, societies)."""
    p1, p2 = np.radians(lat)[:, None], np.radians(lat2)[None, :]
    dl = np.radians(lon2)[None, :] - np.radians(lon)[:, None]
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    km: np.ndarray = 2 * grid_image.EARTH_R_KM * np.arcsin(np.sqrt(np.clip(a, 0, 1)))
    return km


def nearest(cell_keys: list[str], societies: dict[str, dict], max_km: float,
            keep: Callable[[dict], bool]) -> list:
    """Per cell: [society id, km] of the nearest society passing `keep`, or None."""
    ids = [sid for sid, s in societies.items() if keep(s)]
    if not ids:
        return [None] * len(cell_keys)
    centre = np.array([[v + anth.CELL_DEG / 2 for v in anth.south_west(k)] for k in cell_keys])
    slat = np.array([societies[i]["lat"] for i in ids])
    slon = np.array([societies[i]["lon"] for i in ids])
    d = distances_km(centre[:, 0], centre[:, 1], slat, slon)
    best = d.argmin(axis=1)
    return [[ids[b], round(float(d[i, b]))] if d[i, b] <= max_km else None for i, b in enumerate(best)]


# --- Seshat ---------------------------------------------------------------------------------

def number(v: str | None) -> float | None:
    if v is None:
        return None
    try:
        x = float(v)
    except ValueError:
        return None
    return x if x >= 0 else None  # Seshat codes missing as -999


METALS = ("Copper", "Bronze", "Iron", "Steel")


def seshat_snapshots(zip_path: Path) -> dict[str, dict[str, dict]]:
    """CellKey -> era -> {site, polity, technology} from the Seshat sites in that cell."""
    ngas = {r["NGA"]: r for r in read.xlsx_sheet(zip_path, "NGAs") if r.get("NGA")}
    polities = {r["PolID"]: r for r in read.xlsx_sheet(zip_path, "Polities") if r.get("PolID")}
    by_bucket: dict[tuple[str, int], list[dict]] = {}
    for r in read.xlsx_sheet(zip_path, "TSDat123"):
        time = float(r["Time"]) if r.get("Time") else None
        if r.get("NGA") not in ngas or time is None or not anth.HYDE_FIRST <= time <= anth.LAST_YEAR + 99:
            continue
        by_bucket.setdefault((r["NGA"], anth.era_of(min(int(time), anth.LAST_YEAR))), []).append(r)
    out: dict[str, dict[str, dict]] = {}
    for (nga, era), rows in sorted(by_bucket.items(), key=lambda kv: kv[0][1]):
        site = ngas[nga]
        names = list(dict.fromkeys(polities[r["PolID"]]["PolName"] for r in rows if r["PolID"] in polities))
        langs = list(dict.fromkeys(polities[r["PolID"]].get("Family") for r in rows if r["PolID"] in polities))

        def top(var: str) -> float | None:
            vals = [x for r in rows if (x := number(r.get(var))) is not None]
            return max(vals) if vals else None

        tech = [m.lower() for m in METALS if (top(m) or 0) >= 0.5]
        tech += [label for var, label in (("Script", "writing"), ("Market", "markets"),
                                          ("Irrigation", "irrigation systems"), ("Calendar", "calendar"))
                 if (top(var) or 0) >= 0.5]
        polity = {"names": names[:3], "language_family": next((l for l in langs if l), None),
                  "settlement_hierarchy_levels": top("SettlHier"),
                  "largest_settlement_people": top("CapPop")}
        key = anth.cell_of(float(site["Latitude"]), float(site["Longitude"]))
        out.setdefault(key, {})[str(era)] = {
            "site": f"Seshat site: {nga} ({site.get('City') or site.get('Subregion')}).",
            "polity": polity, "technology": tech or None,
        }
    return out


# --- per cell -------------------------------------------------------------------------------

WAYS = ("foraging", "fishing", "herding", "farming")  # the classes `way_class` gives, one analogue each
ANALOGUE_MAX_KM = 2500  # our choice: further than this, a society says nothing about the cell
BIOME_MAX_KM = 1000     # our choice: the same, for the ecoregion, which changes over shorter distances


def cell_entries(cells: dict[str, list]) -> tuple[dict[str, dict], dict[str, dict]]:
    """(CellKey -> its atlas entry, the D-PLACE societies those entries cite) for cells of `hyde_cells`' rows: each cell's
    HYDE rows, nearest analogue societies by way of life, nearest ecoregion and Seshat snapshots."""
    societies = decode_societies(read.EA_ZIP, read.TEOW_ZIP)
    keys = sorted(cells)

    def of_class(cls: str) -> Callable[[dict], bool]:
        return lambda s: s["class"] == cls

    analogues = {cls: nearest(keys, societies, ANALOGUE_MAX_KM, of_class(cls)) for cls in WAYS}
    biome = nearest(keys, societies, BIOME_MAX_KM, lambda s: bool(s["biome"]))
    seshat = seshat_snapshots(read.SESHAT_ZIP)
    used: set[str] = set()
    out_cells = {}
    for i, key in enumerate(keys):
        entry: dict = {"hyde": cells[key], "analogues": {c: v[i] for c, v in analogues.items() if v[i]}}
        if biome[i]:
            entry["biome"] = [societies[biome[i][0]]["biome"], biome[i][1]]
        if key in seshat:
            entry["seshat"] = seshat[key]
        used.update(v[0] for v in entry["analogues"].values())
        out_cells[key] = entry
    return out_cells, {sid: s for sid, s in societies.items() if sid in used}
