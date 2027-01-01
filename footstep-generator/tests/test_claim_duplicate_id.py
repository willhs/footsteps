from claim_checks.read import EXPANSIONS
from tests.claim_helpers import edited, entries_found, said, second_copy


def test_an_id_used_twice_says_to_merge_or_rename():
    twice = edited(EXPANSIONS, lambda d: second_copy(d, "rows", "uralic", start_bp=[100, 200]))
    text = said("duplicate_id", twice, EXPANSIONS, "uralic")
    assert "two entries have this id" in text and "`id: uralic-2`" in text, text
    renamed = edited(EXPANSIONS, lambda d: second_copy(d, "rows", "uralic", id="uralic-2"))
    assert entries_found("duplicate_id", renamed) == set()
