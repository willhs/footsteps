"""Lay a script's signs out by kind, every sound filled in (the "no such letter, use the nearest" fallbacks
included), so the app only lays syllables out."""
from __future__ import annotations

from glyphs.check import sign
from glyphs.read import letters
from glyphs.sounds import CONSONANTS, INHERENT, VOWELS, along, find


def resolved(table: dict, sounds: list) -> dict:
    """The table filled for every sound it can write, fallbacks included."""
    return {s: found for s in sounds if (found := find(table, s))}


def vowel_marks(signs: dict) -> list:
    """Per vowel, the mark added to a consonant; none for the vowel the consonant already carries."""
    return ["" if v in INHERENT else find(signs, v) for v in VOWELS]


# ---------- alphabets: a letter per sound ----------
def alphabet(table: dict, capital: bool = False, finals: dict | None = None) -> dict:
    out = {"kind": "alphabet", "letters": resolved(table, CONSONANTS + VOWELS)}
    if capital:
        out["capital"] = True
    if finals:
        out["finals"] = finals
    return out


# ---------- abjads: consonants, sometimes with long-vowel letters ----------
def abjad(prefix: str, names: str, vowel_letters=False, finals="") -> dict:
    """A word-initial vowel takes the glottal letter. With vowel_letters, vowels are
    written with the long-vowel letters A, I, U, as foreign names are spelled."""
    table = letters(prefix, names)
    carrier = table.get("ʔ", "")
    medial = [""] * len(VOWELS)
    if vowel_letters:
        medial = [table[{"e": "I", "i": "I", "o": "U", "u": "U"}.get(v, "A")] for v in VOWELS]
    initial = [carrier + ("" if v in INHERENT else medial[i]) for i, v in enumerate(VOWELS)]
    out = {
        "kind": "abjad",
        "letters": resolved(table, CONSONANTS),
        "initial": initial,
        "medial": medial,
    }
    if finals:
        out["finals"] = {table[s]: sign for s, sign in letters(prefix, finals).items()}
    return out


# ---------- Brahmic abugidas: a consonant carries "a", other vowels are signs ----------
# "th", "dh", "kh", "gh" in a romanised name are read as the aspirate letters.
INDIC_CONS = (
    "k=KA g=GA ŋ=NGA tʃ=CA dʒ=JA ɲ=NYA t=TA d=DA n=NA p=PA b=BA m=MA j=YA r=RA "
    "l=LA v=VA w=VA ʃ=SHA s=SA h=HA θ=THA ð=DHA x=KHA ɣ=GHA"
)
INDIC_ASPIRATES = "k=KHA g=GHA tʃ=CHA dʒ=JHA t=THA d=DHA p=PHA b=BHA"
INDIC_SIGNS = "i=I u=U e=E o=O"
INDIC_INDEPENDENT = "a=A i=I u=U e=E o=O"


def abugida(
    script: str,
    virama: str | None = "SIGN VIRAMA",
    cons: str = INDIC_CONS,
    aspirates: str = INDIC_ASPIRATES,
    signs: str = INDIC_SIGNS,
    independent: str = INDIC_INDEPENDENT,
) -> dict:
    """With no virama, a consonant closing a syllable is not written (Baybayin)."""
    table = letters(f"{script} LETTER ", cons)
    alone = letters(f"{script} LETTER ", independent)
    link = sign(f"{script} {virama}") if virama else ""
    written = resolved(table, CONSONANTS)
    return {
        "kind": "abugida",
        "letters": written,
        "aspirates": letters(f"{script} LETTER ", aspirates),
        "signs": vowel_marks(letters(f"{script} VOWEL SIGN ", signs)),
        "independent": [find(alone, v) for v in VOWELS],
        "link": link,
        "coda": {s: letter + link for s, letter in written.items()} if virama else {},
    }


# ---------- syllabaries (and signs used for their sound) ----------
def first_sign(signs: dict, series: dict, sound: str, before: str = "", after: str = "") -> str | None:
    """The first sign the script has along a sound and its neighbours: signs[before + series + after]."""
    keys = (before + name + after for name in along(series, sound))
    return next((signs[key] for key in keys if key in signs), None)


def syllabary(cv, cons_of, vowel_of, alone, coda_sign=None, echo=None, drop_coda=False):
    """cv(c, v) is a sign or None; alone(v) writes a vowel with no consonant.
    `onset` writes the consonant before the vowel, `cluster` an earlier consonant of a
    cluster and `coda` a closing one: with an echo vowel unless the script has a sign
    of its own for it (coda_sign) or does not write it (drop_coda)."""

    def sign(c, v):
        for cc in cons_of(c):
            for vv in vowel_of(v):
                if cv(cc, vv):
                    return cv(cc, vv)
        return None

    def coda(c, v):
        if drop_coda:
            return ""
        own = coda_sign(c, v) if coda_sign else None
        return own if own is not None else sign(c, echo or v) or ""

    return {
        "kind": "syllabary",
        "alone": [alone(v) for v in VOWELS],
        "onset": {c: [sign(c, v) or alone(v) for v in VOWELS] for c in CONSONANTS},
        "cluster": {c: [sign(c, echo or v) or "" for v in VOWELS] for c in CONSONANTS},
        "coda": {c: [coda(c, v) for v in VOWELS] for c in CONSONANTS},
    }
