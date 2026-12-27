"""The hand-written part: per script, which signs write which sound, and the Noto font that draws them.

To change a sign, edit its script here, then run `script_glyphs.py --fonts` (docs/ops/name-scripts.md).
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from input_errors import InputError

from glyphs import check
from glyphs.fill import INDIC_CONS, abjad, abugida, alphabet, first_sign, resolved, syllabary, vowel_marks
from glyphs.read import letters, named, series
from glyphs.sounds import CONSONANTS, VOWELS, along, find


def greek() -> dict:
    table = letters(
        "GREEK SMALL LETTER ",
        "a=ALPHA e=EPSILON ə=EPSILON i=IOTA j=IOTA o=OMICRON u=OMICRON+UPSILON "
        "w=OMICRON+UPSILON b=BETA v=BETA g=GAMMA ɣ=GAMMA d=DELTA ð=DELTA z=ZETA "
        "θ=THETA k=KAPPA q=KAPPA l=LAMDA m=MU n=NU p=PI r=RHO s=SIGMA ʃ=SIGMA t=TAU "
        "f=PHI x=CHI ts=TAU+SIGMA tʃ=TAU+SIGMA",
    )
    finals = {check.sign("GREEK SMALL LETTER SIGMA"): check.sign("GREEK SMALL LETTER FINAL SIGMA")}
    return alphabet(table, capital=True, finals=finals)


def cyrillic() -> dict:
    return alphabet(
        letters(
            "CYRILLIC SMALL LETTER ",
            "a=A b=BE v=VE w=VE g=GHE d=DE e=IE ə=IE ʒ=ZHE z=ZE i=I j=SHORT_I k=KA "
            "q=KA l=EL m=EM n=EN o=O p=PE r=ER s=ES t=TE u=U f=EF x=HA h=HA ts=TSE "
            "tʃ=CHE ʃ=SHA dʒ=DZHE",
        ),
        capital=True,
    )


def georgian() -> dict:
    return alphabet(
        letters(
            "GEORGIAN LETTER ",
            "a=AN b=BAN g=GAN d=DON e=EN ə=EN v=VIN w=VIN z=ZEN t=TAN i=IN j=IN "
            "k=KHAR l=LAS m=MAN n=NAR o=ON p=PHAR ʒ=ZHAR r=RAE s=SAN u=UN q=QAR "
            "ɣ=GHAN ʃ=SHIN tʃ=CHIN ts=CAN dz=JIL dʒ=JHAN x=XAN h=HAE",
        )
    )


def armenian() -> dict:
    return alphabet(
        letters(
            "ARMENIAN SMALL LETTER ",
            "a=AYB b=BEN g=GIM d=DA e=ECH ə=ET z=ZA t=TIWN ʒ=ZHE i=INI l=LIWN "
            "x=XEH ts=CA k=KEN h=HO dz=JA ɣ=GHAD tʃ=CHA m=MEN j=YI n=NOW ʃ=SHA "
            "o=VO p=PEH dʒ=JHEH r=REH s=SEH v=VEW w=VEW u=VO+YIWN f=FEH q=KEH",
        ),
        capital=True,
    )


def coptic() -> dict:
    return alphabet(
        letters(
            "COPTIC SMALL LETTER ",
            "a=ALFA b=VIDA v=VIDA g=GAMMA d=DALDA e=EIE ə=EIE z=ZATA θ=THETHE "
            "i=IAUDA j=IAUDA k=KAPA q=KAPA l=LAULA m=MI n=NI o=O p=PI r=RO s=SIMA "
            "t=TAU u=O+UA w=O+UA f=FEI x=KHEI ʃ=SHEI h=HORI dʒ=GANGIA tʃ=SHIMA",
        ),
        capital=True,
    )


def runes() -> dict:
    rune = named(r"^RUNIC LETTER ([A-Z]+)")
    names = series(
        "f=FEHU v=FEHU u=URUZ o=OTHALAN θ=THURISAZ ð=THURISAZ a=ANSUZ ə=EHWAZ r=RAIDO "
        "k=KAUNA q=KAUNA g=GEBO w=WUNJO h=HAGLAZ x=HAGLAZ n=NAUDIZ i=ISAZ j=JERAN "
        "p=PERTHO z=ALGIZ s=SOWILO ʃ=SOWILO t=TIWAZ b=BERKANAN e=EHWAZ m=MANNAZ "
        "l=LAUKAZ ŋ=INGWAZ d=DAGAZ"
    )
    return alphabet({sound: rune[name] for sound, name in names.items()})


def ogham() -> dict:
    out = alphabet(
        letters(
            "OGHAM LETTER ",
            "b=BEITH p=BEITH l=LUIS f=FEARN v=FEARN w=FEARN s=SAIL ʃ=SAIL n=NION "
            "h=UATH x=UATH d=DAIR t=TINNE k=COLL q=CEIRT m=MUIN g=GORT ŋ=NGEADAL "
            "z=STRAIF r=RUIS a=AILM ə=AILM o=ONN u=UR e=EADHADH i=IODHADH j=IODHADH",
        )
    )
    frame = [check.sign("OGHAM FEATHER MARK"), check.sign("OGHAM REVERSED FEATHER MARK")]
    out["around"] = {"person": frame, "village": frame}
    return out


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
    out["around"] = {"person": ["", check.sign(glyph + "A001")], "village": ["", check.sign(glyph + "O049")]}
    return out


def phoenician() -> dict:
    return abjad(
        "PHOENICIAN LETTER ",
        "ʔ=ALF b=BET g=GAML d=DELT h=HE w=WAU z=ZAI ħ=HET j=YOD k=KAF l=LAMD "
        "m=MEM n=NUN s=SEMK ʕ=AIN p=PE ts=SADE q=QOF r=ROSH ʃ=SHIN t=TAU",
    )


def aramaic() -> dict:
    return abjad(
        "IMPERIAL ARAMAIC LETTER ",
        "ʔ=ALEPH b=BETH g=GIMEL d=DALETH h=HE w=WAW z=ZAYIN ħ=HETH j=YODH k=KAPH "
        "l=LAMEDH m=MEM n=NUN s=SAMEKH ʕ=AYIN p=PE ts=SADHE q=QOPH r=RESH ʃ=SHIN "
        "t=TAW",
    )


def south_arabian() -> dict:
    return abjad(
        "OLD SOUTH ARABIAN LETTER ",
        "ʔ=ALEF b=BETH g=GIMEL d=DALETH h=HE w=WAW z=ZAYN ħ=HETH x=KHETH j=YODH "
        "k=KAPH l=LAMEDH m=MEM n=NUN s=SAMEKH ʕ=AYN f=FE ts=SADHE q=QOPH r=RESH "
        "ʃ=SHIN t=TAW θ=THAW ð=DHALETH ɣ=GHAYN",
    )


def hebrew() -> dict:
    return abjad(
        "HEBREW LETTER ",
        "ʔ=ALEF b=BET v=VAV g=GIMEL d=DALET h=HE w=VAV z=ZAYIN ħ=HET x=HET j=YOD "
        "k=KAF l=LAMED m=MEM n=NUN s=SAMEKH ʕ=AYIN p=PE f=PE ts=TSADI q=QOF "
        "r=RESH ʃ=SHIN t=TAV A=ALEF I=YOD U=VAV",
        vowel_letters=True,
        finals="k=FINAL_KAF m=FINAL_MEM n=FINAL_NUN p=FINAL_PE ts=FINAL_TSADI",
    )


def syriac() -> dict:
    return abjad(
        "SYRIAC LETTER ",
        "ʔ=ALAPH b=BETH g=GAMAL d=DALATH h=HE w=WAW z=ZAIN ħ=HETH j=YUDH k=KAPH "
        "l=LAMADH m=MIM n=NUN s=SEMKATH ʕ=E p=PE ts=SADHE q=QAPH r=RISH ʃ=SHIN "
        "t=TAW A=ALAPH I=YUDH U=WAW",
        vowel_letters=True,
    )


def arabic() -> dict:
    return abjad(
        "ARABIC LETTER ",
        "ʔ=ALEF b=BEH p=BEH t=TEH θ=THEH dʒ=JEEM g=JEEM ħ=HAH x=KHAH d=DAL "
        "ð=THAL r=REH z=ZAIN s=SEEN ʃ=SHEEN ʕ=AIN ɣ=GHAIN f=FEH q=QAF k=KAF "
        "l=LAM m=MEEM n=NOON h=HEH w=WAW j=YEH A=ALEF I=YEH U=WAW",
        vowel_letters=True,
    )


def tifinagh() -> dict:
    return abjad(
        "TIFINAGH LETTER ",
        "ʔ=YA b=YAB g=YAG d=YAD h=YAH ħ=YAHH x=YAKH w=YAW z=YAZ ʒ=YAJ dʒ=YAJ "
        "j=YAY k=YAK l=YAL m=YAM n=YAN s=YAS ʕ=YAA f=YAF q=YAQ r=YAR ʃ=YASH "
        "t=YAT ɣ=YAGH tʃ=YACH",
    )


def tamil() -> dict:
    return abugida(
        "TAMIL",
        cons="k=KA ŋ=NGA tʃ=CA ɲ=NYA t=TA n=NA p=PA m=MA j=YA r=RA l=LA v=VA "
        "w=VA ʃ=SSA s=SA h=HA dʒ=JA",
        aspirates="",
    )


def baybayin() -> dict:
    return abugida(
        "TAGALOG",
        virama=None,
        cons="k=KA g=GA ŋ=NGA t=TA d=DA n=NA p=PA b=BA m=MA j=YA l=LA w=WA s=SA h=HA",
        aspirates="",
        signs="i=I e=I u=U o=U",
        independent="a=A i=I e=I u=U o=U",
    )


def tibetan() -> dict:
    table = letters(
        "TIBETAN LETTER ",
        "k=KA g=GA ŋ=NGA tʃ=CA dʒ=JA ɲ=NYA t=TA d=DA n=NA p=PA b=BA m=MA ts=TSA "
        "dz=DZA w=WA ʒ=ZHA z=ZA j=YA r=RA l=LA ʃ=SHA s=SA h=HA ʔ=A",
    )
    vowel_signs = vowel_marks(letters("TIBETAN VOWEL SIGN ", "i=I u=U e=E o=O"))
    return {
        "kind": "abugida",
        "letters": {s: find(table, s) for s in CONSONANTS},
        "aspirates": {},
        "medials": letters("TIBETAN SUBJOINED LETTER ", "r=RA l=LA j=YA w=WA"),
        "signs": vowel_signs,
        "independent": [table["ʔ"] + sign for sign in vowel_signs],
        "link": "",
        "coda": resolved(table, CONSONANTS),
        "join": check.sign("TIBETAN MARK INTERSYLLABIC TSHEG"),
    }


def ethiopic() -> dict:
    signs = named(r"^ETHIOPIC SYLLABLE ([A-Z ]+)$")
    C = series(
        "h=H l=L ħ=HH m=M r=R s=S ʃ=SH q=Q b=B v=V t=T tʃ=C x=X n=N ɲ=NY "
        "ʔ=GLOTTAL_ k=K w=W ʕ=PHARYNGEAL_ z=Z ʒ=ZH j=Y d=D dʒ=J g=G ts=TS f=F p=P"
    )
    C = {sound: value.replace("_", " ") for sound, value in C.items()}
    V = {"a": "AA", "ə": "A", "e": "EE", "i": "I", "o": "O", "u": "U", "none": "E"}

    return syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: along(C, s),
        vowel_of=lambda v: [V[v]],
        alone=lambda v: signs["GLOTTAL " + V[v]],
        # A consonant with no vowel is written in the sixth order.
        coda_sign=lambda s, v: first_sign(signs, C, s, after=V["none"]),
        echo="none",
    )


def cuneiform() -> dict:
    signs = named(r"^CUNEIFORM SIGN ([A-Z]+)$")
    C = series(
        "b=B p=P d=D t=T g=G k=K q=Q l=L m=M n=N r=R s=S z=Z ʃ=SH h=H x=H ħ=H "
        "ts=Z tʃ=SH dʒ=Z f=P v=B w=W j=I"
    )
    V = {"a": "A", "e": "E", "i": "I", "u": "U", "o": "U", "ə": "A"}

    out = syllabary(
        lambda c, v: signs.get(c + v),
        cons_of=lambda s: along(C, s),
        vowel_of=lambda v: [V[v], "A", "I", "U"],
        alone=lambda v: signs[V[v]],
        coda_sign=lambda s, v: first_sign(signs, C, s, before=V[v]),
    )
    # Determinatives, read silently: a man's name after DISH, a town's after URU.
    out["around"] = {
        "person": [check.sign("CUNEIFORM SIGN DISH"), ""],
        "village": [check.sign("CUNEIFORM SIGN URU"), ""],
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
        cons_of=lambda s: along(C, s),
        vowel_of=lambda v: [V[v], "A"],
        alone=lambda v: signs[V[v]],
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
        alone=lambda v: signs[V[v]],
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
        cons_of=lambda s: C.get(s) or sum(along(C, s), []),  # a neighbour's series only when it has none itself
        vowel_of=lambda v: [V[v], "A"],
        alone=lambda v: signs[V[v]],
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
        alone=lambda v: signs[V[v]],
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
        cons_of=lambda s: along(C, s),
        vowel_of=lambda v: [V[v], "U", "A", "I", "O"],
        alone=lambda v: signs[V[v]],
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
        cons_of=lambda s: along(C, s),
        vowel_of=lambda v: [V[v], "a"],
        alone=lambda v: table[V[v]],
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


@dataclass(frozen=True)
class Script:
    family: str  # the Noto family on Google Fonts that draws it
    build: Callable[[], dict]


# Keyed by ISO 15924 code, in the order scriptGlyphs.json lists them. Latin needs none.
SCRIPTS = {
    "Grek": Script("Noto Sans", greek),
    "Cyrl": Script("Noto Sans", cyrillic),
    "Geor": Script("Noto Sans Georgian", georgian),
    "Armn": Script("Noto Sans Armenian", armenian),
    "Copt": Script("Noto Sans Coptic", coptic),
    "Runr": Script("Noto Sans Runic", runes),
    "Ogam": Script("Noto Sans Ogham", ogham),
    "Egyp": Script("Noto Sans Egyptian Hieroglyphs", egyptian),
    "Phnx": Script("Noto Sans Phoenician", phoenician),
    "Armi": Script("Noto Sans Imperial Aramaic", aramaic),
    "Sarb": Script("Noto Sans Old South Arabian", south_arabian),
    "Hebr": Script("Noto Sans Hebrew", hebrew),
    "Syrc": Script("Noto Sans Syriac", syriac),
    "Arab": Script("Noto Naskh Arabic", arabic),
    "Tfng": Script("Noto Sans Tifinagh", tifinagh),
    "Brah": Script("Noto Sans Brahmi", lambda: abugida("BRAHMI", virama="VIRAMA")),
    "Deva": Script("Noto Sans Devanagari", lambda: abugida("DEVANAGARI")),
    "Beng": Script("Noto Sans Bengali", lambda: abugida("BENGALI", cons=INDIC_CONS.replace("v=VA w=VA", "v=BA w=BA"))),
    "Taml": Script("Noto Sans Tamil", tamil),
    "Tglg": Script("Noto Sans Tagalog", baybayin),
    "Tibt": Script("Noto Serif Tibetan", tibetan),
    "Ethi": Script("Noto Sans Ethiopic", ethiopic),
    "Xsux": Script("Noto Sans Cuneiform", cuneiform),
    "Xpeo": Script("Noto Sans Old Persian", old_persian),
    "Linb": Script("Noto Sans Linear B", linear_b),
    "Cher": Script("Noto Sans Cherokee", cherokee),
    "Cans": Script("Noto Sans Canadian Aboriginal", cree),
    "Hira": Script("Noto Sans JP", hiragana),
    "Hang": Script("Noto Sans KR", hangul),
    "Hani": Script("Noto Sans TC", han),
}


def tables() -> dict:
    """One table per script, keyed by its code."""
    built = {}
    for code, script in SCRIPTS.items():
        try:
            built[code] = script.build()
        except check.BadSpec as bad:
            entry, problem, fix = bad.args
            raise InputError(check.SPEC_FILE, f"script {code}, {entry}", problem, fix) from bad
        except KeyError as missing:
            raise InputError(check.SPEC_FILE, f"script {code}, {missing}", "the script needs this and it has no sign",
                             "put its item back in the script's list (compare `git diff`)") from missing
    return built
