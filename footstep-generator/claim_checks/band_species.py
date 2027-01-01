from collections.abc import Iterator

from claim_checks.model import Facts, Fault, entries
from claim_checks.read import ARRIVALS, BANDS, HOMININ, SPECIES


def find(facts: Facts) -> Iterator[Fault]:
    known = [h["id"] for h in facts.data[ARRIVALS]["other_hominins"]]
    for name, _ in entries(BANDS, facts.data[BANDS]["species"], SPECIES):
        if name not in known:
            yield Fault(BANDS, name, f"not in other_hominins of {ARRIVALS}",
                        f"change this `id` to the one that list uses for this kind ({', '.join(known)}), or add the kind "
                        f"there from a source: {HOMININ.entry}")
