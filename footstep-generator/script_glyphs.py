"""Which signs each script uses for which sound, and the web fonts that draw them.

Writes footsteps-web/lib/scriptGlyphs.json, the tables lib/scripts.ts spells names from.
Every table is filled for every sound here (including the "no such letter, use the
nearest" fallbacks), so the app only lays syllables out. Signs are looked up by their
Unicode name, never pasted, so a wrong code point cannot slip in. The rules are those of
docs/research/0031-imagined-names-and-scripts.

With --fonts it also downloads, from Google Fonts, one Noto subset per script holding
exactly the characters in that script's table (SIL OFL 1.1) into
footsteps-web/public/fonts/scripts/. Run it after any change to a table:

    poetry run python footstep-generator/script_glyphs.py --fonts
"""

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from functools import lru_cache
from pathlib import Path

WEB = Path(__file__).resolve().parents[1] / "footsteps-web"
TABLES_PATH = WEB / "lib" / "scriptGlyphs.json"
FONTS_DIR = WEB / "public" / "fonts" / "scripts"

VOWELS = ["a", "e", "i", "o", "u", "ə"]  # the order of every per-vowel list
CONSONANTS = (
    "p b t d k g q ʔ f v θ ð s z ʃ ʒ x ɣ ħ ʕ h m n ɲ ŋ l r ɬ j w "
    "ts dz tʃ dʒ tɬ kp gb ǀ ǃ ǁ ǂ ʘ"
).split()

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


def find(table: dict, sound: str, depth: int = 2) -> str | None:
    """The table's sign for a sound, or for the nearest sound it has one for."""
    if sound in table:
        return table[sound]
    if not depth:
        return None
    for near in NEAR.get(sound, []):
        got = find(table, near, depth - 1)
        if got is not None:
            return got
    return None


def ch(name: str) -> str:
    """The character with this Unicode name; "A+B" is two of them in a row."""
    return "".join(unicodedata.lookup(part) for part in name.split("+"))


def letters(prefix: str, names: str) -> dict:
    """letters("X ", "a=ALF b=BET") -> {"a": <X ALF>, "b": <X BET>}."""
    pairs = (item.split("=") for item in names.split())
    return {
        sound: "".join(ch(prefix + part.replace("_", " ")) for part in name.split("+"))
        for sound, name in pairs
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


def with_near(sound: str) -> list:
    return [sound, *NEAR.get(sound, [])]


def resolved(table: dict, sounds: list) -> dict:
    """The table filled for every sound it can write, fallbacks included."""
    return {s: sign for s in sounds if (sign := find(table, s))}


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
    initial = [carrier + ("" if v in "aə" else medial[i]) for i, v in enumerate(VOWELS)]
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
    vowel_signs = letters(f"{script} VOWEL SIGN ", signs)
    alone = letters(f"{script} LETTER ", independent)
    link = ch(f"{script} {virama}") if virama else ""
    written = resolved(table, CONSONANTS)
    return {
        "kind": "abugida",
        "letters": written,
        "aspirates": letters(f"{script} LETTER ", aspirates),
        "signs": ["" if v in "aə" else find(vowel_signs, v) or "" for v in VOWELS],
        "independent": [find(alone, v) or alone["a"] for v in VOWELS],
        "link": link,
        "coda": {s: sign + link for s, sign in written.items()} if virama else {},
    }


def tibetan() -> dict:
    table = letters(
        "TIBETAN LETTER ",
        "k=KA g=GA ŋ=NGA tʃ=CA dʒ=JA ɲ=NYA t=TA d=DA n=NA p=PA b=BA m=MA ts=TSA "
        "dz=DZA w=WA ʒ=ZHA z=ZA j=YA r=RA l=LA ʃ=SHA s=SA h=HA ʔ=A",
    )
    signs = letters("TIBETAN VOWEL SIGN ", "i=I u=U e=E o=O")
    vowel_signs = ["" if v in "aə" else find(signs, v) or "" for v in VOWELS]
    return {
        "kind": "abugida",
        "letters": {s: find(table, s) or table["ʔ"] for s in CONSONANTS},
        "aspirates": {},
        "medials": letters("TIBETAN SUBJOINED LETTER ", "r=RA l=LA j=YA w=WA"),
        "signs": vowel_signs,
        "independent": [table["ʔ"] + sign for sign in vowel_signs],
        "link": "",
        "coda": resolved(table, CONSONANTS),
        "join": ch("TIBETAN MARK INTERSYLLABIC TSHEG"),
    }


# ---------- syllabaries (and signs used for their sound) ----------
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


def series(mapping: str) -> dict:
    """series("p=P b=P") -> {"p": "P", "b": "P"}: sound to a sign series."""
    return dict(item.split("=") for item in mapping.split())


def cuneiform() -> dict:
    signs = named(r"^CUNEIFORM SIGN ([A-Z]+)$")
    C = series(
        "b=B p=P d=D t=T g=G k=K q=Q l=L m=M n=N r=R s=S z=Z ʃ=SH h=H x=H ħ=H "
        "ts=Z tʃ=SH dʒ=Z f=P v=B w=W j=I"
    )
    V = {"a": "A", "e": "E", "i": "I", "u": "U", "o": "U", "ə": "A"}

    def coda_sign(sound, v):
        return next(
            (signs[V[v] + C[x]] for x in with_near(sound) if x in C and V[v] + C[x] in signs),
            None,
        )

    out = syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: [C[x] for x in with_near(s) if x in C],
        vowel_of=lambda v: [V[v], "A", "I", "U"],
        alone=lambda v: signs.get(V[v]) or signs["A"],
        coda_sign=coda_sign,
    )
    # Determinatives, read silently: a man's name after DISH, a town's after URU.
    out["around"] = {
        "person": [ch("CUNEIFORM SIGN DISH"), ""],
        "village": [ch("CUNEIFORM SIGN URU"), ""],
    }
    return out


