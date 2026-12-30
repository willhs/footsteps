from collections.abc import Iterator
from functools import lru_cache

import numpy as np

import deep  # which arrival-table region a point is in
from claim_checks.model import Facts, Fault, entries
from claim_checks.read import ARRIVALS, CULTURE, CULTURES

SAPIENS = "H. sapiens"
HOMININ_IDS = {"Neanderthals": "neanderthals", "Denisovans": "denisovans"}  # deep_past makers -> arrivals ids


def find(facts: Facts) -> Iterator[Fault]:
    """A toolkit cannot start before its only makers arrived, or outlast them."""
    arrivals = facts.data[ARRIVALS]
    regions = arrivals["regions"]
    region_at = lru_cache(maxsize=None)(deep.region_index(regions))  # the toolkits' boxes overlap
    last = {h["id"]: h["last_ka_bp"]["late"] for h in arrivals["other_hominins"]}
    for name, row in entries(CULTURES, facts.data[CULTURES]["cultures"], CULTURE):
        if row["makers"] == [SAPIENS]:
            points = [(lat, lon) for west, south, east, north in row["bbox"]
                      for lat in np.arange(south + 0.5, north, 1.0) for lon in np.arange(west + 0.5, east, 1.0)]
            first = max((regions[region_at(lat, lon)] for lat, lon in points),
                        key=lambda region: region["arrival_ka_bp"]["early"], default=None)
            if first is None:
                continue
            earliest = first["arrival_ka_bp"]["early"]
            if row["from_ka_bp"] > earliest:
                yield Fault(CULTURES, name,
                            f"starts {row['from_ka_bp']} ka BP, but arrivals.yaml has no {SAPIENS} anywhere in its "
                            f"boxes before {earliest} ka BP",
                            f"as the source says, set `from_ka_bp` here to {earliest} or less, raise "
                            f"`arrival_ka_bp.early` of region `{first['id']}` in {ARRIVALS} to {row['from_ka_bp']} or "
                            "more, or name every kind of human that made it in `makers`")
        elif len(row["makers"]) == 1:
            kind = HOMININ_IDS.get(row["makers"][0], "")
            gone = last.get(kind)
            if gone is not None and row["to_ka_bp"] < gone:
                yield Fault(CULTURES, name,
                            f"lasts to {row['to_ka_bp']} ka BP, but arrivals.yaml has the last {row['makers'][0]} "
                            f"no later than {gone} ka BP",
                            f"as the source says, set `to_ka_bp` here to {gone} or more, lower `last_ka_bp.late` of "
                            f"`{kind}` under `other_hominins` in {ARRIVALS} to {row['to_ka_bp']} or less, or name every "
                            "kind of human that made it in `makers`")
