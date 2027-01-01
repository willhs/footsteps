import pytest

from claim_checks.read import BANDS, CULTURES, DEMOGRAPHY, TIME_USE
from tests.claim_helpers import by_id, edited, entries_found, said

# (file, change, entry, the field to fill, as the fix writes it)
UNSOURCED = [
    (CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=""), "aterian", 'set `source: "Surname'),
    (CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=None), "aterian", 'set `source: "Surname'),
    (CULTURES, lambda d: d["biome_prey"].pop("source"), "biome_prey", "under `biome_prey`"),
    (BANDS, lambda d: d["band"].update(source="none: a guess"), "band", "under `band`"),
    (TIME_USE, lambda d: d["human_baseline"]["sleep_hours"].update(cite=[]), "human_baseline.sleep_hours", "set `cite: ["),
    (DEMOGRAPHY, lambda d: d["profiles"]["urban"]["e0"].update(sources=["NOBODY1999"]), "urban.e0", "set `sources: [ID"),
    (DEMOGRAPHY, lambda d: d["sampling"]["tail"].pop("basis"), "sampling.tail", "set `basis: "),
]


@pytest.mark.parametrize("file, change, entry, field", UNSOURCED, ids=[u[2] for u in UNSOURCED])
def test_a_claim_with_no_source_says_which_field_to_fill(file, change, entry, field):
    text = said("source", edited(file, change), file, entry)
    assert ": no source" in text and field in text and "do not write one from memory" in text, text


def test_a_source_that_is_named_clears_it():
    sourced = edited(BANDS, lambda d: by_id(d["species"], "denisovans").update(source="Surname 1999, a test"))
    assert "denisovans" not in entries_found("source", sourced)
    assert "floresiensis" in entries_found("source", sourced)
