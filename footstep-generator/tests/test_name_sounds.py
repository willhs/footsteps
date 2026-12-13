"""The sound data behind imagined names (lib/names.ts, research 0031): the segment folding, the filters, the syllable
shape and the committed asset. The raw PHOIBLE / WALS / Glottolog files are not needed."""
import json
import sys
from pathlib import Path

import pytest
import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "anthropology"))
import name_sounds as ns  # noqa: E402

ASSET = json.loads(ns.OUT.read_text())
TABLE = yaml.safe_load(ns.ROWS.read_text())
EXPANSIONS = json.loads(ns.EXPANSIONS.read_text())


@pytest.mark.parametrize("ipa, base", [
    ("kʰ", "k"), ("t̪ʼ", "t"), ("aː", "a"), ("ã", "a"), ("t̠ʃ", "tʃ"), ("d͡ʒ", "dʒ"), ("ɡ͡b", "gb"),
    ("ç", "x"), ("ɟ", "dʒ"), ("ai", None), ("˥", None),
])
def test_a_segment_folds_to_its_base_sound(ipa, base):
    assert ns.base_of(ipa) == base


def language(**changes) -> dict:
    return {"ID": "abcd1234", "Glottocode": "abcd1234", "Name": "Testish", "Latitude": "1.0", "Longitude": "2.0",
            "Macroarea": "Eurasia", "Family_Glottocode": "fam01234", "Family_Name": "Testic", **changes}


@pytest.mark.parametrize("changes, kept", [
    ({}, True),
    ({"Latitude": ""}, False),
    ({"Family_Name": "Sign Language"}, False),
    ({"Name": "Testish Creole"}, False),
    ({"Name": "Sanskrit"}, False),
    ({"Family_Glottocode": "indo1319"}, True),
    ({"Family_Glottocode": "indo1319", "Macroarea": "Australia"}, False),
])
def test_only_languages_spoken_where_they_point_are_kept(changes, kept):
    assert ns.keep(language(**changes)) is kept


def test_one_inventory_per_language_without_marginal_sounds_or_tones():
    value = lambda inv, seg, marginal="False": {"Language_ID": "l", "Inventory_ID": inv, "Parameter_ID": seg,
                                                "Value": seg, "Marginal": marginal}
    values = [value("7", "p"), value("3", "t"), value("3", "a"), value("3", "q", "True"), value("3", "˥")]
    classes = {"p": "consonant", "t": "consonant", "a": "vowel", "q": "consonant", "˥": "tone"}
    assert ns.inventories(values, classes) == {"l": ["t", "a"]}


def shape(glottocode, family, lat, value, macro="Eurasia") -> dict:
    return {"glottocode": glottocode, "family": family, "macro": macro, "point": (lat, 0.0), "shape": value}


SHAPES = [shape("own00000", "Testic", 50, 1), shape("near0000", "Testic", 2, 2), shape("x", "Other", 0, 3),
          shape("y", "Other", 0, 3)]


@pytest.mark.parametrize("glottocode, family, expected", [
    ("own00000", "Testic", 1),  # its own value
    ("abcd1234", "Testic", 2),  # its family's nearest
    ("abcd1234", "Lonely", 3),  # the macroarea's most common
])
def test_syllable_shape_falls_back_from_language_to_family_to_macroarea(glottocode, family, expected):
    assert ns.shape_of(SHAPES, glottocode, family, (0.0, 0.0), "Eurasia") == expected


def test_build_keeps_groups_and_pools_the_common_sounds():
    languages = [language(ID=f"l{i}", Glottocode=f"l{i}") for i in range(10)]
    # Everyone has m and a; only one language has q.
    segments = {l["ID"]: ["m", "a"] for l in languages}
    segments["l0"] = ["m", "a", "q"]
    parent = {"l0": "branch00", "branch00": "fam01234", "fam01234": ""}
    table = {"rows": [{"id": "r", "name": "R", "boxes": [[0, 0, 1, 1]], "from": 1, "to": 2, "source": "s",
                       "wrote": {"language": "Testish", "groups": ["branch00"]}}]}
    asset = ns.build(languages, segments, SHAPES, parent, table, {"rows": []})
    ipa = [s[0] for s in asset["segments"]]
    assert asset["groups"] == ["branch00"]
    assert [l[7] for l in asset["languages"]] == [[0]] + [[]] * 9  # only l0 is in the branch
    assert [ipa[i] for i, _ in asset["pools"][0]["segments"]] == ["a", "m"]
    assert asset["rows"][0]["source"] == "s"  # the card cites it
    assert json.loads(ns.render(asset)) == asset


def test_the_asset_is_in_step_with_the_rows_table():
    assert ASSET["rows"] == TABLE["rows"], "rebuild: python footstep-generator/anthropology/name_sounds.py"


def test_the_asset_knows_every_group_a_row_or_expansion_names():
    assert ASSET["groups"] == ns.wanted_groups(TABLE["rows"], EXPANSIONS), \
        "rebuild: python footstep-generator/anthropology/name_sounds.py"


def test_every_row_is_sourced_and_well_formed():
    for row in TABLE["rows"]:
        assert row["source"].strip(), row["id"]
        assert row["from"] < row["to"], row["id"]
        for south, west, north, east in row["boxes"]:
            assert -90 <= south < north <= 90 and -180 <= west < east <= 180, row["id"]
    ids = [r["id"] for r in TABLE["rows"]]
    assert len(ids) == len(set(ids))


def test_every_inventory_and_pool_can_build_a_name():
    bases = [s[1] for s in ASSET["segments"]]
    inventories = [l[6] for l in ASSET["languages"]] + [[i for i, _ in p["segments"]] for p in ASSET["pools"]]
    for inventory in inventories:
        have = {bases[i] for i in inventory}
        assert have & ns.VOWELS and have - ns.VOWELS
