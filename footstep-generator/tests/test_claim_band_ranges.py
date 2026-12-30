from claim_checks.read import BANDS
from tests.claim_helpers import REAL, by_id, edited, entries_found, said


def test_a_range_outside_its_box_gives_the_box():
    text = said("band_ranges", REAL, BANDS, "denisovans, range 2")
    assert "wholly outside" in text and "(W75 S10 E135 N56)" in text and "`[lon, lat]`" in text, text
    inside = edited(BANDS, lambda d: by_id(d["species"], "denisovans")["ranges"][1].update(
        polygon=[[100, 20], [110, 20], [110, 30]]))
    assert entries_found("band_ranges", inside) == set()
