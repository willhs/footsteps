"""The comparison of the modelled population with published estimates: years, places and verdicts."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import compare_published_totals as compare


def test_a_figure_is_judged_against_both_ends_of_the_range():
    assert compare.verdict(5, 5, 10) == compare.verdict(10, 5, 10) == "inside"
    assert compare.verdict(20, 5, 10) == "above, x2"
    assert compare.verdict(2, 5, 10) == "below, x0.4"


def test_an_age_is_read_from_the_nearest_image_and_never_from_hyde():
    assert compare.nearest_year(30) == -28_000
    assert compare.nearest_year(23) == -21_000
    assert compare.nearest_year(11.95) == -11_000


def test_every_published_figure_is_a_range_with_a_place_and_a_citation():
    places = compare.place_masks()
    for row in compare.published():
        assert 0 <= row.low <= row.high and row.place in places and row.who and row.cited, row


def test_the_places_hold_what_they_say():
    masks = compare.place_masks()

    def holds(place, lat, lon):
        return masks[place][int((90 - lat) / 0.5), int((lon + 180) / 0.5)]

    assert holds("Europe", 45, 1) and not holds("Europe", 30, 31)
    assert holds("Australia", -33, 149) and not holds("Australia", -6, 143)
    assert holds("Sahul", -33, 149) and holds("Sahul", -6, 143)
    assert holds("Old World", 30, 31) and not holds("Old World", 40, -100)
