"""Which signs each script uses for which sound, and the web fonts that draw them.

Writes footsteps-web/lib/scriptGlyphs.json, the tables lib/scripts.ts spells names from.

With --fonts it also downloads, from Google Fonts, one Noto subset per script into
footsteps-web/public/fonts/scripts/. Run it after any change to a table:

    poetry run python footstep-generator/script_glyphs.py --fonts

The signs are in glyphs/scripts.py; glyphs/__init__.py lists the other steps.
"""

import argparse

from glyphs import scripts, write


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--fonts", action="store_true", help="also download the font subsets")
    args = parser.parse_args()
    built = scripts.tables()
    write.TABLES_PATH.write_text(write.dumps(built))
    print(f"{write.TABLES_PATH.name}: {len(built)} scripts, {write.TABLES_PATH.stat().st_size} bytes")
    if args.fonts:
        write.fetch_fonts(built, {code: script.family for code, script in scripts.SCRIPTS.items()})


if __name__ == "__main__":
    main()