def old_persian() -> dict:
    signs = named(r"^OLD PERSIAN SIGN ([A-Z]+)$")
    C = series(
        "k=K g=G x=X tʃ=C dʒ=J t=T d=D θ=TH p=P b=B f=F n=N m=M j=Y r=R l=L v=V "
        "w=V s=S z=Z ʃ=SH h=H"
    )
    V = {"a": "A", "ə": "A", "e": "I", "i": "I", "o": "U", "u": "U"}
    return syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: [C[x] for x in with_near(s) if x in C],
        vowel_of=lambda v: [V[v], "A"],
        alone=lambda v: signs.get(V[v], ""),
        echo="a",  # a closing consonant is written with its Ca sign
    )


def linear_b() -> dict:
    signs = named(r"^LINEAR B SYLLABLE B\d+ ([A-Z]+)$")
    C = series(
        "p=P b=P f=P t=T θ=T d=D ð=D k=K g=K x=K ɣ=K q=Q m=M n=N ɲ=N ŋ=N r=R l=R "
        "s=S z=Z ʃ=S ʒ=Z ts=Z dz=Z tʃ=Z dʒ=Z j=J w=W v=W"
    )
    V = {"a": "A", "e": "E", "i": "I", "o": "O", "u": "U", "ə": "E"}
    # No sign for yi or wu: the vowel says it, not the next vowel along (ja for yi).
    merged = {"JI": "I", "WU": "U"}
    return syllabary(
        lambda c, v: signs.get(merged.get(c + v, c + v)),
        cons_of=lambda s: [C[s]] if s in C else [],
        vowel_of=lambda v: [V[v], "A", "E", "I", "O"],
        alone=lambda v: signs.get(V[v], ""),
        drop_coda=True,  # ko-no-so for Knossos
    )


def cherokee() -> dict:
    signs = named(r"^CHEROKEE LETTER ([A-Z]+)$")
    C = {
        sound: values.split(",")
        for sound, values in series(
            "k=K,G g=G,K h=H x=H l=L m=M n=N q=QU s=S ʃ=S z=S t=T,D d=D,T tɬ=TL,DL "
            "ts=TS tʃ=TS dʒ=TS w=W v=W j=Y r=L p=K b=W f=H"
        ).items()
    }
    V = {"a": "A", "e": "E", "i": "I", "o": "O", "u": "U", "ə": "V"}
    return syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: C.get(s) or [cc for x in NEAR.get(s, []) for cc in C.get(x, [])],
        vowel_of=lambda v: [V[v], "A"],
        alone=lambda v: signs.get(V[v], ""),
        coda_sign=lambda s, v: signs["S"] if s == "s" else "",
    )


