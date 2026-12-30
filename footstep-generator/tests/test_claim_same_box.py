from claim_checks.read import ARRIVALS
from tests.claim_helpers import by_id, edited, entries_found, said, second_copy


def japan_again(**dates):
    def change(data):
        japan = by_id(data["regions"], "japan")
        second_copy(data, "regions", "japan", id="japan-again", arrival_ka_bp={**japan["arrival_ka_bp"], **dates})
    return change


def test_one_box_with_two_dates_says_how_to_reconcile_them():
    text = said("same_box", edited(ARRIVALS, japan_again(central=36)), ARRIVALS, "japan and japan-again")
    assert "two different arrival dates for the same box" in text and "`arrival_ka_bp: {central, early, late}`" in text, text
    assert entries_found("same_box", edited(ARRIVALS, japan_again())) == set()
