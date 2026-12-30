import pytest

from claim_checks.read import ARRIVALS, CULTURES, WRITTEN
from tests.claim_helpers import by_id, edited, entries_found, said

# (file, change, entry, what is wrong, how the fix says this file writes dates)
BROKEN = [
    (CULTURES, lambda d: by_id(d["cultures"], "aterian").update(from_ka_bp=30), "aterian",
     "it ends (-38050) before it starts (-28050)", "`from_ka_bp: 145` and `to_ka_bp: 40`"),
    (ARRIVALS, lambda d: by_id(d["regions"], "japan")["arrival_ka_bp"].update(central=900), "japan",
     "the central year -898050 is outside", "`arrival_ka_bp: {early: 40"),
    (WRITTEN, lambda d: by_id(d["rows"], "linear-b").update(to=2300), "linear-b",
     "are outside -500000 to 2025", "`from: -3350` and `to: -2901`"),
]


@pytest.mark.parametrize("file, change, entry, problem, written", BROKEN, ids=[b[2] for b in BROKEN])
def test_bad_dates_say_what_is_wrong_and_how_this_file_writes_them(file, change, entry, problem, written):
    text = said("dates", edited(file, change), file, entry)
    assert problem in text and written in text, text


def test_the_real_dates_pass():
    assert entries_found("dates", edited(CULTURES, lambda d: None)) == set()
