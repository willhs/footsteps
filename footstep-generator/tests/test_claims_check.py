"""The hand-written fact files have no more claims without a source, broken dates, missing places or contradictions
than claims_baseline.json records, and each of those rules does catch what it says it catches."""

import json
import sys
from pathlib import Path

import pytest
import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import claims_check as cc  # noqa: E402
from input_errors import InputError  # noqa: E402

REAL = cc.real_files()


@pytest.fixture(scope="module")
def land():
    return cc.Land()


def test_the_fact_files_have_no_new_findings(land):
    _, found = cc.findings(REAL, land)
    new = cc.grown(found, json.loads(cc.BASELINE.read_text()))
    assert not new, "fix these in the file named:\n" + "\n".join(f"[{f.rule}] {f}" for f in new)


def edited(file: str, change) -> dict:
    """The real files with one of them changed as `change` says."""
    data = yaml.safe_load(REAL[file])
    change(data)
    return {**REAL, file: yaml.safe_dump(data, allow_unicode=True, sort_keys=False)}


def by_id(rows: list, entry: str) -> dict:
    return next(row for row in rows if row["id"] == entry)


def second_copy(data: dict, list_key: str, entry: str, **changes) -> None:
    data[list_key].append({**by_id(data[list_key], entry), **changes})


BROKEN = [
    # (file, change, rule, entry, words in the message)
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=""), "no-source", "aterian", "no source"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(from_ka_bp=30), "dates", "aterian", "before it starts"),
    (cc.ARRIVALS, lambda d: by_id(d["regions"], "japan")["arrival_ka_bp"].update(central=900), "dates", "japan", "central year"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(bbox=[[35, 18, -17, 37]]), "place", "aterian", "off the globe"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(bbox=[[-150, -50, -140, -40]]), "place", "aterian", "holds no land"),
    (cc.BANDS, lambda d: by_id(d["species"], "floresiensis")["ranges"][0].update(polygon=[[-150, -50], [-140, -50], [-140, -40]]),
     "place", "floresiensis", "holds no land"),
    (cc.WRITTEN, lambda d: second_copy(d, "rows", "linear-b", id="linear-b-again", wrote={"language": "Etruscan", "groups": []}),
     "contradiction", "linear-b and linear-b-again", "Etruscan"),
    (cc.EXPANSIONS, lambda d: second_copy(d, "rows", "uralic", id="uralic-again", start_bp=[100, 200]),
     "contradiction", "uralic and uralic-again", "two different dates"),
    (cc.EXPANSIONS, lambda d: second_copy(d, "rows", "uralic", start_bp=[100, 200]), "contradiction", "uralic", "two entries"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(from_ka_bp=900), "contradiction", "aterian", "no H. sapiens"),
    (cc.ARRIVALS, lambda d: second_copy(d, "regions", "japan", id="japan-again",
                                        arrival_ka_bp={**by_id(d["regions"], "japan")["arrival_ka_bp"], "central": 36}),
     "contradiction", "japan and japan-again", "same box"),
    (cc.DEMOGRAPHY, lambda d: d["profiles"]["urban"]["e0"].update(sources=["NOBODY1999"]), "reference", "urban.e0", "NOBODY1999"),
    (cc.DEMOGRAPHY, lambda d: d["profiles"]["urban"]["e0"].update(value=99), "contradiction", "urban.e0", "outside its range"),
    (cc.TIME_USE, lambda d: d["human_baseline"]["sleep_hours"].update(cite=[]), "no-source", "human_baseline.sleep_hours", "no source"),
]


@pytest.mark.parametrize("file, change, rule, entry, words", BROKEN, ids=[f"{b[2]}-{b[3]}" for b in BROKEN])
def test_each_rule_catches_its_mistake_and_names_the_file_entry_and_fix(land, file, change, rule, entry, words):
    _, found = cc.findings(edited(file, change), land)
    # All findings, not `grown` ones: fixing a recorded finding must not hide the injected mistake under the record.
    hits = [f for f in found if f.rule == rule and f.entry == entry and words in str(f)]
    assert hits, f"no {rule} finding for {file}: {entry} saying {words!r}; found:\n" + "\n".join(map(str, found))
    said = str(hits[0])
    assert said.startswith(f"{file}: {entry}: ") and words in said and "Fix: " in said, said


