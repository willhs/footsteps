"""The hand-written fact files have no more claims without a source, broken dates, missing places or contradictions
than claims_baseline.json records. Each kind of check has its own tests (test_claim_<name>.py); here is the whole run:
the command, its table of checks, the record, and files that cannot be read into claims."""

import json
from pathlib import Path

import pytest

from claim_checks.read import ARRIVALS, BANDS, CULTURES, DEMOGRAPHY, EXPANSIONS, TIME_USE, WRITTEN
from input_errors import InputError
from tests.claim_helpers import REAL, by_id, cc, edited, land


def test_the_fact_files_have_no_new_findings():
    _, found = cc.findings(REAL, land())
    new = cc.grown(found, json.loads(cc.BASELINE.read_text()))
    assert not new, "fix these in the file named:\n" + "\n".join(f"[{f.rule}] {f}" for f in new)


def test_every_check_in_the_table_has_its_own_tests():
    here = Path(__file__).parent
    assert [c.name for c in cc.CHECKS if not (here / f"test_claim_{c.name}.py").exists()] == []
    modules = {p.stem for p in (here.parent / "claim_checks").glob("*.py")} - {"__init__", "model", "read"}
    assert modules == {c.name for c in cc.CHECKS}, "a check module and its row in claims_check.CHECKS go together"


def test_the_command_exits_0_on_the_fact_files_and_1_on_a_new_finding(monkeypatch, capsys):
    assert cc.main() == 0
    broken = edited(CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=""))
    monkeypatch.setattr(cc, "real_files", lambda: broken)
    assert cc.main() == 1
    failed = capsys.readouterr().err
    assert "FAILED: 1 new" in failed and f"[no-source] {CULTURES}: aterian: no source" in failed, failed


def test_the_command_exits_1_on_a_file_it_cannot_read(monkeypatch, capsys):
    monkeypatch.setattr(cc, "real_files", lambda: {**REAL, WRITTEN: "rows: [unclosed"})
    assert cc.main() == 1
    assert capsys.readouterr().err.startswith(f"FAILED: {WRITTEN}: YAML: ")


def test_a_missing_field_names_the_entry_the_field_and_a_valid_entry():
    broken = edited(CULTURES, lambda d: by_id(d["cultures"], "aterian").pop("to_ka_bp"))
    with pytest.raises(InputError) as refused:
        cc.findings(broken, land())
    said = str(refused.value)
    assert said.startswith(f"{CULTURES}: aterian: field 'to_ka_bp' is missing. Fix: "), said
    assert "`to_ka_bp: 40`" in said, said


def first_historical(data: dict) -> dict:
    return next(row for row in data["rows"] if row["kind"] == "historical")


MISSHAPEN = [
    # (file, change, the entry the message must name)
    (WRITTEN, lambda d: by_id(d["rows"], "linear-b").update({"from": "-1450"}), "linear-b"),
    (EXPANSIONS, lambda d: first_historical(d).update(start_year="1500"), None),
    (EXPANSIONS, lambda d: first_historical(d).update(start_year=None), None),
    (CULTURES, lambda d: by_id(d["cultures"], "aterian")["bbox"][0].__setitem__(0, "-17"), "aterian"),
    (CULTURES, lambda d: by_id(d["cultures"], "aterian").update(makers=[["H. sapiens"]]), "aterian"),
    (CULTURES, lambda d: by_id(d["cultures"], "aterian").update(source=["a", "b"]), "aterian"),
    (BANDS, lambda d: by_id(d["species"], "floresiensis")["ranges"][0]["polygon"][0].__setitem__(0, "120"), "floresiensis"),
    (ARRIVALS, lambda d: d.update(regions=[]), "regions"),
    (ARRIVALS, lambda d: d["other_hominins"][0].update(id=["x"]), "entry 1"),
    (ARRIVALS, lambda d: d.pop("other_hominins"), "top level"),
    (TIME_USE, lambda d: d.update(human_baseline=None), "top level"),
    (DEMOGRAPHY, lambda d: d.pop("research"), "research"),
    (DEMOGRAPHY, lambda d: d.update(research=None), "research"),
    (DEMOGRAPHY, lambda d: d.update(sources="soon"), None),
]


@pytest.mark.parametrize("file, change, entry", MISSHAPEN)
def test_a_wrongly_typed_field_names_the_file_entry_and_fix(file, change, entry):
    with pytest.raises(InputError) as refused:
        cc.findings(edited(file, change), land())
    said = str(refused.value)
    assert said.startswith(f"{file}: {entry}: " if entry else f"{file}: ") and "Fix: make it look like" in said, said


def test_the_record_fails_on_growth_only():
    def finding(entry):
        return cc.Finding("no-source", "f.yaml", entry, "no source", "name one")

    recorded = {"no-source": ["f.yaml | a", "f.yaml | b"]}
    assert cc.grown([finding("a"), finding("b")], recorded) == []
    assert cc.grown([finding("a")], recorded) == []                         # fewer
    assert cc.grown([finding("a"), finding("c")], recorded) == []           # as many as recorded
    assert cc.grown([finding("a"), finding("b"), finding("c")], recorded) == [finding("c")]
    assert cc.grown([cc.Finding("dates", "f.yaml", "a", "p", "x")], recorded)  # a rule with nothing recorded
