from claim_checks.read import BANDS
from tests.claim_helpers import REAL, by_id, edited, entries_found, said


def test_a_kind_the_arrival_table_lacks_lists_the_ids_it_has():
    text = said("band_species", REAL, BANDS, "luzonensis")
    assert "not in other_hominins" in text and "neanderthals, denisovans, floresiensis" in text, text
    assert "`last_ka_bp: {central: 40" in text, text
    renamed = edited(BANDS, lambda d: by_id(d["species"], "luzonensis").update(id="floresiensis"))
    assert entries_found("band_species", renamed) == set()
