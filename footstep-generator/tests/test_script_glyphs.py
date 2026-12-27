"""The committed sign tables and font subsets are the ones script_glyphs.py builds, and a mistake in a sign spec is
refused with the file, the script and the item to fix."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from glyphs import scripts, write  # noqa: E402
from input_errors import InputError  # noqa: E402


def test_committed_tables_are_current():
    built = write.dumps(scripts.tables())
    assert write.TABLES_PATH.read_text() == built


def test_fonts_were_built_for_these_tables():
    manifest = json.loads((write.FONTS_DIR / "manifest.json").read_text())
    tables = scripts.tables()
    assert set(manifest) == set(tables)
    for code, table in tables.items():
        # A table change that adds a sign needs `script_glyphs.py --fonts` again.
        assert manifest[code]["chars"] == write.chars_of(table), code


@pytest.mark.parametrize("spec, said", [
    ("b=BETA bb=BETA", "'bb' is not a sound"),        # would be dropped without a word
    ("b=BETA b=ALPHA", "'b' is listed twice"),        # the first would be overwritten
    ("b=BETTA", "no Unicode character has this name"),
    ("b", "not sound=VALUE"),
])
def test_a_bad_spec_names_the_file_the_script_and_the_fix(monkeypatch, spec, said):
    broken = scripts.Script("Noto Sans", lambda: scripts.alphabet(scripts.letters("GREEK SMALL LETTER ", spec)))
    monkeypatch.setattr(scripts, "SCRIPTS", {"Grek": broken})
    with pytest.raises(InputError) as refused:
        scripts.tables()
    message = str(refused.value)
    assert message.startswith("footstep-generator/glyphs/scripts.py: script Grek, "), message
    assert said in message and "Fix: " in message, message


def test_a_sign_the_script_needs_and_lacks_names_the_script_and_the_sound(monkeypatch):
    # An abjad written with vowel letters needs A, I and U.
    broken = scripts.Script("Noto Sans Hebrew", lambda: scripts.abjad("HEBREW LETTER ", "b=BET", vowel_letters=True))
    monkeypatch.setattr(scripts, "SCRIPTS", {"Hebr": broken})
    with pytest.raises(InputError) as refused:
        scripts.tables()
    assert str(refused.value).startswith("footstep-generator/glyphs/scripts.py: script Hebr, "), str(refused.value)
    assert "Fix: " in str(refused.value)
