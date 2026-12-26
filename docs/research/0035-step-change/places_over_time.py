"""If you stood in one place while 100,000 years ran past, would enough happen, and would places differ?

Samples spots (by where people live in 1900, and evenly over land) and reads, for each of the map's 120 people years, the
landscape (the ground view's nine, or sea) and what the people there did, after the map's own corrections. Neighbouring
years that read the same are one "moment". A state is dropped if it does not last MIN_STEPS steps, so flicker between two
similar biomes is not counted as history.

    .venv/bin/python docs/research/0035-step-change/places_over_time.py <data/tiles folder>
"""
import json
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "footstep-generator"))
import grid_image  # noqa: E402
import world_corrections as wc  # noqa: E402

TILES = Path(sys.argv[1])
MODELLED = list(range(-100000, -10000, 1000))
HYDE = [*range(-10000, 0, 1000), *range(0, 2000, 100)]
YEARS = MODELLED + HYDE
SPOTS = 1000
SEED = 35
MIN_STEPS = 2  # a state must last this many of the map's steps
BAND = 25      # people in the 0.5 degree block (~55 km) for the spot to count as peopled: one band
ROWS, COLS = 360, 720

META = json.loads((ROOT / "footsteps-web/public/habitat_meta.json").read_text())
LANDSCAPES = json.loads((ROOT / "footsteps-web/lib/groundScenes.json").read_text())["landscapes"]
NAMED = {"London": (51.5, -0.12), "Rome": (41.9, 12.5), "Cairo": (30.05, 31.25), "Delhi": (28.6, 77.2), "Beijing": (39.9, 116.4),
         "Lagos": (6.6, 3.4), "Mexico City": (19.4, -99.1), "New York": (40.75, -74.0), "Wellington": (-41.25, 174.9), "Sydney": (-33.8, 150.9)}


def biome_landscapes():
    names = next(v for v in META.values() if isinstance(v, (list, dict)) and "Shrub tundra" in str(v))
    items = names.items() if isinstance(names, dict) else enumerate(names)
    by_name = {b: k for k, v in LANDSCAPES.items() for b in v.get("biomes", [])}
    out = {0: "sea", 28: "ice"}
    for i, n in items:
        if n in by_name:
            out[int(i)] = by_name[n]
    return out


def one_year(year):
    """(landscape code, people in the block, way of life) per 0.5 degree block."""
    ka = min(102, max(0, round((1950 - year) / 1000)))
    biome = np.asarray(Image.open(TILES / f"habitat/bp_{ka}.webp").convert("RGB"))[..., 0]
    rgb = np.asarray(Image.open(TILES / f"grid/humans_{year}.webp").convert("RGB")).astype(np.uint16)
    people = grid_image.dequantise(rgb[..., 0] * 256 + rgb[..., 1])
    use = None
    if year >= -10000:
        use = np.asarray(Image.open(TILES / f"grid/landuse_{year}.png").convert("RGB")) / 255
    world = wc.correct_world(people, year, use)
    k = world.width // COLS
    block = lambda v: world.dense(v).reshape(ROWS, k, COLS, k).sum(axis=(1, 3))
    by_way = np.stack([block(world.people * (world.ways == w)) for w in (wc.FORAGER, wc.FARMER, wc.HERDER, wc.URBAN)])
    return biome, by_way.sum(axis=0), by_way.argmax(axis=0)


def moments(states):
    """The states in order, each lasting MIN_STEPS steps, neighbours that read the same joined."""
    runs = []
    for s in states:
        if runs and runs[-1][0] == s:
            runs[-1][1] += 1
        else:
            runs.append([s, 1])
    out = []
    for s, n in runs:
        if n >= MIN_STEPS and (not out or out[-1] != s):
            out.append(s)
    return tuple(out)


def summary(label, seqs):
    count = np.array([len(m) for m in seqs])
    same = sum(c * (c - 1) for c in Counter(seqs).values()) / (len(seqs) * (len(seqs) - 1))
    scenes = np.array([len({s[0] for s in m}) for m in seqs])
    print(f"{label}: moments median {np.median(count):.0f}, 10th-90th {np.percentile(count, 10):.0f}-{np.percentile(count, 90):.0f}; "
          f"with 5 or more {np.mean(count >= 5):.0%}; landscapes median {np.median(scenes):.0f}, only one {np.mean(scenes <= 1):.0%}; "
          f"distinct histories {len(set(seqs))} of {len(seqs)}, two spots match {same:.1%}")


def main():
    with ProcessPoolExecutor(3) as pool:
        biome, people, way = (np.stack(a) for a in zip(*pool.map(one_year, YEARS)))
    scape, doing = biome_landscapes(), ["foraging", "farming", "herding", "town"]
    lat = np.cos(np.radians(90 - (np.arange(ROWS) + 0.5) / 2))[:, None] * np.ones((1, COLS))
    land = (biome[-1] > 0) & (biome[-1] < 28)
    rng = np.random.default_rng(SEED)

    def states(r, c):
        return [(scape.get(int(biome[t, r, c]), "other"), doing[way[t, r, c]] if people[t, r, c] >= BAND else "nobody") for t in range(len(YEARS))]

    for label, weight in (("by people in 1900", people[-1] * land), ("evenly over land", lat * land)):
        ids = rng.choice(ROWS * COLS, SPOTS, p=(weight / weight.sum()).ravel())
        all_states = [states(*divmod(int(i), COLS)) for i in ids]
        summary(label, [moments(s) for s in all_states])
        summary("  landscape alone", [moments([(x[0], "") for x in s]) for s in all_states])
        empty = np.mean([[x[1] == "nobody" for x in s] for s in all_states], axis=0)
        n = len(MODELLED)
        print(f"  nobody there: {empty[:n].mean():.0%} of steps before 10,000 BCE, {empty[n:].mean():.0%} after")
    for name, (la, lo) in NAMED.items():
        m = moments(states(int((90 - la) * 2), int((lo + 180) * 2)))
        print(f"{name} ({len(m)}): " + " > ".join(f"{a}/{b}" for a, b in m))


if __name__ == "__main__":
    main()
