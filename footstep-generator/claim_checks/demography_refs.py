from collections.abc import Iterator

from claim_checks.model import Facts, Fault, reading
from claim_checks.read import DEMOGRAPHY, DEMOGRAPHY_NUMBER, profile_numbers

SOURCE_ENTRY = "an entry under `sources:` is `ID: {citation: \"...\", url: https://... or docs/..., locator: \"...\"}`"
PATH = "give the path, from the repository's root, of a document that is in it (docs/research/NNNN-name/research.md)"


def find(facts: Facts) -> Iterator[Fault]:
    """Source ids and documents a demography number points at exist."""
    data = facts.data[DEMOGRAPHY]
    with reading(DEMOGRAPHY, "sources", SOURCE_ENTRY):
        known = data["sources"]
        sources = list(known.items())
    for name, source in sources:
        with reading(DEMOGRAPHY, f"sources.{name}", SOURCE_ENTRY):
            url = source["url"]
            if url.startswith("docs/") and not (facts.root / url).exists():
                yield Fault(DEMOGRAPHY, f"sources.{name}", f"{url} is not in the repository", f"in `url:`, {PATH}")
    with reading(DEMOGRAPHY, "research", f"`research:` is a path: {PATH}"):
        if not (facts.root / data["research"]).exists():
            yield Fault(DEMOGRAPHY, "research", f"{data['research']} is not in the repository", f"in `research:`, {PATH}")
    for profile, row in data["profiles"].items():
        for entry, figure in profile_numbers(profile, row).items():
            with reading(DEMOGRAPHY, entry, DEMOGRAPHY_NUMBER.entry):
                for missing in sorted(set(figure["sources"]) - set(known)):
                    yield Fault(DEMOGRAPHY, entry, f"source id {missing!r} is not under `sources`",
                                f"use an id that is there ({', '.join(known)}), or add it under `sources:`: {SOURCE_ENTRY}")
