from claim_checks.read import EXPANSIONS, WRITTEN
from tests.claim_helpers import REAL, edited, entries_found, said, second_copy


def test_two_things_said_of_one_ground_and_time_name_the_field_to_reconcile():
    other = edited(WRITTEN, lambda d: second_copy(d, "rows", "linear-b", id="linear-b-again",
                                                  wrote={"language": "Etruscan", "groups": []}))
    text = said("agreement", other, WRITTEN, "linear-b and linear-b-again")
    assert "'Etruscan' for the same ground and time" in text and "the same `wrote.language`" in text, text


def test_two_dates_for_one_movement_over_one_area_show_both():
    other = edited(EXPANSIONS, lambda d: second_copy(d, "rows", "uralic", id="uralic-again", start_bp=[100, 200]))
    text = said("agreement", other, EXPANSIONS, "uralic and uralic-again")
    assert "two different dates for the start of" in text and "1750 to 1850, CE years" in text, text
    assert "`start_bp: [young, old]`" in text, text


def test_two_waves_of_one_language_over_different_areas_are_not_a_contradiction():
    assert not [entry for entry in entries_found("agreement", REAL) if "quechua" in entry]
