"""The committed sign tables and font subsets are the ones script_glyphs.py builds."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import script_glyphs  # noqa: E402


def test_committed_tables_are_current():
    built = script_glyphs.dumps(script_glyphs.tables())
    assert script_glyphs.TABLES_PATH.read_text() == built


def test_fonts_were_built_for_these_tables():
    manifest = json.loads((script_glyphs.FONTS_DIR / "manifest.json").read_text())
    tables = script_glyphs.tables()
    assert set(manifest) == set(tables) == set(script_glyphs.FAMILIES)
    for code, table in tables.items():
        # A table change that adds a sign needs `script_glyphs.py --fonts` again.
        assert manifest[code]["chars"] == script_glyphs.chars_of(table), code
