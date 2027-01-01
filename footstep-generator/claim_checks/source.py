from collections.abc import Iterator

from claim_checks.model import Facts, Fault


def find(facts: Facts) -> Iterator[Fault]:
    for claim in facts.claims:
        said = claim.source.strip()
        if not said or said.lower().startswith("none"):
            what = f" ({said!r})" if said else ""
            yield Fault(claim.file, claim.entry, f"no source{what}: `{claim.form.key}` names nothing it was read in",
                        f"{claim.form.source}, naming what was actually read (text starting \"none\" does not count), or "
                        "cut the claim; do not write one from memory")
