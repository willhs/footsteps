from collections.abc import Iterator
from itertools import combinations

from claim_checks.model import Claim, Facts, Fault, boxes_overlap


def span(claim: Claim) -> str:
    first, last = claim.years
    return f"{first:g}" if first == last else f"{first:g} to {last:g}"


def find(facts: Facts) -> Iterator[Fault]:
    """Claims about the same people agree where their places and times meet."""
    for a, b in combinations((c for c in facts.claims if c.about), 2):
        if (a.file, a.about) != (b.file, b.about):
            continue
        if a.boxes and b.boxes and not any(boxes_overlap(x, y) for x in a.boxes for y in b.boxes):
            continue
        if a.years is None or b.years is None:
            meet = True
        else:
            meet = a.years[0] <= b.years[1] and b.years[0] <= a.years[1]
        both = f"{a.entry} and {b.entry}"
        if a.says is None:  # the dates are the claim; a wider or narrower area is another movement (a second wave)
            if not meet and set(a.boxes) == set(b.boxes):
                yield Fault(a.file, both,
                            f"two different dates for {a.about}, for the same area "
                            f"({span(a)} and {span(b)}, CE years)",
                            "keep the entry the source supports and delete the other, correct a date so the two ranges "
                            f"meet, written as {a.form.dates}, or give them different boxes if they mean different ground")
        elif meet and a.says != b.says:
            yield Fault(a.file, both, f"{a.about}: {a.says!r} and {b.says!r} for the same ground and time",
                        f"as the sources say, give both the same `{a.form.says}`, delete one, or separate them: boxes "
                        "that do not overlap (touching edges are fine) or dates that do not meet, where entries have them")
