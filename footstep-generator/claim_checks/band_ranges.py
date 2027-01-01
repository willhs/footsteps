from collections.abc import Iterator

from claim_checks.model import Facts, Fault, box_wsen, boxes_overlap, entries
from claim_checks.read import ARRIVALS, BANDS, SPECIES


def find(facts: Facts) -> Iterator[Fault]:
    where = {h["id"]: box_wsen(h["bbox"]) for h in facts.data[ARRIVALS]["other_hominins"]}
    for name, row in entries(BANDS, facts.data[BANDS]["species"], SPECIES):
        if name not in where:  # band_species reports it
            continue
        for i, spread in enumerate(row["ranges"], 1):
            if not spread["polygon"]:  # place reports it
                continue
            lons, lats = zip(*spread["polygon"])
            if not boxes_overlap((min(lons), min(lats), max(lons), max(lats)), where[name]):
                west, south, east, north = where[name]
                yield Fault(BANDS, f"{name}, range {i}",
                            f"it lies wholly outside the box arrivals.yaml gives this kind "
                            f"(W{west} S{south} E{east} N{north})",
                            f"as the source says, move `[lon, lat]` points of this `polygon` so part of it is inside that "
                            f"box, or widen `bbox: [west, south, east, north]` of `{name}` under `other_hominins` in "
                            f"{ARRIVALS}")
