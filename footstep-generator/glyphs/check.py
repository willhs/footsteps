"""What a spec in scripts.py must be. `scripts.tables` adds the file and script to a BadSpec."""
from __future__ import annotations

import unicodedata
from collections.abc import Collection

SPEC_FILE = "footstep-generator/glyphs/scripts.py"


class BadSpec(Exception):
    def __init__(self, entry: str, problem: str, fix: str):
        super().__init__(entry, problem, fix)


def sign(name: str) -> str:
    try:
        return unicodedata.lookup(name)
    except KeyError:
        raise BadSpec(f"sign {name!r}", "no Unicode character has this name",
                      "correct the name (names are listed at https://unicode.org/charts)") from None


def pairs(spec: str, sounds: Collection[str]) -> list[tuple[str, str]]:
    """The "sound=VALUE" items of a spec. A mistyped or repeated sound would otherwise be dropped without a word."""
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for item in spec.split():
        sound, equals, value = item.partition("=")
        if not equals or not value:
            raise BadSpec(f"item {item!r}", "not sound=VALUE", "write it as e.g. b=BETA")
        if sound not in sounds:
            raise BadSpec(f"item {item!r}", f"{sound!r} is not a sound",
                          "use one of CONSONANTS or VOWELS in glyphs/fill.py (A, I, U for an abjad's vowel letters)")
        if sound in seen:
            raise BadSpec(f"item {item!r}", f"{sound!r} is listed twice", "keep one of the two")
        seen.add(sound)
        out.append((sound, value))
    return out


def one_subset(code: str, chars: str, urls: list[str]) -> str:
    """Google Fonts answers a `text=` request with one woff2 only while the text is short enough."""
    if len(urls) != 1:
        raise BadSpec(f"script {code}", f"{len(chars)} characters got {len(urls)} font subsets, not one",
                      "write fewer signs in its table, or teach glyphs/write.py to keep several subsets")
    return urls[0]
