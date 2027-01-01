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

`livestockGate.json` is the same kind of grid for narrower questions about the animals (`LIVESTOCK`: a shepherd's flock, a goat, any animal
people milk, any animal people ride or harness, any animal that dates wool), which the app asks before it calls someone a shepherd
or a milker, draws a goat, has them mend tack, or draws wool, felt or goat-hair cloth (`lib/roleFacts.ts`). A file of its own for
the same reason.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from food.animals import ANIMALS  # noqa: E402
from food.crops import CROPS  # noqa: E402
from food.model import ERAS, Box, Taxon  # noqa: E402
from food.model import first_era as era_of_arrival  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "footsteps-web" / "lib" / "domesticatesGate.json"
HERD_OUT = OUT.with_name("herdAnimals.json")

# Animals kept in herds on grazing land. Not dogs (companions), pigs, guinea pigs or poultry, which are kept round the house.
HERD_IDS = {"sheep", "goat", "cattle", "zebu", "horse", "donkey", "dromedary", "bactrian", "llama", "water_buffalo", "reindeer"}
LIVESTOCK_OUT = OUT.with_name("livestockGate.json")
# Each question is a list of animal sets, best first: a cell is dated by the first set with any claim there, so a later claim of
# the animal pictured is never overruled by an earlier one of another.
# `flock`: a shepherd, drawn with a sheep. `goat`: the goat drawn beside "Herder" on the card. Each is dated by its own animal's
# claims; where a cell has none of those, by the other's, then by the cattle claims (the tables are too coarse to say a place had
# none: South India, New Zealand and South-East Asia have no sheep or goat claim). Never horses, donkeys or camels, which make
# nobody a shepherd or a goat.
# `milk`: herd animals people milk. Not llamas: D-PLACE's Ethnographic Atlas has the Inca keeping camelids (EA040) with milking
# "absence or near absence" (EA041), https://github.com/D-PLACE/dplace-dataset-ea (cldf/data.csv, read 2026-12-30).
# `mount`: animals ridden, loaded or harnessed, so there is tack to mend.
# `wool`: woven wool and felt in clothes and tents. Sheep and llamas; where a cell has neither claim, goats, then cattle, then the
# pack animals, so that a gap in the sheep claims (Japan, Korea, southern Siberia) does not take away wool that may be right.
CATTLE = {"cattle", "zebu", "water_buffalo"}
LIVESTOCK = {
    "flock": ({"sheep"}, {"goat"}, CATTLE),
    "goat": ({"goat"}, {"sheep"}, CATTLE),
    "milk": (HERD_IDS - {"llama"},),
    "mount": ({"horse", "donkey", "dromedary", "bactrian", "reindeer"},),
    "wool": ({"sheep", "llama"}, {"goat"}, CATTLE, {"horse", "donkey", "dromedary", "bactrian"}),
}
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij"
NONE = "."


DatedBox = tuple[float, Box]  # (arrival in ka, the claim box it holds in)


def oldest_first(taxa: list[Taxon]) -> list[DatedBox]:
    """Every claim box of `taxa` with its arrival date, oldest first, so the first box holding a point dates it."""
    return sorted(((c.ka, box) for t in taxa for c in t.claims for box in c.boxes), key=lambda b: b[0], reverse=True)


def in_row(boxes: list[DatedBox], lat0: int) -> list[DatedBox]:
    """The boxes that can hold a point of the 1° row at `lat0`; the order is kept."""
    return [(ka, box) for ka, box in boxes if box[2] <= lat0 + 1 and box[3] >= lat0]


def cell_era(boxes: list[DatedBox], lon0: float, lat0: float) -> int | None:
    """`first_era` for taxa already listed by `oldest_first`."""
    points = [(lon0 + 0.5, lat0 + 0.5), (lon0 + 0.25, lat0 + 0.25), (lon0 + 0.75, lat0 + 0.25), (lon0 + 0.25, lat0 + 0.75), (lon0 + 0.75, lat0 + 0.75)]
    for ka, (x0, x1, y0, y1) in boxes:
        for lon, lat in points:
            if x0 <= lon <= x1 and y0 <= lat <= y1:
                return era_of_arrival(ka)
    return None


def first_era(taxa: list[Taxon], lon0: float, lat0: float) -> int | None:
    """Index of the first era at which any of `taxa` is present somewhere in the 1° cell at (lon0, lat0) south-west corner."""
    return cell_era(oldest_first(taxa), lon0, lat0)


def grid(taxa: list[Taxon], *fallbacks: list[Taxon]) -> list[str]:
    """Each cell's first era for `taxa`; a cell none of whose claims hold them takes the first of `fallbacks` that does."""
    groups = [oldest_first(t) for t in (taxa, *fallbacks)]
    rows = []
    for r in range(180):
        lat0 = 89 - r
        near = [in_row(boxes, lat0) for boxes in groups]
        row = []
        for c in range(360):
            i = next((e for boxes in near if (e := cell_era(boxes, -180 + c, lat0)) is not None), None)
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


def build_livestock() -> dict:
    return {"version": 1, "eras": ERAS, **{key: grid(*([t for t in ANIMALS if t.id in ids] for ids in sets)) for key, sets in LIVESTOCK.items()}}


def herd_list() -> str:
    return json.dumps(sorted(HERD_IDS), separators=(",", ":")) + "\n"


def main() -> None:
    OUT.write_text(json.dumps(build(), separators=(",", ":")) + "\n")
    HERD_OUT.write_text(herd_list())
    LIVESTOCK_OUT.write_text(json.dumps(build_livestock(), separators=(",", ":")) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB), {HERD_OUT} and {LIVESTOCK_OUT} ({LIVESTOCK_OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
