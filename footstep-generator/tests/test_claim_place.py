import pytest

from claim_checks.read import BANDS, CULTURES, WRITTEN
from tests.claim_helpers import by_id, edited, entries_found, said


def aterian_box(box):
    return lambda d: by_id(d["cultures"], "aterian").update(bbox=[box])


def first_polygon(polygon):
    return lambda d: by_id(d["species"], "floresiensis")["ranges"][0].update(polygon=polygon)


# (file, change, entry, what is wrong, the order the fix gives for this file)
BROKEN = [
    (CULTURES, aterian_box([35, 18, -17, 37]), "aterian", "box W35 S18 E-17 N37 is empty or off the globe",
     "`bbox: [[west, south, east, north], ...]`"),
    (CULTURES, aterian_box([-150, -50, -140, -40]), "aterian", "box W-150 S-50 E-140 N-40 holds no land",
     "`bbox: [[west, south, east, north], ...]`"),
    (WRITTEN, lambda d: by_id(d["rows"], "linear-b").update(boxes=[[-50, -150, -40, -140]]), "linear-b",
     "box W-150 S-50 E-140 N-40 holds no land", "`boxes: [[south, west, north, east], ...]`"),
    (BANDS, first_polygon([[120, -9], [121, -9]]), "floresiensis", "polygon 1 has under three points",
     "`ranges: [{polygon: [[lon, lat], ...]}]`"),
    (BANDS, first_polygon([[-150, -50], [-140, -50], [-140, -40]]), "floresiensis", "polygon 1 holds no land",
     "`ranges: [{polygon: [[lon, lat], ...]}]`"),
    (BANDS, first_polygon([]), "floresiensis", "polygon 1 has under three points", "[[lon, lat], ...]"),
]


@pytest.mark.parametrize("file, change, entry, problem, order", BROKEN, ids=[f"{b[2]}-{b[3]}" for b in BROKEN])
def test_a_bad_place_says_what_is_wrong_and_this_files_order(file, change, entry, problem, order):
    text = said("place", edited(file, change), file, entry)
    assert problem in text and order in text, text


def test_the_real_places_pass():
    assert entries_found("place", edited(CULTURES, lambda d: None)) == set()
