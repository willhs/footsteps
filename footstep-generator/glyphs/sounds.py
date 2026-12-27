"""The sounds a name is made of, and which sound stands in for one a script cannot write."""
from __future__ import annotations

VOWELS = ["a", "e", "i", "o", "u", "ə"]  # the order of every per-vowel list
CONSONANTS = (
    "p b t d k g q ʔ f v θ ð s z ʃ ʒ x ɣ ħ ʕ h m n ɲ ŋ l r ɬ j w "
    "ts dz tʃ dʒ tɬ kp gb ǀ ǃ ǁ ǂ ʘ"
).split()
INHERENT = ("a", "ə")  # the vowels a consonant letter carries by itself: they get no sign of their own

# When a script has no sign for a sound, the next sounds to try.
NEAR = {
    "b": ["p", "v"], "p": ["b", "f"], "d": ["t"], "t": ["d"], "g": ["k"],
    "k": ["g", "q", "x"], "q": ["k"], "f": ["p", "v"], "v": ["w", "b", "f"],
    "θ": ["t", "s"], "ð": ["d", "z"], "s": ["ʃ", "ts"], "z": ["s", "dz"],
    "ʃ": ["s", "tʃ"], "ʒ": ["ʃ", "z", "dʒ"], "tʃ": ["ʃ", "ts", "k"],
    "dʒ": ["dz", "ʒ", "j", "g"], "ts": ["s", "tʃ", "t"], "dz": ["z", "dʒ", "d"],
    "x": ["h", "k", "ħ"], "ɣ": ["g", "x", "h"], "ħ": ["h", "x"], "ʕ": ["ʔ"],
    "h": ["x", "ħ"], "m": ["n"], "n": ["m"], "ɲ": ["n"], "ŋ": ["n", "g"],
    "l": ["r"], "r": ["l"], "ɬ": ["l", "s"], "tɬ": ["t", "l"], "j": ["i"],
    "w": ["u", "v"], "kp": ["k", "p"], "gb": ["g", "b"], "ǀ": ["k"], "ǃ": ["k"],
    "ǁ": ["k"], "ǂ": ["k"], "ʘ": ["p"], "ə": ["e", "a"], "e": ["i", "a"],
    "o": ["u", "a"], "i": ["e"], "u": ["o"], "a": ["ə"],
}  # fmt: skip


def with_near(sound: str) -> list:
    return [sound, *NEAR.get(sound, [])]


def along(table: dict, sound: str) -> list:
    """The table's entries for a sound and then for its neighbours, those it has."""
    return [table[s] for s in with_near(sound) if s in table]


def find(table: dict, sound: str, depth: int = 2) -> str | None:
    """The table's sign for a sound, or for the nearest sound it has one for (neighbours of neighbours too)."""
    if sound in table:
        return table[sound]
    if not depth:
        return None
    for near in NEAR.get(sound, []):
        got = find(table, near, depth - 1)
        if got is not None:
            return got
    return None
