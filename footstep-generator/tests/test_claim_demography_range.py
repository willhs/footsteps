from claim_checks.read import DEMOGRAPHY
from tests.claim_helpers import REAL, edited, entries_found, said


def test_a_value_outside_its_range_says_how_the_two_must_sit():
    high = edited(DEMOGRAPHY, lambda d: d["profiles"]["urban"]["e0"].update(value=99))
    text = said("demography_range", high, DEMOGRAPHY, "urban.e0")
    assert "value 99 is outside its range" in text and "low <= value <= high" in text, text
    assert entries_found("demography_range", REAL) == set()
