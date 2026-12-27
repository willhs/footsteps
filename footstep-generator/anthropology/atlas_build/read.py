"""Read the build's inputs: the published population and land-use images, and the zips `fetch` puts in data/raw/."""
from __future__ import annotations

import csv
import io
import os
import re
import urllib.request
import zipfile
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
from PIL import Image

import atlas_record as anth
import data_files  # the app's own addresses
import grid_image
from atlas_build import check

ROOT = Path(__file__).resolve().parents[3]
GRID = ROOT / "data" / "tiles" / "grid"
PREHISTORY = ROOT / "data" / "tiles" / "prehistory"
USER_AGENT = "footsteps-anthropology-build"  # the site's front end refuses a bare urllib request (holocene_shares.py)
RAW = Path(os.environ.get("FOOTSTEPS_RAW") or ROOT / "data" / "raw")  # FOOTSTEPS_RAW: a scratch copy, e.g. in a job workspace

EA_ZIP = RAW / "dplace" / "dplace-dataset-ea.zip"
TEOW_ZIP = RAW / "dplace" / "dplace-dataset-teow.zip"
SESHAT_ZIP = RAW / "seshat" / "equinox.zip"
DOWNLOADS = {
    EA_ZIP: "https://github.com/D-PLACE/dplace-dataset-ea/archive/refs/heads/main.zip",
    TEOW_ZIP: "https://github.com/D-PLACE/dplace-dataset-teow/archive/refs/heads/main.zip",
    SESHAT_ZIP: "https://zenodo.org/records/6629022/files/MajidBenam/Equinox_data-1.0.zip?download=1",
}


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
    return check.one_member(str(z.filename), z.namelist(), suffix)


def read_csv(zip_path: Path, suffix: str) -> list[dict]:
    with zipfile.ZipFile(zip_path) as z, z.open(zip_member(z, suffix)) as f:
        return list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8")))


def xlsx_sheet(path: Path, sheet: str) -> list[dict]:
    """Rows of one sheet as dicts keyed by the header row (stdlib; enough for Seshat's xlsx)."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
          "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
    with zipfile.ZipFile(path) as outer:
        inner = zipfile.ZipFile(io.BytesIO(outer.read(zip_member(outer, ".xlsx"))))
    shared = [("".join(t.text or "" for t in si.iter(f"{{{ns['m']}}}t")))
              for si in ElementTree.fromstring(inner.read("xl/sharedStrings.xml")).findall("m:si", ns)]
    book = ElementTree.fromstring(inner.read("xl/workbook.xml"))
    sheets = check.in_workbook(book.find("m:sheets", ns), path, "workbook", "it lists no sheets")
    rid = check.in_workbook(next((s.get(f"{{{ns['r']}}}id") for s in sheets if s.get("name") == sheet), None),
                            path, f"sheet {sheet}", "not in the workbook")
    rels = ElementTree.fromstring(inner.read("xl/_rels/workbook.xml.rels"))
    link = check.in_workbook(next((r.get("Target") for r in rels if r.get("Id") == rid), None),
                             path, f"sheet {sheet}", "it has no target file")
    target = link.lstrip("/")
    root = ElementTree.fromstring(inner.read(target if target.startswith("xl/") else f"xl/{target}"))

    def col(ref: str) -> int:
        n = 0
        letters = check.in_workbook(re.match(r"[A-Z]+", ref), path, f"sheet {sheet}, cell {ref!r}", "its reference has no column")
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
                index = check.in_workbook(None if v is None else v.text, path, f"sheet {sheet}, cell {ref}",
                                          "a shared string with no index")
                values[col(ref)] = shared[int(index)]
            elif c.get("t") == "inlineStr":
                values[col(ref)] = "".join(t.text or "" for t in c.iter(f"{{{ns['m']}}}t"))
            elif v is not None:
                values[col(ref)] = v.text
        rows.append(values)
    header = rows[0]
    return [{header[i]: r.get(i) for i in header} for r in rows[1:]]


class Images:
    """The published population and land-use images: from the local data folders, or as served under `base` (the site)."""

    def __init__(self, base: str | None = None):
        self.base = base.rstrip("/") if base else None
        self.fetched: dict[str, bytes] = {}  # files are ~1 MB and read twice (land, then rows); decoded arrays are ~75 MB

    def read(self, name: str) -> bytes:
        if self.base:
            if name in self.fetched:
                return self.fetched[name]
            year = check.image_year(name)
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
        raise check.missing_image(name, (GRID, PREHISTORY))

    def people(self, year: int) -> np.ndarray:
        """People per cell, as the browser decodes them (grid_image.decode)."""
        with Image.open(io.BytesIO(self.read(f"humans_{year}.webp"))) as image:
            rgb = np.array(image.convert("RGB"))
        return grid_image.dequantise((rgb[..., 0].astype(np.uint16) << 8) | rgb[..., 1])

    def landuse(self, year: int) -> np.ndarray:
        with Image.open(io.BytesIO(self.read(f"landuse_{year}.png"))) as image:
            return np.asarray(image.convert("RGB"), dtype=np.float32) / 255
