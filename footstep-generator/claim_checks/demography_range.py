from collections.abc import Iterator

from claim_checks.model import Facts, Fault, reading
from claim_checks.read import DEMOGRAPHY, DEMOGRAPHY_NUMBER, profile_numbers


def find(facts: Facts) -> Iterator[Fault]:
    for profile, row in facts.data[DEMOGRAPHY]["profiles"].items():
        for entry, figure in profile_numbers(profile, row).items():
            with reading(DEMOGRAPHY, entry, DEMOGRAPHY_NUMBER.entry):
                low, high = figure["range"]
                if not low <= figure["value"] <= high:
                    yield Fault(DEMOGRAPHY, entry, f"value {figure['value']} is outside its range {low}-{high}",
                                "correct whichever the source contradicts, so that `range: [low, high]` holds `value` "
                                "(low <= value <= high)")