def cree() -> dict:
    signs = named(r"^CANADIAN SYLLABICS ([A-Z]+)$")
    C = series(
        "p=P b=P f=P t=T d=T k=K g=K q=K x=K tʃ=C ts=C dʒ=C m=M n=N s=S z=S ʃ=SH "
        "j=Y w=W v=W l=L r=R"
    )
    V = {"a": "A", "e": "E", "ə": "E", "i": "I", "o": "O", "u": "O"}
    return syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: [C[s]] if s in C else [],
        vowel_of=lambda v: [V[v], "A"],
        alone=lambda v: signs.get(V[v], ""),
        drop_coda=True,
    )


def hiragana() -> dict:
    signs = named(r"^HIRAGANA LETTER ([A-Z]+)$")
    C = series(
        "k=K q=K x=H g=G s=S ʃ=S z=Z ʒ=Z dʒ=Z t=T ts=T tʃ=T d=D n=N ɲ=N ŋ=G h=H "
        "ħ=H f=H b=B v=B p=P m=M j=Y r=R l=R w=W"
    )
    V = {"a": "A", "ə": "A", "i": "I", "u": "U", "e": "E", "o": "O"}
    # Japanese has no yi, ye or wu apart from i, e and u.
    merged = {"YI": "I", "YE": "E", "WU": "U"}
    return syllabary(
        lambda c, v: signs.get(merged.get(c + v, c + v)),
        cons_of=lambda s: [C[x] for x in with_near(s) if x in C],
        vowel_of=lambda v: [V[v], "U", "A", "I", "O"],
        alone=lambda v: signs.get(V[v], ""),
        coda_sign=lambda s, v: signs["N"] if s in ("n", "m", "ŋ", "ɲ") else None,
        echo="u",
    )


# Characters used for their sound when Chinese writes a foreign name (traditional forms:
# everything here is before 1900). CJK ideographs have no descriptive Unicode names.
HAN = """
a阿 ba巴 da達 ga加 ka卡 la拉 ma馬 na那 pa帕 sa薩 ta塔 wa瓦 ya亞 ha哈 za札 sha沙 fa法
i伊 bi比 di迪 gi吉 ki基 li利 mi米 ni尼 pi皮 si西 ti提 wi維 yi伊 hi希 zi齊 shi希 fi菲
u烏 bu布 du杜 gu古 ku庫 lu魯 mu穆 nu努 pu普 su蘇 tu圖 wu武 yu尤 hu胡 zu祖 shu舒 fu夫
e埃 be貝 de德 ge格 ke克 le勒 me梅 ne內 pe佩 se塞 te特 we韋 ye耶 he赫 ze澤 she舍 fe費
o奧 bo博 do多 go戈 ko科 lo洛 mo莫 no諾 po波 so索 to托 wo沃 yo約 ho霍 zo佐 sho紹 fo佛
"""


def han() -> dict:
    table = {entry[:-1]: entry[-1] for entry in HAN.split()}
    codas = {"n": "恩", "m": "姆", "ŋ": "恩", "s": "斯", "k": "克", "t": "特", "l": "爾", "r": "爾"}
    C = series(
        "b=b d=d g=g k=k q=k l=l r=l m=m n=n ɲ=n ŋ=n p=p s=s t=t θ=s ð=d w=w v=w "
        "j=y h=h x=h ħ=h ɣ=h z=z ts=z dz=z ʃ=sh ʒ=sh tʃ=sh dʒ=z f=f"
    )
    V = {"a": "a", "ə": "e", "e": "e", "i": "i", "o": "o", "u": "u"}
    return syllabary(
        lambda c, v: table.get(c + v),
        cons_of=lambda s: [C[x] for x in with_near(s) if x in C],
        vowel_of=lambda v: [V[v], "a"],
        alone=lambda v: table.get(V[v]) or table["a"],
        coda_sign=lambda s, v: find(codas, s) or "",
    )


