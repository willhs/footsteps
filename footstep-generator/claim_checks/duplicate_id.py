from collections.abc import Iterator

from claim_checks.model import Facts, Fault


def find(facts: Facts) -> Iterator[Fault]:
    seen: set[tuple[str, str]] = set()
    for claim in facts.claims:
        if (claim.file, claim.entry) in seen:
            yield Fault(claim.file, claim.entry, "two entries have this id",
                        "every entry in a file needs its own `id`: merge the two into one entry, or give one a new id "
                        f"such as `id: {claim.entry}-2`")
        seen.add((claim.file, claim.entry))
