"""Sum the served people images (footsteps.willhs.me) inside boxes, per year, before and after the map's corrections.

    python3 measure.py BOXES_JSON YEARS_JSON [--cells NAME]

BOXES_JSON maps a name to a list of [west, south, east, north] boxes (a cell counts when its centre is inside one).
"before" is the image as served (HYDE 3.5); "after" is the same image through footstep-generator/world_corrections.py,
the Python port of what gridDataFrom draws (first settlement, missing islands, region totals, continental shares), read
from the tables in this tree. --cells NAME also lists every populated cell of that box set (to check that no other
country's people fall inside). Decoding is gridData.ts's: q = R << 8 | G, people = expm1(q / LEVELS * log1p(MAX_PEOPLE)).
"""

import io
import json
import math
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "footstep-generator"))
import world_corrections  # noqa: E402

BASE = "https://footsteps.willhs.me/grid"
MAX_PEOPLE = 5_000_000  # footstep-generator/grid_image.py
LEVELS = 1023


def people_image(year: int) -> np.ndarray:
    request = urllib.request.Request(f"{BASE}/humans_{year}.webp", headers={"User-Agent": "Mozilla/5.0"})  # the edge refuses urllib's
    with urllib.request.urlopen(request, timeout=60) as r:
        rgba = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGBA")).astype(np.int64)
    q = (rgba[..., 0] << 8) | rgba[..., 1]
    return np.where(q > 0, np.expm1(q / LEVELS * math.log1p(MAX_PEOPLE)), 0.0)


def mask(shape, boxes) -> np.ndarray:
    h, w = shape
    deg = 360 / w
    lat = 90 - (np.arange(h) + 0.5) * deg
    lon = -180 + (np.arange(w) + 0.5) * deg
    lon2, lat2 = np.meshgrid(lon, lat)
    m = np.zeros(shape, bool)
    for west, south, east, north in boxes:
        m |= (lon2 >= west) & (lon2 < east) & (lat2 >= south) & (lat2 < north)
    return m


def main() -> None:
    boxes, years = json.loads(sys.argv[1]), json.loads(sys.argv[2])
    cells_of = sys.argv[4] if len(sys.argv) > 4 and sys.argv[3] == "--cells" else None
    print("year\tregion\tbefore\tafter\tcells")
    for year in years:
        before = people_image(year)
        after = world_corrections.corrected_people(before, year)
        for name, bs in boxes.items():
            m = mask(before.shape, bs)
            print(f"{year}\t{name}\t{round(before[m].sum())}\t{round(after[m].sum())}\t{int((before[m] > 0).sum())}")
            if name == cells_of:
                deg = 360 / before.shape[1]
                for r, c in zip(*np.nonzero(m & (before > 0))):
                    print(f"  cell lon {-180 + (c + 0.5) * deg:.2f} lat {90 - (r + 0.5) * deg:.2f}: {before[r, c]:.0f}")


if __name__ == "__main__":
    main()
