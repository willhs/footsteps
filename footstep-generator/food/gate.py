#!/usr/bin/env python3
"""Where farming and herding were possible at all: the first HYDE era any crop, and any herd animal, had reached each 1° cell.

    poetry run python footstep-generator/food/gate.py   # -> footsteps-web/lib/domesticatesGate.json, herdAnimals.json

HYDE's land use is allocated from population with per-capita rules, so it puts cropland and grazing land where no crop or herd
animal had yet arrived (grazing in Australia before 1788, cropland in the Americas and Europe at 10,000 BCE). The web app
classes each populated cell as forager, farmer or herder from that land use (`lib/waysOfLife.ts`); this gate stops it naming
farmers where the food tables (food/crops, food/animals, research 0008) have no crop yet, or herders where they have no herd animal.

Reads only the claim tables, no data files. A 1° cell counts a domesticate from the oldest claim holding any of five points in
it (its centre and four points 0.25° in from its corners), so a 5° claim box is not missed at its edge.

Output: `{"version", "eras", "crop", "herd"}`; `crop` and `herd` are 180 strings (rows north to south, 90N first) of 360
characters (columns west to east, 180W first): the index of the first era (`A` = eras[0] ... ) or `.` for none by 1900,
run-length encoded as `<count><character>` pairs (`360.` is a row with neither).

`herdAnimals.json` is HERD_IDS, sorted: which of the food table's animals count as a herd, for the app's 5° question. A file of its
own, because domesticatesGate.json is hashed into the person cards' atlas (world_corrections.tables_digest).
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from food.animals import ANIMALS  # noqa: E402
from food.crops import CROPS  # noqa: E402
from food.model import ERAS, Taxon  # noqa: E402
from food.model import first_era as era_of_arrival  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "footsteps-web" / "lib" / "domesticatesGate.json"
HERD_OUT = OUT.with_name("herdAnimals.json")

# Animals kept in herds on grazing land. Not dogs (companions), pigs, guinea pigs or poultry, which are kept round the house.
HERD_IDS = {"sheep", "goat", "cattle", "zebu", "horse", "donkey", "dromedary", "bactrian", "llama", "water_buffalo", "reindeer"}
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij"
NONE = "."


def first_era(taxa: list[Taxon], lon0: float, lat0: float) -> int | None:
    """Index of the first era at which any of `taxa` is present somewhere in the 1° cell at (lon0, lat0) south-west corner."""
    points = [(lon0 + 0.5, lat0 + 0.5), (lon0 + 0.25, lat0 + 0.25), (lon0 + 0.75, lat0 + 0.25), (lon0 + 0.25, lat0 + 0.75), (lon0 + 0.75, lat0 + 0.75)]
    oldest = None
    for t in taxa:
        for lon, lat in points:
            a = t.arrival_ka(lon, lat)
            if a is not None and (oldest is None or a > oldest):
                oldest = a
    return era_of_arrival(oldest)


def taxa_by_cell(taxa: list[Taxon]) -> dict[tuple[int, int], list[Taxon]]:
    """The taxa with a claim box touching each 1° cell (south-west corner lon0, lat0), so `grid` asks only those for a date."""
    near: dict[tuple[int, int], list[Taxon]] = {}
    for t in taxa:
        cells = {
            (lon0, lat0)
            for c in t.claims
            for x0, x1, y0, y1 in c.boxes
            for lon0 in range(math.floor(x0), math.floor(x1) + 1)
            for lat0 in range(math.floor(y0), math.floor(y1) + 1)
        }
        for cell in cells:
            near.setdefault(cell, []).append(t)
    return near


def grid(taxa: list[Taxon]) -> list[str]:
    near = taxa_by_cell(taxa)
    rows = []
    for r in range(180):
        lat0 = 89 - r
        row = []
        for c in range(360):
            lon0 = -180 + c
            i = first_era(near.get((lon0, lat0), []), lon0, lat0)
            row.append(NONE if i is None else LETTERS[i])
        rows.append(rle("".join(row)))
    return rows


def rle(row: str) -> str:
    out, i = [], 0
    while i < len(row):
        j = i
        while j < len(row) and row[j] == row[i]:
            j += 1
        out.append(f"{j - i}{row[i]}")
        i = j
    return "".join(out)


def unrle(row: str) -> str:
    out, n = [], ""
    for ch in row:
        if ch.isdigit():
            n += ch
        else:
            out.append(ch * int(n))
            n = ""
    return "".join(out)


def build() -> dict:
    crops = [t for t in CROPS if t.kind == "crop"]
    herds = [t for t in ANIMALS if t.id in HERD_IDS]
    missing = HERD_IDS - {t.id for t in herds}
    if missing:
        raise SystemExit(f"herd animals not in the table: {sorted(missing)}")
    return {"version": 1, "eras": ERAS, "crop": grid(crops), "herd": grid(herds)}


def herd_list() -> str:
    return json.dumps(sorted(HERD_IDS), separators=(",", ":")) + "\n"


def main() -> None:
    data = build()
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    HERD_OUT.write_text(herd_list())
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB) and {HERD_OUT}")


if __name__ == "__main__":
    main()
