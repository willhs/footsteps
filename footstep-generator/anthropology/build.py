#!/usr/bin/env python3
"""Build the anthropology atlas the day API serves (see README.md beside this file).

    poetry run python footstep-generator/anthropology/build.py fetch   # download D-PLACE, Seshat
    poetry run python footstep-generator/anthropology/build.py         # write the atlas
    poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me
                                                                       # refresh only the head counts and land use

Inputs: data/tiles/grid/humans_{year}.webp and landuse_{year}.png (grid_image.py), or the same files as served
(`--base`), and the zips `fetch` puts in data/raw/. The people and land use get the map's corrections first
(world_corrections.py: first settlement, missing islands, regional totals, continental shares, the domesticates gate), so
the person card's way of life and head count agree with the map. Output: deploy/budgie/api/anthropology.json.gz. The deep-past section
(before 10,000 BCE) is added by deep.py, which can also be run alone on the existing file.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import os
import re
import sys
import urllib.request
import zipfile
from collections.abc import Callable
from datetime import date
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(ROOT / "deploy" / "budgie" / "api"))
import atlas_record as anth  # noqa: E402  the runtime shares eras, cells and source names
import data_files  # noqa: E402  the app's own addresses
import grid_image  # noqa: E402
import world_corrections  # noqa: E402  the map's corrections to HYDE, from the app's own tables

GRID = ROOT / "data" / "tiles" / "grid"
PREHISTORY = ROOT / "data" / "tiles" / "prehistory"
USER_AGENT = "footsteps-anthropology-build"  # the site's front end refuses a bare urllib request (holocene_shares.py)
RAW = Path(os.environ.get("FOOTSTEPS_RAW") or ROOT / "data" / "raw")  # FOOTSTEPS_RAW: a scratch copy, e.g. in a job workspace
OUT = ROOT / "deploy" / "budgie" / "api" / "anthropology.json.gz"
VERSION = 1

DOWNLOADS = {
    RAW / "dplace" / "dplace-dataset-ea.zip": "https://github.com/D-PLACE/dplace-dataset-ea/archive/refs/heads/main.zip",
    RAW / "dplace" / "dplace-dataset-teow.zip": "https://github.com/D-PLACE/dplace-dataset-teow/archive/refs/heads/main.zip",
    RAW / "seshat" / "equinox.zip": "https://zenodo.org/records/6629022/files/MajidBenam/Equinox_data-1.0.zip?download=1",
}

SOURCES = {
    anth.HYDE: {
        "what": "Population and land use (cropland, grazing, irrigation) per 5 arc-min cell, 10,000 BCE-1900.",
        "url": "https://landuse.sites.uu.nl/hyde-project/",
        "licence": "Open data; cite Klein Goldewijk et al., HYDE 3 (Utrecht University / PBL).",
    },
    anth.EA: {
        "what": "Murdock's Ethnographic Atlas, 1,291 societies, ethnographic present (mostly 1850-1950).",
        "url": "https://github.com/D-PLACE/dplace-dataset-ea",
        "licence": "CC BY-NC 4.0 (Kirby et al. 2016, D-PLACE).",
    },
    anth.TEOW: {
        "what": "Terrestrial ecoregion and biome at each D-PLACE society (Olson et al. 2001), present day.",
        "url": "https://github.com/D-PLACE/dplace-dataset-teow",
        "licence": "CC BY-NC 4.0 (D-PLACE).",
    },
    anth.SESHAT: {
        "what": "Seshat Global History Databank, Equinox 2020 release: 35 sites, polities per century.",
        "url": "https://zenodo.org/records/6629022",
        "licence": "CC BY-NC-SA 4.0 (Turchin et al., Seshat). This atlas inherits CC BY-NC-SA.",
    },
    anth.MODEL: {
        "what": "Gap-filled on first request by Claude Haiku via OpenRouter, from the real facts above.",
        "url": "",
        "licence": "Generated text; speculative.",
    },
}


# --- download -------------------------------------------------------------------------------

def fetch(downloads: dict[Path, str] = DOWNLOADS) -> None:
    for path, url in downloads.items():
        if path.exists():
            print(f"have {path}")
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=120) as res:
            path.write_bytes(res.read())
        print(f"fetched {path} ({path.stat().st_size / 1e6:.1f} MB)")


def zip_member(z: zipfile.ZipFile, suffix: str) -> str:
    names = [n for n in z.namelist() if n.endswith(suffix)]
    if len(names) != 1:
        raise ValueError(f"{z.filename}: expected one {suffix}, found {names}")
    return names[0]


def read_csv(zip_path: Path, suffix: str) -> list[dict]:
    with zipfile.ZipFile(zip_path) as z, z.open(zip_member(z, suffix)) as f:
        return list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8")))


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


class Images:
    """The published population and land-use images: from the local data folders, or as served under `base` (the site)."""

    def __init__(self, base: str | None = None):
        self.base = base.rstrip("/") if base else None
        self.fetched: dict[str, bytes] = {}  # files are ~1 MB and read twice (land, then rows); decoded arrays are ~75 MB

    def read(self, name: str) -> bytes:
        if self.base:
            if name in self.fetched:
                return self.fetched[name]
            dated = re.search(r"_(-?\d+)\.", name)
            assert dated, f"no year in image name {name!r}"
            year = int(dated.group(1))
            # What the app asks for, ?v= and all: the edge keeps old copies of reused URLs.
            dataset = "hydeGrids" if year >= anth.HYDE_FIRST else "modelledGrids"
            address = data_files.url(dataset, "people" if name.startswith("humans_") else "landUse", year=year)
            request = urllib.request.Request(f"{self.base}{address}", headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(request) as response:
                self.fetched[name] = response.read()
            return self.fetched[name]
        for folder in (GRID, PREHISTORY):
            if (folder / name).exists():
                return (folder / name).read_bytes()
        raise FileNotFoundError(f"{name} not in {GRID} or {PREHISTORY}; pass --base")

    def people(self, year: int) -> np.ndarray:
        """People per cell, as the browser decodes them (grid_image.decode)."""
        with Image.open(io.BytesIO(self.read(f"humans_{year}.webp"))) as image:
            rgb = np.array(image.convert("RGB"))
        return grid_image.dequantise((rgb[..., 0].astype(np.uint16) << 8) | rgb[..., 1])

    def landuse(self, year: int) -> np.ndarray:
        with Image.open(io.BytesIO(self.read(f"landuse_{year}.png"))) as image:
            return np.asarray(image.convert("RGB"), dtype=np.float32) / 255


def hyde_cells(images: Images | None = None) -> dict[str, list]:
    """CellKey -> 30 rows of [people, land_km2, crop, graze, irri, lived, settled] for every cell with land.

    Which cells have land comes from the land use as published and the people the map draws, so islands HYDE leaves empty
    (Tahiti, the Marquesas, Rapa Nui, the Azores) have a cell; the rows from the people and land use the map draws
    (world_corrections.correct_world, gated_landuse)."""
    images = images or Images()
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
            key = f"{90 - (r + 1) * anth.CELL_DEG},{-180 + c * anth.CELL_DEG}"
            cells[key] = [[round(float(p)), round(float(a)), round(float(cr), 4), round(float(gr), 4),
                           round(float(ir), 4), round(float(lv), 3), round(float(se), 3)]
                          for p, a, cr, gr, ir, lv, se in stack[:, r, c]]
    return cells


def refresh_people(atlas: dict, images: Images) -> dict:
    """Replace only the head counts and land use (each cell's `hyde` rows, and `people` in the deep past) from the images,
    keeping the D-PLACE, Seshat, climate and language parts. Cells the images newly reach (islands the map fills that HYDE
    leaves empty) are added, with their analogues, ecoregion, Seshat and languages, and no deep-past entry: nobody lived
    there before the map's first rows. A cell that has gone from the images is refused: rebuild the whole atlas."""
    import deep  # noqa: PLC0415  (deep imports this module's neighbours; only needed here)
    import languages  # noqa: PLC0415
    cells = hyde_cells(images)
    if gone := set(atlas["cells"]) - set(cells):
        raise SystemExit(f"land cells gone from the images ({sorted(gone)[:3]}...): rebuild the whole atlas (build.py)")
    for key, rows in cells.items():
        if key in atlas["cells"]:
            atlas["cells"][key]["hyde"] = rows
    if added := {key: rows for key, rows in cells.items() if key not in atlas["cells"]}:
        entries, societies = cell_entries(added)
        atlas["cells"].update(entries)
        atlas["societies"].update(societies)
        atlas["cells"] = dict(sorted(atlas["cells"].items()))
        languages.add_to(atlas, RAW)  # per cell from Glottolog alone, so the cells already there come out the same
        print(f"added {len(added)} cells: {', '.join(sorted(added))}", flush=True)
    if atlas.get("deep"):
        deep.refresh_people(atlas["deep"], images.people)
    atlas["corrections"] = world_corrections.tables_digest()
    atlas["built"] = date.today().isoformat()
    return atlas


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
    societies = {r["ID"]: r for r in read_csv(ea_zip, "cldf/societies.csv")}
    codes: dict[str, Codes] = {sid: {} for sid in societies}
    for row in read_csv(ea_zip, "cldf/data.csv"):
        m = re.fullmatch(r"(EA\d+)-(\d+)", row["Code_ID"] or "")
        if m and row["Soc_ID"] in codes:
            codes[row["Soc_ID"]].setdefault(m.group(1), int(m.group(2)))
    biomes = {r["Soc_ID"]: r["Value"] for r in read_csv(teow_zip, "cldf/data.csv")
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
    centre = np.array([[int(v) + anth.CELL_DEG / 2 for v in k.split(",")] for k in cell_keys])
    slat = np.array([societies[i]["lat"] for i in ids])
    slon = np.array([societies[i]["lon"] for i in ids])
    d = distances_km(centre[:, 0], centre[:, 1], slat, slon)
    best = d.argmin(axis=1)
    return [[ids[b], round(float(d[i, b]))] if d[i, b] <= max_km else None for i, b in enumerate(best)]


# --- Seshat ---------------------------------------------------------------------------------

def xlsx_sheet(path: Path, sheet: str) -> list[dict]:
    """Rows of one sheet as dicts keyed by the header row (stdlib; enough for Seshat's xlsx)."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
          "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
    with zipfile.ZipFile(path) as outer:
        inner = zipfile.ZipFile(io.BytesIO(outer.read(zip_member(outer, ".xlsx"))))
    shared = [("".join(t.text or "" for t in si.iter(f"{{{ns['m']}}}t")))
              for si in ElementTree.fromstring(inner.read("xl/sharedStrings.xml")).findall("m:si", ns)]
    book = ElementTree.fromstring(inner.read("xl/workbook.xml"))
    sheets = book.find("m:sheets", ns)
    assert sheets is not None, f"{path}: workbook lists no sheets"
    rid = next(s.get(f"{{{ns['r']}}}id") for s in sheets if s.get("name") == sheet)
    rels = ElementTree.fromstring(inner.read("xl/_rels/workbook.xml.rels"))
    link = next(r.get("Target") for r in rels if r.get("Id") == rid)
    assert link is not None, f"{path}: sheet {sheet} has no target"
    target = link.lstrip("/")
    root = ElementTree.fromstring(inner.read(target if target.startswith("xl/") else f"xl/{target}"))

    def col(ref: str) -> int:
        n = 0
        letters = re.match(r"[A-Z]+", ref)
        assert letters, f"{path}: cell reference {ref!r} has no column"
        for ch in letters.group():
            n = n * 26 + ord(ch) - 64
        return n - 1

    rows = []
    for row in root.iter(f"{{{ns['m']}}}row"):
        values: dict[int, str | None] = {}
        for c in row.findall("m:c", ns):
            v = c.find("m:v", ns)
            ref = c.get("r", "")
            if c.get("t") == "s":
                assert v is not None and v.text, f"{path}: shared-string cell {ref} has no index"
                values[col(ref)] = shared[int(v.text)]
            elif c.get("t") == "inlineStr":
                values[col(ref)] = "".join(t.text or "" for t in c.iter(f"{{{ns['m']}}}t"))
            elif v is not None:
                values[col(ref)] = v.text
        rows.append(values)
    header = rows[0]
    return [{header[i]: r.get(i) for i in header} for r in rows[1:]]


def number(v: str | None) -> float | None:
    if v is None:
        return None
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x >= 0 else None  # Seshat codes missing as -999


METALS = ("Copper", "Bronze", "Iron", "Steel")


def seshat_snapshots(zip_path: Path) -> dict[str, dict[str, dict]]:
    """CellKey -> era -> {site, polity, technology} from the Seshat sites in that cell."""
    ngas = {r["NGA"]: r for r in xlsx_sheet(zip_path, "NGAs") if r.get("NGA")}
    polities = {r["PolID"]: r for r in xlsx_sheet(zip_path, "Polities") if r.get("PolID")}
    by_bucket: dict[tuple[str, int], list[dict]] = {}
    for r in xlsx_sheet(zip_path, "TSDat123"):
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


# --- assemble -------------------------------------------------------------------------------

def cell_entries(cells: dict[str, list]) -> tuple[dict[str, dict], dict[str, dict]]:
    """(CellKey -> its atlas entry, the D-PLACE societies those entries cite) for cells of `hyde_cells`' rows: each cell's
    HYDE rows, nearest analogue societies by way of life, nearest ecoregion and Seshat snapshots."""
    societies = decode_societies(RAW / "dplace" / "dplace-dataset-ea.zip", RAW / "dplace" / "dplace-dataset-teow.zip")
    keys = sorted(cells)

    def of_class(cls: str) -> Callable[[dict], bool]:
        return lambda s: s["class"] == cls

    analogues = {cls: nearest(keys, societies, 2500, of_class(cls))
                 for cls in ("foraging", "fishing", "herding", "farming")}
    biome = nearest(keys, societies, 1000, lambda s: bool(s["biome"]))
    seshat = seshat_snapshots(RAW / "seshat" / "equinox.zip")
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


def build(images: Images | None = None) -> dict:
    out_cells, used_societies = cell_entries(hyde_cells(images))
    return {
        "version": VERSION, "built": date.today().isoformat(), "cell_deg": anth.CELL_DEG,
        "eras": anth.ERAS, "licence": "CC BY-NC-SA 4.0 (derived from the sources below)",
        "sources": SOURCES,
        "corrections": world_corrections.tables_digest(),  # the map's correction tables these counts were built with
        "societies": used_societies,
        "cells": out_cells,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", nargs="?", choices=["fetch", "build", "people"], default="build")
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--base", help="read the population and land-use images from this site (e.g. https://footsteps.willhs.me)")
    args = parser.parse_args()
    if args.command == "fetch":
        return fetch()
    images = Images(args.base)
    if args.command == "people":
        atlas = refresh_people(json.loads(gzip.decompress(args.out.read_bytes())), images)
    else:
        atlas = build(images)
        import deep  # the 100,000-11,000 BCE section; needs the habitat, prehistory and fauna data (see deep.py)
        import languages  # the ~1500 CE language baseline; needs data/raw/glottolog (languages.py fetch)
        atlas = languages.add_to(deep.add_to(atlas, images.people), RAW)
    cells: dict[str, dict] = atlas["cells"]
    args.out.write_bytes(gzip.compress(json.dumps(atlas, separators=(",", ":")).encode(), mtime=0))
    print(f"{len(atlas['cells'])} land cells, {len(atlas['societies'])} societies, "
          f"{sum('seshat' in c for c in cells.values())} Seshat cells -> "
          f"{args.out} ({args.out.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