def hangul() -> dict:
    """Blocks are composed from jamo indices (Unicode's Hangul syllable formula)."""
    leads = {
        "g": 0, "k": 15, "n": 2, "d": 3, "t": 16, "r": 5, "l": 5, "m": 6, "b": 7,
        "p": 17, "f": 17, "v": 7, "s": 9, "ʃ": 9, "z": 12, "dʒ": 12, "tʃ": 14,
        "ts": 12, "h": 18, "x": 18, "ħ": 18, "ŋ": 11, "ɲ": 2, "j": 11, "w": 11, "q": 15,
    }  # fmt: skip
    vowels = {"a": 0, "e": 5, "ə": 4, "i": 20, "o": 8, "u": 13}
    tails = {"k": 1, "g": 1, "n": 4, "t": 7, "d": 7, "l": 8, "r": 8, "m": 16, "p": 17, "b": 17, "s": 19, "ŋ": 21}
    silent_lead, eu = 11, 18  # ieung, and the vowel a cluster's first consonant takes
    return {
        "kind": "hangul",
        "leads": {c: found if (found := find(leads, c)) is not None else silent_lead for c in CONSONANTS},
        "vowels": [vowels[v] for v in VOWELS],
        "tails": {c: found for c in CONSONANTS if (found := find(tails, c)) is not None},
        "silentLead": silent_lead,
        "clusterVowel": eu,
    }


def egyptian() -> dict:
    """Uniliteral signs, then the seated man after a person or the town sign."""
    glyph = "EGYPTIAN HIEROGLYPH "
    table = letters(
        glyph,
        "a=G001 e=M017 i=M017 ə=M017 o=G043 u=G043 w=G043 j=M017+M017 b=D058 p=Q003 "
        "f=I009 m=G017 n=N035 r=D021 l=E023 h=O004 ħ=V028 x=AA001 s=S029 z=O034 "
        "ʃ=N037 q=N029 k=V031 g=W011 t=X001 tʃ=V013 d=D046 dʒ=I010 ʕ=D036 ʔ=G001",
    )
    out = alphabet(table)
    out["around"] = {"person": ["", ch(glyph + "A001")], "village": ["", ch(glyph + "O049")]}
    return out


def ogham() -> dict:
    out = alphabet(
        letters(
            "OGHAM LETTER ",
            "b=BEITH p=BEITH l=LUIS f=FEARN v=FEARN w=FEARN s=SAIL ʃ=SAIL n=NION "
            "h=UATH x=UATH d=DAIR t=TINNE k=COLL q=CEIRT m=MUIN g=GORT ŋ=NGEADAL "
            "z=STRAIF r=RUIS a=AILM ə=AILM o=ONN u=UR e=EADHADH i=IODHADH j=IODHADH",
        )
    )
    frame = [ch("OGHAM FEATHER MARK"), ch("OGHAM REVERSED FEATHER MARK")]
    out["around"] = {"person": frame, "village": frame}
    return out


def runes() -> dict:
    rune = named(r"^RUNIC LETTER ([A-Z]+)")
    names = series(
        "f=FEHU v=FEHU u=URUZ o=OTHALAN θ=THURISAZ ð=THURISAZ a=ANSUZ ə=EHWAZ r=RAIDO "
        "k=KAUNA q=KAUNA g=GEBO w=WUNJO h=HAGLAZ x=HAGLAZ n=NAUDIZ i=ISAZ j=JERAN "
        "p=PERTHO z=ALGIZ s=SOWILO ʃ=SOWILO t=TIWAZ b=BERKANAN e=EHWAZ m=MANNAZ "
        "l=LAUKAZ ŋ=INGWAZ d=DAGAZ"
    )
    return alphabet({sound: rune[name] for sound, name in names.items()})


