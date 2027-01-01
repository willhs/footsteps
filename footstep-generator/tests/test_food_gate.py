"""The domesticates gate (food/gate.py) the web app reads to stop HYDE land use naming farmers or herders too early."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from food import gate  # noqa: E402


def unrle(row: str) -> str:
    out, n = [], ""
    for ch in row:
        if ch.isdigit():
            n += ch
        else:
            out.append(ch * int(n))
            n = ""
    return "".join(out)


def test_rle_round_trip():
    row = "." * 100 + "AAB" + "." * 257
    assert unrle(gate.rle(row)) == row
    assert gate.rle("." * 360) == "360."


def test_committed_gate_is_current_and_well_formed():
    committed = json.loads(gate.OUT.read_text())
    assert committed["eras"] == gate.ERAS
    for key in ("crop", "herd"):
        assert len(committed[key]) == 180
        assert all(len(unrle(r)) == 360 for r in committed[key])


def test_committed_gate_is_what_the_tables_give():
    assert json.loads(gate.OUT.read_text()) == gate.build()


def test_committed_herd_list_is_what_the_generator_writes():
    assert gate.HERD_OUT.read_text() == gate.herd_list()


def test_committed_livestock_gate_is_what_the_tables_give():
    assert json.loads(gate.LIVESTOCK_OUT.read_text()) == gate.build_livestock()


def test_the_andes_had_herds_but_nothing_to_milk_ride_or_shepherd_before_europeans():
    lake_titicaca = (-70, -16)
    herds = [t for t in gate.ANIMALS if t.id in gate.HERD_IDS]
    assert _era(herds, *lake_titicaca) < 0  # llamas
    for key in ("flock", "goat", "milk", "mount"):
        assert _livestock_era(key, *lake_titicaca) >= 1500, key


def test_no_sheep_or_goat_is_dated_by_a_horse_or_by_cattle_that_came_first():
    for lon, lat, year in [(30, 18, -5000), (31, 29, -5000), (-100, 40, 1800)]:  # Sahara, Egypt, the North American plains
        assert (_livestock_era("flock", lon, lat), _livestock_era("goat", lon, lat)) == (year, year)
    japan = (138, 36)  # horses alone
    assert (_livestock_era("flock", *japan), _livestock_era("goat", *japan)) == (None, None)
    south_india = (77, 14)  # cattle claims, no sheep or goat claim: the gap the fallback is for
    assert (_livestock_era("flock", *south_india), _livestock_era("goat", *south_india)) == (-2000, -2000)


def test_wool_is_dated_by_llamas_and_sheep_and_a_gap_in_the_sheep_claims_by_the_pack_animals():
    lake_titicaca, central_mexico, japan = (-70, -16), (-99, 19), (138, 36)
    assert _livestock_era("wool", *lake_titicaca) == -4000  # llamas, millennia before any sheep
    assert _livestock_era("wool", *central_mexico) == 1600
    assert _livestock_era("wool", *japan) == 0  # horses alone: better than saying there was never wool


def _livestock_era(key, lon, lat):
    row = unrle(json.loads(gate.LIVESTOCK_OUT.read_text())[key][89 - int(lat // 1)])
    letter = row[int(lon // 1) + 180]
    return None if letter == gate.NONE else gate.ERAS[gate.LETTERS.index(letter)]


def test_first_era_examples():
    crops = [t for t in gate.CROPS if t.kind == "crop"]
    herds = [t for t in gate.ANIMALS if t.id in gate.HERD_IDS]
    # Australia: nothing until the British (1788 -> the 1800 era).
    assert gate.ERAS[gate.first_era(herds, 145, -31)] == 1800
    # Fertile Crescent: both by 8000 BCE.
    assert gate.ERAS[gate.first_era(crops, 38, 36)] <= -8000
    assert gate.ERAS[gate.first_era(herds, 38, 36)] <= -8000


def test_reindeer_make_the_arctic_herding_country_only_once_they_were_kept():
    herds = [t for t in gate.ANIMALS if t.id in gate.HERD_IDS]
    # Yamal (lower Ob): harnessed reindeer at Ust'-Polui ~2 ka, so herding is possible from the turn of the era, not before.
    first = gate.ERAS[gate.first_era(herds, 70, 67)]
    assert -500 < first <= 100
    # The Chukchi tundra: large herds from the 17th-18th centuries.
    assert gate.ERAS[gate.first_era(herds, 170, 66)] >= 1600
    # Taymyr: Dolgan herds from the 18th century.
    assert gate.ERAS[gate.first_era(herds, 100, 72)] >= 1700
    # North Greenland: never reindeer herding, nor any other herd animal.
    assert gate.first_era(herds, -45, 76) is None


def _era(taxa, lon, lat):
    i = gate.first_era(taxa, lon, lat)
    return None if i is None else gate.ERAS[i]


def test_sami_reindeer_on_the_eastern_kola_peninsula():
    herds = [t for t in gate.ANIMALS if t.id in gate.HERD_IDS]
    # Lovozero, Varzuga on the Tersky coast, Ponoi: the Sami kept reindeer, so HYDE's grazing is kept there.
    for lon, lat in [(35.0, 68.0), (36.6, 66.4), (41.1, 67.1)]:
        assert _era(herds, lon, lat) == 1500


def test_second_pass_africa_americas_and_southeast_asia():
    crops = [t for t in gate.CROPS if t.kind == "crop"]
    herds = [t for t in gate.ANIMALS if t.id in gate.HERD_IDS]
    # Lake Chad and the Middle Nile had herds long before the 1st millennium CE.
    assert _era(herds, 14, 13) <= -1000
    assert _era(herds, 32.5, 15.6) <= -5000
    # The Cape and the Kalahari: no farming until Europeans (Bantu farmers stopped east of the Fish River).
    assert _era(crops, 18.5, -33.9) >= 1600
    assert _era(crops, 22, -23) >= 1600
    # The Great Plains: farming arrives with the Central Plains tradition (~900 CE), not the Archaic.
    assert 800 <= _era(crops, -98, 39) <= 1100
    # The Pampas and Patagonia: never farmed before Europeans.
    assert _era(crops, -61, -35) >= 1500
    assert _era(crops, -68, -45) >= 1500
    assert _era(herds, -61, -35) >= 1500
    # NW Argentina's Andean farmers stay.
    assert _era(crops, -65.5, -23.5) <= -1000
    # Mainland Southeast Asia: Hoabinhian foragers until ~2500-2000 BCE.
    assert _era(crops, 105.5, 10) == -2000
    # Taiwan before the Philippines.
    assert _era(crops, 121, 23.5) < _era(crops, 121, 16)
