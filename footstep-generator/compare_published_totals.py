#!/usr/bin/env python3
"""How the modelled population compares with the published estimates this repo already cites. Changes nothing.

In: the images and totals.json of prehistory_population.py. Out: a Markdown table on stdout, one row per published figure:
the model's people there and then, the people the map draws after its corrections (world_corrections.py), and whether
the model falls outside the published range. Findings: docs/tasks/0042-footsteps-prehistory-population-sourced-steps/findings.md.

Left out: the 0.3-1 M and 1-3 M syntheses of research 0002, because they are ours and the world curve is built from them.

Usage: python footstep-generator/compare_published_totals.py [--images data/tiles/prehistory]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import NamedTuple

import numpy as np

import grid_image
import prehistory_population as pp
from holocene_shares import CONTINENTS, continent_map
from world_corrections import corrected_people

TIMMERMANN = pp.ROOT / "docs/research/0002-pre-hyde-population-model/timmermann2016/metrics.json"


class Published(NamedTuple):
    who: str
    ka: float  # thousands of years before 1950
    place: str  # a key of `place_masks`
    low: float  # people
    high: float
    cited: str  # where the repo cites it, and how closely the paper was read


PUBLISHED = (
    Published("Gautney & Holliday 2015, forager densities", 21, "Old World", 3.0e6, 8.3e6, "research 0002; secondhand"),
    Published("Gautney & Holliday 2015, carnivore densities", 21, "Old World", 2.1e6, 3.0e6, "research 0002; secondhand"),
    Published("McEvedy & Jones 1978; Kremer 1993", 11.95, "World", 4e6, 4e6, "research 0005; via the US Census and Jones 2001"),
    Published("Thomlinson 1975", 11.95, "World", 1e6, 10e6, "research 0005; via the US Census"),
    Published("Tallavaara et al. 2015, main run to sensitivity run", 30, "Europe", 330e3, 500e3, "research 0016; read"),
    Published("Tallavaara et al. 2015, main run to sensitivity run", 23, "Europe", 130e3, 200e3, "research 0016; read"),
    Published("Tallavaara et al. 2015, main run to sensitivity run", 13, "Europe", 410e3, 700e3, "research 0016; read"),
    Published("Ordonez & Riede 2022", 21, "Europe", 117.5e3, 117.5e3, "research 0034; through a summariser"),
    Published("Schmidt & Zimmermann 2019, from sites, 42-33 ka", 37, "Europe", 900, 3800, "research 0034; through a summariser"),
    Published("Gautney & Holliday 2015, an upper figure", 21, "Sahul", 0, 47e3, "research 0002; secondhand"),
    Published("Williams 2013, from radiocarbon dates", 30, "Australia", 5e3, 17e3, "research 0016; read"),
    Published("Williams 2013, from radiocarbon dates", 16, "Australia", 8e3, 41e3, "research 0016; read"),
    Published("Bradshaw et al. 2021, a ceiling, not an estimate", 30, "Sahul", 0, 6.5e6, "research 0016; abstract"),
)
TIMMERMANN_AGES = ("60", "40", "21", "14")  # 12 ka is HYDE on our side


def published() -> list[Published]:
    """The table above plus Timmermann & Friedrich 2016's two runs, whose totals research 0002 worked out."""
    ages = json.loads(TIMMERMANN.read_text())["ages_ka"]
    runs = [Published("Timmermann & Friedrich 2016, two runs of a model", float(age), "World",
                      *sorted(ages[age][run]["people"] for run in "ab"), "research 0002; our sum of their grid")
            for age in TIMMERMANN_AGES]
    return sorted([*PUBLISHED, *runs], key=lambda p: (p.place != "World", p.place, -p.ka))


def place_masks() -> dict[str, np.ndarray]:
    """Cells of each place: the hand-over table's continents, and arrivals.yaml's Sahul (with New Guinea)."""
    names = [name for name, _ in CONTINENTS]
    continent = continent_map(pp.NY, pp.NX)
    americas = np.isin(continent, [names.index("north_america"), names.index("south_america")])
    regions = pp.load_table()["regions"]
    region = pp.assign_regions([r["bbox"] for r in regions])
    return {"World": np.ones((pp.NY, pp.NX), dtype=bool),
            "Old World": ~americas,
            "Europe": continent == names.index("europe"),
            "Australia": continent == names.index("sahul"),  # that box stops at 11 S, so New Guinea is out
            "Sahul": region == [r["id"] for r in regions].index("sahul")}


def nearest_year(ka: float) -> int:
    """The modelled image nearest an age; HYDE's 10,000 BCE is not ours to compare, so 11,000 BCE stands in."""
    year = round((pp.BP_ZERO - ka * pp.YEARS_PER_KA) / pp.STEP) * pp.STEP
    return min(max(year, pp.FIRST_YEAR), pp.LAST_YEAR)


def verdict(ours: float, low: float, high: float) -> str:
    """Where our figure sits against a published range."""
    if ours > high:
        return f"above, x{ours / high:.2g}"
    if ours < low:
        return f"below, x{ours / low:.2g}"
    return "inside"


def thousands(people: float) -> str:
    return f"{people / 1e3:,.1f}" if people < 1e4 else f"{people / 1e3:,.0f}"


def main() -> None:
    p = argparse.ArgumentParser(description=(__doc__ or "").strip().splitlines()[0])
    p.add_argument("--images", type=Path, default=pp.OUT)
    images = p.parse_args().images
    totals = json.loads((images / "totals.json").read_text())
    masks = place_masks()

    print("| Place | ka BP | Image | Published (thousands) | Model | Verdict | Counter's range | On the map | Who | Cited in |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for row in published():
        year, mask = nearest_year(row.ka), masks[row.place]
        people = grid_image.decode(images / f"humans_{year}.webp")
        ours, drawn = people[mask].sum(), corrected_people(people, year)[mask].sum()
        i = totals["years"].index(year)
        counter = f"{thousands(totals['low'][i])}-{thousands(totals['high'][i])}" if row.place == "World" else ""
        span = thousands(row.low) if row.low == row.high else f"{thousands(row.low)}-{thousands(row.high)}"
        print(f"| {row.place} | {row.ka:g} | {-year:,} BCE | {span} | {thousands(ours)} | {verdict(ours, row.low, row.high)} "
              f"| {counter} | {thousands(drawn)} | {row.who} | {row.cited} |")


if __name__ == "__main__":
    main()