def greek() -> dict:
    table = letters(
        "GREEK SMALL LETTER ",
        "a=ALPHA e=EPSILON ə=EPSILON i=IOTA j=IOTA o=OMICRON u=OMICRON+UPSILON "
        "w=OMICRON+UPSILON b=BETA v=BETA g=GAMMA ɣ=GAMMA d=DELTA ð=DELTA z=ZETA "
        "θ=THETA k=KAPPA q=KAPPA l=LAMDA m=MU n=NU p=PI r=RHO s=SIGMA ʃ=SIGMA t=TAU "
        "f=PHI x=CHI ts=TAU+SIGMA tʃ=TAU+SIGMA",
    )
    finals = {ch("GREEK SMALL LETTER SIGMA"): ch("GREEK SMALL LETTER FINAL SIGMA")}
    return alphabet(table, capital=True, finals=finals)


def tables() -> dict:
    """One table per script, keyed by ISO 15924 code. Latin needs none."""
    brahmi = abugida("BRAHMI", virama="VIRAMA")
    return {
        "Grek": greek(),
        "Cyrl": alphabet(
            letters(
                "CYRILLIC SMALL LETTER ",
                "a=A b=BE v=VE w=VE g=GHE d=DE e=IE ə=IE ʒ=ZHE z=ZE i=I j=SHORT_I k=KA "
                "q=KA l=EL m=EM n=EN o=O p=PE r=ER s=ES t=TE u=U f=EF x=HA h=HA ts=TSE "
                "tʃ=CHE ʃ=SHA dʒ=DZHE",
            ),
            capital=True,
        ),
        "Geor": alphabet(
            letters(
                "GEORGIAN LETTER ",
                "a=AN b=BAN g=GAN d=DON e=EN ə=EN v=VIN w=VIN z=ZEN t=TAN i=IN j=IN "
                "k=KHAR l=LAS m=MAN n=NAR o=ON p=PHAR ʒ=ZHAR r=RAE s=SAN u=UN q=QAR "
                "ɣ=GHAN ʃ=SHIN tʃ=CHIN ts=CAN dz=JIL dʒ=JHAN x=XAN h=HAE",
            )
        ),
        "Armn": alphabet(
            letters(
                "ARMENIAN SMALL LETTER ",
                "a=AYB b=BEN g=GIM d=DA e=ECH ə=ET z=ZA t=TIWN ʒ=ZHE i=INI l=LIWN "
                "x=XEH ts=CA k=KEN h=HO dz=JA ɣ=GHAD tʃ=CHA m=MEN j=YI n=NOW ʃ=SHA "
                "o=VO p=PEH dʒ=JHEH r=REH s=SEH v=VEW w=VEW u=VO+YIWN f=FEH q=KEH",
            ),
            capital=True,
        ),
        "Copt": alphabet(
            letters(
                "COPTIC SMALL LETTER ",
                "a=ALFA b=VIDA v=VIDA g=GAMMA d=DALDA e=EIE ə=EIE z=ZATA θ=THETHE "
                "i=IAUDA j=IAUDA k=KAPA q=KAPA l=LAULA m=MI n=NI o=O p=PI r=RO s=SIMA "
                "t=TAU u=O+UA w=O+UA f=FEI x=KHEI ʃ=SHEI h=HORI dʒ=GANGIA tʃ=SHIMA",
            ),
            capital=True,
        ),
        "Runr": runes(),
        "Ogam": ogham(),
        "Egyp": egyptian(),
        "Phnx": abjad(
            "PHOENICIAN LETTER ",
            "ʔ=ALF b=BET g=GAML d=DELT h=HE w=WAU z=ZAI ħ=HET j=YOD k=KAF l=LAMD "
            "m=MEM n=NUN s=SEMK ʕ=AIN p=PE ts=SADE q=QOF r=ROSH ʃ=SHIN t=TAU",
        ),
        "Armi": abjad(
            "IMPERIAL ARAMAIC LETTER ",
            "ʔ=ALEPH b=BETH g=GIMEL d=DALETH h=HE w=WAW z=ZAYIN ħ=HETH j=YODH k=KAPH "
            "l=LAMEDH m=MEM n=NUN s=SAMEKH ʕ=AYIN p=PE ts=SADHE q=QOPH r=RESH ʃ=SHIN "
            "t=TAW",
        ),
        "Sarb": abjad(
            "OLD SOUTH ARABIAN LETTER ",
            "ʔ=ALEF b=BETH g=GIMEL d=DALETH h=HE w=WAW z=ZAYN ħ=HETH x=KHETH j=YODH "
            "k=KAPH l=LAMEDH m=MEM n=NUN s=SAMEKH ʕ=AYN f=FE ts=SADHE q=QOPH r=RESH "
            "ʃ=SHIN t=TAW θ=THAW ð=DHALETH ɣ=GHAYN",
        ),
        "Hebr": abjad(
            "HEBREW LETTER ",
            "ʔ=ALEF b=BET v=VAV g=GIMEL d=DALET h=HE w=VAV z=ZAYIN ħ=HET x=HET j=YOD "
            "k=KAF l=LAMED m=MEM n=NUN s=SAMEKH ʕ=AYIN p=PE f=PE ts=TSADI q=QOF "
            "r=RESH ʃ=SHIN t=TAV A=ALEF I=YOD U=VAV",
            vowel_letters=True,
            finals="k=FINAL_KAF m=FINAL_MEM n=FINAL_NUN p=FINAL_PE ts=FINAL_TSADI",
        ),
        "Syrc": abjad(
            "SYRIAC LETTER ",
            "ʔ=ALAPH b=BETH g=GAMAL d=DALATH h=HE w=WAW z=ZAIN ħ=HETH j=YUDH k=KAPH "
            "l=LAMADH m=MIM n=NUN s=SEMKATH ʕ=E p=PE ts=SADHE q=QAPH r=RISH ʃ=SHIN "
            "t=TAW A=ALAPH I=YUDH U=WAW",
            vowel_letters=True,
        ),
        "Arab": abjad(
            "ARABIC LETTER ",
            "ʔ=ALEF b=BEH p=BEH t=TEH θ=THEH dʒ=JEEM g=JEEM ħ=HAH x=KHAH d=DAL "
            "ð=THAL r=REH z=ZAIN s=SEEN ʃ=SHEEN ʕ=AIN ɣ=GHAIN f=FEH q=QAF k=KAF "
            "l=LAM m=MEEM n=NOON h=HEH w=WAW j=YEH A=ALEF I=YEH U=WAW",
            vowel_letters=True,
        ),
        "Tfng": abjad(
            "TIFINAGH LETTER ",
            "ʔ=YA b=YAB g=YAG d=YAD h=YAH ħ=YAHH x=YAKH w=YAW z=YAZ ʒ=YAJ dʒ=YAJ "
            "j=YAY k=YAK l=YAL m=YAM n=YAN s=YAS ʕ=YAA f=YAF q=YAQ r=YAR ʃ=YASH "
            "t=YAT ɣ=YAGH tʃ=YACH",
        ),
        "Brah": brahmi,
        "Deva": abugida("DEVANAGARI"),
        "Beng": abugida("BENGALI", cons=INDIC_CONS.replace("v=VA w=VA", "v=BA w=BA")),
        "Taml": abugida(
            "TAMIL",
            cons="k=KA ŋ=NGA tʃ=CA ɲ=NYA t=TA n=NA p=PA m=MA j=YA r=RA l=LA v=VA "
            "w=VA ʃ=SSA s=SA h=HA dʒ=JA",
            aspirates="",
        ),
        "Tglg": abugida(
            "TAGALOG",
            virama=None,
            cons="k=KA g=GA ŋ=NGA t=TA d=DA n=NA p=PA b=BA m=MA j=YA l=LA w=WA s=SA h=HA",
            aspirates="",
            signs="i=I e=I u=U o=U",
            independent="a=A i=I e=I u=U o=U",
        ),
        "Tibt": tibetan(),
        "Ethi": ethiopic(),
        "Xsux": cuneiform(),
        "Xpeo": old_persian(),
        "Linb": linear_b(),
        "Cher": cherokee(),
        "Cans": cree(),
        "Hira": hiragana(),
        "Hang": hangul(),
        "Hani": han(),
    }


