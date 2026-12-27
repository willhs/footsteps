"""Write scriptGlyphs.json, and with `fetch_fonts` one Noto subset per script holding exactly the characters in that
script's table (SIL OFL 1.1)."""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

from input_errors import InputError

from glyphs import check

WEB = Path(__file__).resolve().parents[2] / "footsteps-web"
TABLES_PATH = WEB / "lib" / "scriptGlyphs.json"
FONTS_DIR = WEB / "public" / "fonts" / "scripts"

# Google Fonts only serves woff2 to a browser that says it can read it.
BROWSER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
HANGUL_BASE, HANGUL_VOWELS, HANGUL_TAILS = 0xAC00, 21, 28


def dumps(built: dict) -> str:
    """One script per line, so a change shows which script it touched."""
    lines = (
        f'"{code}":' + json.dumps(table, ensure_ascii=False, separators=(",", ":"))
        for code, table in built.items()
    )
    return "{\n" + ",\n".join(lines) + "\n}\n"


def chars_of(table: dict) -> str:
    """Every character this table can put in a name: what its font must hold."""
    if table["kind"] == "hangul":
        leads = set(table["leads"].values()) | {table["silentLead"]}

        def block(lead, vowel, tail=0):
            return chr(HANGUL_BASE + (lead * HANGUL_VOWELS + vowel) * HANGUL_TAILS + tail)

        # A syllable may close with a tail; a cluster's first consonant never does.
        # Keep this exact: past about 800 characters Google ignores text= (see fetch_fonts).
        tails = set(table["tails"].values()) | {0}
        blocks = {block(l, v, t) for l in leads for v in table["vowels"] for t in tails}
        blocks |= {block(l, table["clusterVowel"]) for l in leads}
        return "".join(sorted(blocks))
    found: set = set()

    def walk(value):
        if isinstance(value, str):
            found.update(value)
        elif isinstance(value, dict):
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)

    walk({key: value for key, value in table.items() if key != "kind"})
    if table.get("capital"):
        found.update("".join(sign[0].upper() for sign in table["letters"].values()))
    return "".join(sorted(found))


def fetch_fonts(built: dict, families: dict[str, str]) -> None:
    import requests  # only needed for --fonts

    def get(url, **kwargs):
        response = requests.get(url, headers={"User-Agent": BROWSER_AGENT}, timeout=60, **kwargs)
        response.raise_for_status()
        return response

    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for code, table in built.items():
        family, chars = families[code], chars_of(table)
        css = get(
            "https://fonts.googleapis.com/css2", params={"family": family, "text": chars}
        ).text
        urls = re.findall(r"url\((https:[^)]+)\) format\('woff2'\)", css)
        try:
            url = check.one_subset(code, chars, urls)
        except check.BadSpec as bad:
            raise InputError(check.SPEC_FILE, *bad.args) from bad
        data = get(url).content
        (FONTS_DIR / f"{code}.woff2").write_bytes(data)
        manifest[code] = {
            "family": family,
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "chars": chars,
        }
        print(f"{code}\t{family}\t{len(chars)} chars\t{len(data)} bytes")

    notices, licence = [], ""
    for family in sorted(set(families.values())):
        slug = family.lower().replace(" ", "")
        text = get(f"https://raw.githubusercontent.com/google/fonts/main/ofl/{slug}/OFL.txt").text
        notice, _, licence = text.partition("\n\n")
        notices.append(f"{family}: {notice.splitlines()[0]}")
    terms = "\n".join(line.rstrip() for line in licence.rstrip().splitlines())
    (FONTS_DIR / "OFL.txt").write_text(
        "Subsets of these Noto fonts, from Google Fonts:\n\n"
        + "\n".join(notices)
        + "\n\n"
        + terms
        + "\n"
    )
    (FONTS_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1) + "\n"
    )
    print(f"{sum(m['bytes'] for m in manifest.values())} bytes of fonts in all")
