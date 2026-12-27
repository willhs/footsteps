"""Deal lives at random from everyone born 100,000 BCE to 1900 CE, using the map's own corrected people.

Births per year in a cell = its people x the crude birth rate of the time (PRB 2022: 80 per 1,000 to 1 CE, 60 to 1750, then falling to 40).
Prints how varied the deals are, how often two in a row match, and a few examples. Head counts before 10,000 BCE are the model's.

    .venv/bin/python docs/research/0035-step-change/deal_lives.py <data/tiles folder>
"""
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "footstep-generator"))
import grid_image  # noqa: E402
import world_corrections as wc  # noqa: E402

TILES = Path(sys.argv[1])
MODELLED = list(range(-100000, -10000, 1000))
HYDE = [*range(-10000, 0, 1000), *range(0, 2000, 100)]
YEARS = np.array(MODELLED + HYDE)
BIRTHS = ((-100000, .080), (1, .080), (2, .060), (1750, .060), (1850, .040), (1900, .040))  # PRB 2022 benchmarks, joined by straight lines
WAYS = ("forager", "farmer", "herder", "townsperson")
DEALS = 20000
KEEP = 4000  # cells kept per year, drawn by people: enough for DEALS in all
SEED = 35
# Continents by rough boxes, for the variety count only: (name, west, east, south, north), first match wins.
BOXES = (("Americas", -170, -30, -60, 75), ("Oceania", 110, 180, -50, -10), ("Europe", -25, 40, 36, 72), ("Africa", -20, 52, -36, 36),
         ("South Asia", 60, 97, 5, 36), ("East Asia", 97, 150, 20, 55), ("Southeast Asia", 92, 155, -11, 20))


def one_year(year):
    rgb = np.asarray(Image.open(TILES / f"grid/humans_{year}.webp").convert("RGB")).astype(np.uint16)
    use = np.asarray(Image.open(TILES / f"grid/landuse_{year}.png").convert("RGB")) / 255 if year >= -10000 else None
    w = wc.correct_world(grid_image.dequantise(rgb[..., 0] * 256 + rgb[..., 1]), year, use)
    total = w.people.sum()
    pick = np.random.default_rng(SEED + year + 200000).choice(len(w.people), KEEP, p=w.people / total)
    lat = 90 - (w.cells[pick] // w.width + .5) * 360 / w.width
    lon = -180 + (w.cells[pick] % w.width + .5) * 360 / w.width
    return total, np.bincount(w.ways, w.people, minlength=4) / total, np.stack([lat, lon, w.ways[pick]], 1)


def continent(lat, lon):
    return next((n for n, w, e, s, t in BOXES if w <= lon < e and s <= lat < t), "West and Central Asia")


def main():
    with ProcessPoolExecutor(3) as pool:
        totals, _, picks = zip(*pool.map(one_year, map(int, YEARS)))
    births = np.array(totals) * np.interp(YEARS, *zip(*BIRTHS))
    per_step = (births[1:] + births[:-1]) / 2 * np.diff(YEARS)
    print(f"births 100,000 BCE to 1900 CE: {per_step.sum() / 1e9:.0f} billion")
    rng = np.random.default_rng(SEED)
    step = rng.choice(len(per_step), DEALS, p=per_step / per_step.sum())
    deals = []
    for s in step:
        f = rng.random()
        lat, lon, way = picks[s + (f > .5)][rng.integers(KEEP)]
        year = int(YEARS[s] + f * (YEARS[s + 1] - YEARS[s]))
        deals.append((year, continent(lat, lon), WAYS[int(way)], lat, lon))
    age = lambda y: "before 10,000 BCE" if y < -10000 else "10,000-3000 BCE" if y < -3000 else "3000 BCE-1 CE" if y < 1 else "1-1000 CE" if y < 1000 else "1000-1900 CE"
    for label, key in (("era", lambda d: age(d[0])), ("way of life", lambda d: d[2]), ("where", lambda d: d[1])):
        print(label + ": " + ", ".join(f"{k} {v / DEALS:.0%}" for k, v in Counter(map(key, deals)).most_common()))
    # What counts as "a different life" decides the answer, so print it from the finest reading to the coarsest.
    for label, kind in (("era, where, way", lambda d: (age(d[0]), d[1], d[2])), ("where, way", lambda d: d[1:3]), ("way alone", lambda d: d[2])):
        kinds = [kind(d) for d in deals]
        ten = [len(set(kinds[i:i + 10])) for i in range(0, DEALS, 10)]
        print(f"kinds by {label}: two deals match {sum((v / DEALS) ** 2 for v in Counter(kinds).values()):.0%}; different in ten deals: median {np.median(ten):.0f}")
    for d in deals[:12]:
        print(f"  {abs(d[0])} {'BCE' if d[0] < 0 else 'CE'}, {d[1]} ({d[3]:.1f}, {d[4]:.1f}), {d[2]}")


if __name__ == "__main__":
    main()