def ethiopic() -> dict:
    signs = named(r"^ETHIOPIC SYLLABLE ([A-Z ]+)$")
    C = series(
        "h=H l=L ħ=HH m=M r=R s=S ʃ=SH q=Q b=B v=V t=T tʃ=C x=X n=N ɲ=NY "
        "ʔ=GLOTTAL_ k=K w=W ʕ=PHARYNGEAL_ z=Z ʒ=ZH j=Y d=D dʒ=J g=G ts=TS f=F p=P"
    )
    C = {sound: value.replace("_", " ") for sound, value in C.items()}
    V = {"a": "AA", "ə": "A", "e": "EE", "i": "I", "o": "O", "u": "U", "none": "E"}

    def bare(sound, v):
        # A consonant with no vowel is written in the sixth order.
        return next(
            (signs[C[x] + "E"] for x in with_near(sound) if x in C and C[x] + "E" in signs),
            None,
        )

    return syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: [C[x] for x in with_near(s) if x in C],
        vowel_of=lambda v: [V[v]],
        alone=lambda v: signs.get("GLOTTAL " + V[v], ""),
        coda_sign=bare,
        echo="none",
    )


# ---------- fonts ----------
FAMILIES = {
    "Grek": "Noto Sans",
    "Cyrl": "Noto Sans",
    "Geor": "Noto Sans Georgian",
    "Armn": "Noto Sans Armenian",
    "Copt": "Noto Sans Coptic",
    "Runr": "Noto Sans Runic",
    "Ogam": "Noto Sans Ogham",
    "Egyp": "Noto Sans Egyptian Hieroglyphs",
    "Phnx": "Noto Sans Phoenician",
    "Armi": "Noto Sans Imperial Aramaic",
    "Sarb": "Noto Sans Old South Arabian",
    "Hebr": "Noto Sans Hebrew",
    "Syrc": "Noto Sans Syriac",
    "Arab": "Noto Naskh Arabic",
    "Tfng": "Noto Sans Tifinagh",
    "Brah": "Noto Sans Brahmi",
    "Deva": "Noto Sans Devanagari",
    "Beng": "Noto Sans Bengali",
    "Taml": "Noto Sans Tamil",
    "Tglg": "Noto Sans Tagalog",
    "Tibt": "Noto Serif Tibetan",
    "Ethi": "Noto Sans Ethiopic",
    "Xsux": "Noto Sans Cuneiform",
    "Xpeo": "Noto Sans Old Persian",
    "Linb": "Noto Sans Linear B",
    "Cher": "Noto Sans Cherokee",
    "Cans": "Noto Sans Canadian Aboriginal",
    "Hira": "Noto Sans JP",
    "Hang": "Noto Sans KR",
    "Hani": "Noto Sans TC",
}

