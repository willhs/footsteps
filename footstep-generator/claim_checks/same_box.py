from collections.abc import Iterator

from claim_checks.model import Box, Facts, Fault, box_wsen, entries
from claim_checks.read import ARRIVALS, REGION


def find(facts: Facts) -> Iterator[Fault]:
    """Arrival regions may overlap (the first box wins), but two with exactly the same box must give it the same dates."""
    seen: dict[Box, tuple[str, dict]] = {}
    for name, row in entries(ARRIVALS, facts.data[ARRIVALS]["regions"], REGION):
        other, dates = seen.setdefault(box_wsen(row["bbox"]), (name, row["arrival_ka_bp"]))
        if dates != row["arrival_ka_bp"]:
            yield Fault(ARRIVALS, f"{other} and {name}",
                        f"two different arrival dates for the same box ({dates} and {row['arrival_ka_bp']})",
                        "keep one region and delete the other, give both the same `arrival_ka_bp: {central, early, "
                        "late}`, or change one `bbox: [west, south, east, north]`, as the sources say")
