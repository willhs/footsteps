from claim_checks.read import TIME_USE
from tests.claim_helpers import REAL, entries_found, found


def test_a_key_written_twice_names_the_line_and_says_which_to_delete():
    twice = REAL[TIME_USE].replace("units: hours_per_day_adult\n", "units: hours_per_day_adult\nunits: minutes\n")
    [finding] = found("repeated_key", {**REAL, TIME_USE: twice})
    line = twice.splitlines().index("units: minutes") + 1
    assert (finding.rule, finding.file, finding.entry) == ("contradiction", TIME_USE, f"line {line}, key 'units'")
    assert "leave one `units:` line in that block" in finding.fix, str(finding)
    assert entries_found("repeated_key", REAL) == set()
