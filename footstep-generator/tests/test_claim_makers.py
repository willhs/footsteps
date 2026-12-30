from claim_checks.read import CULTURES
from tests.claim_helpers import REAL, by_id, edited, entries_found, said


def test_a_toolkit_older_than_its_makers_names_the_region_and_both_numbers():
    text = said("makers", REAL, CULTURES, "africa_msa")
    assert "starts 320 ka BP" in text, text
    assert "set `from_ka_bp` here to 315 or less" in text and "of region `africa` in" in text, text
    fixed = edited(CULTURES, lambda d: by_id(d["cultures"], "africa_msa").update(from_ka_bp=315))
    assert "africa_msa" not in entries_found("makers", fixed)


def test_a_toolkit_that_outlasts_its_makers_names_the_last_date():
    late = edited(CULTURES, lambda d: by_id(d["cultures"], "aterian").update(makers=["Neanderthals"], to_ka_bp=20))
    text = said("makers", late, CULTURES, "aterian")
    assert "lasts to 20 ka BP" in text and "set `to_ka_bp` here to 39 or more" in text, text
    assert "`last_ka_bp.late` of `neanderthals`" in text, text