# Google Fonts only serves woff2 to a browser that says it can read it.
BROWSER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
HANGUL_BASE, HANGUL_VOWELS, HANGUL_TAILS = 0xAC00, 21, 28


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


def fetch_fonts(built: dict) -> None:
    import requests  # only needed for --fonts

    def get(url, **kwargs):
        response = requests.get(url, headers={"User-Agent": BROWSER_AGENT}, timeout=60, **kwargs)
        response.raise_for_status()
        return response

    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for code, table in built.items():
        family, chars = FAMILIES[code], chars_of(table)
        css = get(
            "https://fonts.googleapis.com/css2", params={"family": family, "text": chars}
        ).text
        urls = re.findall(r"url\((https:[^)]+)\) format\('woff2'\)", css)
        if len(urls) != 1:
            raise RuntimeError(f"{code}: {len(chars)} characters is too many for one subset")
        [url] = urls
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
    for family in sorted(set(FAMILIES.values())):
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


def dumps(built: dict) -> str:
    """One script per line, so a change shows which script it touched."""
    lines = (
        f'"{code}":' + json.dumps(table, ensure_ascii=False, separators=(",", ":"))
        for code, table in built.items()
    )
    return "{\n" + ",\n".join(lines) + "\n}\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--fonts", action="store_true", help="also download the font subsets")
    args = parser.parse_args()
    built = tables()
    TABLES_PATH.write_text(dumps(built))
    print(f"{TABLES_PATH.name}: {len(built)} scripts, {TABLES_PATH.stat().st_size} bytes")
    if args.fonts:
        fetch_fonts(built)


if __name__ == "__main__":
    main()
