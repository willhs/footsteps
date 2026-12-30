from collections.abc import Iterator

from claim_checks.model import Facts, Fault

OLDEST_YEAR = -500_000  # our bound, well before the oldest entry: an older date is a slip of units
LATEST_YEAR = 2025      # the last year on the map


def find(facts: Facts) -> Iterator[Fault]:
    for claim in facts.claims:
        if claim.years is None:
            continue
        first, last = claim.years
        problem = None
        if first > last:
            problem = f"it ends ({last:g}) before it starts ({first:g})"
        elif first < OLDEST_YEAR or last > LATEST_YEAR:
            problem = f"years {first:g} to {last:g} are outside {OLDEST_YEAR} to {LATEST_YEAR}"
        elif claim.best is not None and not first <= claim.best <= last:
            problem = f"the central year {claim.best:g} is outside {first:g} to {last:g}"
        if problem:
            yield Fault(claim.file, claim.entry, f"{problem} (CE years, negative is BCE)",
                        f"correct the dates from the source, written here as {claim.form.dates}; in CE they must fall "
                        f"from {OLDEST_YEAR} to {LATEST_YEAR}")