def test_a_key_written_twice_is_a_contradiction(land):
    twice = REAL[cc.TIME_USE].replace("units: hours_per_day_adult\n", "units: hours_per_day_adult\nunits: minutes\n")
    _, found = cc.findings({**REAL, cc.TIME_USE: twice}, land)
    assert any(f.rule == "contradiction" and "'units'" in f.entry and f.file == cc.TIME_USE for f in found)


def test_a_missing_field_names_the_entry_and_the_field(land):
    broken = edited(cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").pop("to_ka_bp"))
    with pytest.raises(InputError) as refused:
        cc.findings(broken, land)
    assert str(refused.value).startswith(f"{cc.CULTURES}: aterian: field 'to_ka_bp' is missing. Fix: "), str(refused.value)


def first_historical(data: dict) -> dict:
    return next(row for row in data["rows"] if row["kind"] == "historical")


MISSHAPEN = [
    # (file, change, the entry the message must name)
    (cc.WRITTEN, lambda d: by_id(d["rows"], "linear-b").update({"from": "-1450"}), "linear-b"),
    (cc.EXPANSIONS, lambda d: first_historical(d).update(start_year="1500"), None),
    (cc.EXPANSIONS, lambda d: first_historical(d).update(start_year=None), None),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian")["bbox"][0].__setitem__(0, "-17"), "aterian"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(makers=[["H. sapiens"]]), "aterian"),
    (cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=["a", "b"]), "aterian"),
    (cc.BANDS, lambda d: by_id(d["species"], "floresiensis")["ranges"][0]["polygon"][0].__setitem__(0, "120"), "floresiensis"),
    (cc.ARRIVALS, lambda d: d.update(regions=[]), "regions"),
    (cc.ARRIVALS, lambda d: d["other_hominins"][0].update(id=["x"]), "entry 1"),
    (cc.DEMOGRAPHY, lambda d: d.pop("research"), "research"),
    (cc.DEMOGRAPHY, lambda d: d.update(research=None), "research"),
    (cc.DEMOGRAPHY, lambda d: d.update(sources="soon"), None),
]


@pytest.mark.parametrize("file, change, entry", MISSHAPEN)
def test_a_wrongly_typed_field_names_the_file_entry_and_fix(land, file, change, entry):
    with pytest.raises(InputError) as refused:
        cc.findings(edited(file, change), land)
    said = str(refused.value)
    assert said.startswith(f"{file}: {entry}: " if entry else f"{file}: ") and "Fix: " in said, said


def test_an_empty_source_or_polygon_is_a_finding_not_a_crash(land):
    emptied = edited(cc.CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=None))
    emptied[cc.BANDS] = edited(cc.BANDS, lambda d: by_id(d["species"], "denisovans")["ranges"][0].update(polygon=[]))[cc.BANDS]
    _, found = cc.findings(emptied, land)
    assert {("no-source", "aterian"), ("place", "denisovans")} <= {(f.rule, f.entry) for f in found}


def test_two_waves_of_one_language_over_different_areas_are_not_a_contradiction(land):
    _, found = cc.findings(REAL, land)
    assert not [f for f in found if "quechua" in f.entry]


def test_the_record_fails_on_growth_only():
    def finding(entry):
        return cc.Finding("no-source", "f.yaml", entry, "no source", "name one")

    recorded = {"no-source": ["f.yaml | a", "f.yaml | b"]}
    assert cc.grown([finding("a"), finding("b")], recorded) == []
    assert cc.grown([finding("a")], recorded) == []                         # fewer
    assert cc.grown([finding("a"), finding("c")], recorded) == []           # as many as recorded
    assert cc.grown([finding("a"), finding("b"), finding("c")], recorded) == [finding("c")]
    assert cc.grown([cc.Finding("dates", "f.yaml", "a", "p", "x")], recorded)  # a rule with nothing recorded
