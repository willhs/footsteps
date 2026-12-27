"""Read the hand-written specs: signs by their Unicode name."""
from __future__ import annotations

import re
import sys
import unicodedata
from functools import lru_cache

from glyphs import check
from glyphs.sounds import CONSONANTS, VOWELS

SOUNDS = frozenset([*CONSONANTS, *VOWELS, "A", "I", "U"])  # A, I, U: an abjad's long-vowel letters


def series(mapping: str) -> dict:
    """series("p=P b=P") -> {"p": "P", "b": "P"}: sound to a sign series."""
    return dict(check.pairs(mapping, SOUNDS))


def letters(prefix: str, names: str) -> dict:
    """letters("X ", "a=ALF b=BET") -> {"a": <X ALF>, "b": <X BET>}; "A+B" is two signs in a row."""
    return {
        sound: "".join(check.sign(prefix + part.replace("_", " ")) for part in name.split("+"))
        for sound, name in series(names).items()
    }


@lru_cache(maxsize=None)
def named(pattern: str) -> dict:
    """Every character whose name matches, keyed by the first group (first wins)."""
    out: dict = {}
    regex = re.compile(pattern)
    for code in range(sys.maxunicode + 1):
        match = regex.match(unicodedata.name(chr(code), ""))
        if match:
            out.setdefault(match.group(1), chr(code))
    return out
