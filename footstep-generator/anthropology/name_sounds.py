#!/usr/bin/env python3
"""PHOIBLE + WALS + Glottolog + written_languages.yaml -> footsteps-web/public/names/sounds.json: the sound data
`footsteps-web/lib/names.ts` builds imagined names from (method: research 0031; docs/ops/names.md).

    poetry run python footstep-generator/anthropology/name_sounds.py fetch   # ~15 MB -> data/raw/, pinned by sha256
    poetry run python footstep-generator/anthropology/name_sounds.py         # write the asset

Everything that can be worked out ahead is: the browser gets no WALS table, no Glottolog tree and no IPA folding.

    segments:   [ipa, base, share]   base: one of ~45 coarse sounds; share: of all kept languages that have the segment
    languages:  [name, family, lat, lon, macroarea, syllable shape, segment indexes, group indexes]
    pools:      per macroarea, the segments at least POOL_SHARE of its languages have (for years no language can be named)
    rows:       written_languages.yaml as it is (the card cites a row's `source`)
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
import re
import sys
import unicodedata
import urllib.request
from collections import Counter
from pathlib import Path
from typing import TypedDict

import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import languages as glottolog  # noqa: E402  the pinned Glottolog files, the family filter and the transplant rule

RAW = Path(os.environ.get("FOOTSTEPS_RAW") or ROOT / "data" / "raw")
ROWS = HERE / "written_languages.yaml"
EXPANSIONS = ROOT / "footsteps-web" / "public" / "languages" / "expansions.json"
OUT = ROOT / "footsteps-web" / "public" / "names" / "sounds.json"

PHOIBLE = "https://raw.githubusercontent.com/cldf-datasets/phoible/5c477f1/cldf"  # PHOIBLE 2.0, CC BY-SA 3.0
WALS = "https://raw.githubusercontent.com/cldf-datasets/wals/81298aa/cldf"  # WALS Online, CC BY 4.0
FILES = {  # path under RAW -> (url, sha256)
    "phoible/languages.csv": (f"{PHOIBLE}/languages.csv", "aef5e1763528141ad10b47d367d63a3a86e9a7a9870695f5740957f414499b67"),
    "phoible/values.csv": (f"{PHOIBLE}/values.csv", "5557f4fcf52aaebe32c18cc2569b8d9daa75636ff8ddfa188c746db2c57855c3"),
    "phoible/parameters.csv": (f"{PHOIBLE}/parameters.csv", "dfb9564d9272bcdddbde29f5fe2f2188aa2a132d16d9f728f6401baf41bcc620"),
    "wals/languages.csv": (f"{WALS}/languages.csv", "10e0742f158dadd4ef9484797ef7606a337306ee49a110a58c8e658826d3290e"),
    "wals/values.csv": (f"{WALS}/values.csv", "2d672f80dbe8cf1839061af0301650bde60c326bbb486835c93ab7304b5b06cd"),
}

WALS_SYLLABLES = "12A"  # WALS chapter 12, syllable structure: 1 (C)V, 2 moderately complex, 3 complex
POOL_SHARE = 0.2  # research 0031: a macroarea's "common sounds" are those at least a fifth of its languages have

# ---------- PHOIBLE segment -> base sound (research 0031, phonology.mjs) ----------
# Combining marks, modifier letters (ʰ ʷ ʲ ː ˤ ʼ) and superscripts.
MODIFIERS = re.compile("[̀-ͯʰ-˿ᴬ-ᶿⁿⁱ]")
TIE_BARS = re.compile("[͜͡]")
BASES = {  # base sound -> the single IPA letters folded into it
    "a": "aɐɑæɒʌɶ", "e": "ɛeɘøœɜ", "ə": "ə", "i": "iɪyʏɨ", "o": "ɵɤɔoɞ", "u": "uʊʉɯ",
    "p": "p", "b": "bɓ", "t": "tʈ", "d": "dɖɗᶑ", "k": "kc", "g": "gɡɠɢ", "q": "q", "ʔ": "ʔʡ",
    "f": "fɸ", "v": "vβʋ", "θ": "θ", "ð": "ð", "s": "s", "z": "z", "ʃ": "ʃʂɕ", "ʒ": "ʒʐʑ", "x": "çxχ", "ɣ": "ɣ",
    "ħ": "ħʜ", "ʕ": "ʕʢ", "h": "hɦ", "m": "mɱ", "n": "nɳɴ", "ɲ": "ɲ", "ŋ": "ŋ", "l": "lɭʎɫʟɮ", "ɬ": "ɬ",
    "r": "ʁrɾɽʀɹɻ", "j": "ʝj", "w": "wɥɰ", "dʒ": "ɟʄ",
    "ǀ": "ǀ", "ǃ": "ǃ", "ǁ": "ǁ", "ǂ": "ǂ", "ʘ": "ʘ",
}
FOLD = {letter: base for base, letters in BASES.items() for letter in letters}
AFFRICATES = {
    "ts": "ts", "dz": "dz", "tʃ": "tʃ", "dʒ": "dʒ", "tɕ": "tʃ", "dʑ": "dʒ", "tʂ": "tʃ", "dʐ": "dʒ", "tɬ": "tɬ",
    "kp": "kp", "gb": "gb", "ɡb": "gb", "pf": "f", "kx": "x",
}
VOWELS = frozenset("aeiouə")


def base_of(ipa: str) -> str | None:
    """One PHOIBLE segment -> its base sound, or None for segments names are not built from (diphthongs, odd sequences)."""
    bare = unicodedata.normalize("NFD", ipa).replace("ç", "ç")  # ç is a letter here, not c with a mark
    bare = MODIFIERS.sub("", TIE_BARS.sub("", bare))
    return AFFRICATES.get(bare) or FOLD.get(bare)


# ---------- reading ----------
def fetch(raw: Path = RAW) -> None:
    for rel, (url, sha) in FILES.items():
        path = raw / rel
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            with urllib.request.urlopen(url, timeout=120) as res:
                path.write_bytes(res.read())
            print(f"fetched {path} ({path.stat().st_size / 1e6:.1f} MB)")
        check(path, sha)
    glottolog.fetch(raw)


def check(path: Path, sha: str) -> None:
    if hashlib.sha256(path.read_bytes()).hexdigest() != sha:
        raise ValueError(f"{path}: sha256 does not match its pin")


def read_csv(raw: Path, rel: str) -> list[dict]:
    check(raw / rel, FILES[rel][1])
    with open(raw / rel, newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def inventories(values: list[dict], classes: dict[str, str]) -> dict[str, list[str]]:
    """language id -> its segments, from ONE inventory (the lowest Inventory_ID), marginal sounds and tones left out."""
    first: dict[str, int] = {}
    for v in values:
        inventory = int(v["Inventory_ID"])
        first[v["Language_ID"]] = min(inventory, first.get(v["Language_ID"], inventory))
    out: dict[str, list[str]] = {}
    for v in values:
        if int(v["Inventory_ID"]) != first[v["Language_ID"]] or v["Marginal"] == "True":
            continue
        if classes.get(v["Parameter_ID"]) in ("consonant", "vowel"):
            out.setdefault(v["Language_ID"], []).append(v["Value"])
    return out


def keep(language: dict) -> bool:
    """The atlas's language filter (languages.py): no sign, pidgin, creole, post-1500 transplant or ancient written
    language (the labels call these sounds a living relative's, or a documented language's); and a point."""
    family, macro = language["Family_Glottocode"], language["Macroarea"]
    return bool(
        language["Latitude"]
        and macro
        and language["Name"] not in glottolog.HISTORICAL
        and language["Family_Name"] not in glottolog.DROPPED_TOP.values()
        and not glottolog.CREOLE.search(language["Name"])
        and not (family in glottolog.TRANSPLANTS and macro != glottolog.TRANSPLANTS[family])
    )


def usable(segments: list[str]) -> bool:
    """A name needs both: at least one consonant and one vowel after folding."""
    bases = {base_of(s) for s in segments} - {None}
    return bool(bases & VOWELS) and bool(bases - VOWELS)


# ---------- syllable shape ----------
def km(a: tuple[float, float], b: tuple[float, float]) -> float:
    (lat1, lon1), (lat2, lon2) = [(math.radians(p[0]), math.radians(p[1])) for p in (a, b)]
    x = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * glottolog.EARTH_R_KM * math.asin(math.sqrt(x))


class Shape(TypedDict):
    """One language's WALS 12A value, where it is spoken."""

    glottocode: str
    family: str
    macro: str
    point: tuple[float, float]  # (lat, lon)
    shape: int


def most_common_shape(shapes: list[Shape], macro: str) -> int:
    counts = Counter(s["shape"] for s in shapes if s["macro"] == macro)
    return max(sorted(counts), key=counts.__getitem__)


def shape_of(shapes: list[Shape], glottocode: str, family: str, point: tuple[float, float], macro: str) -> int:
    """WALS 12A for the language, else its family's nearest language with a value, else the macroarea's most common."""
    for s in shapes:
        if s["glottocode"] == glottocode:
            return s["shape"]
    relatives = [s for s in shapes if s["family"] == family]
    if relatives:
        return min(relatives, key=lambda s: km(point, s["point"]))["shape"]
    return most_common_shape(shapes, macro)


def wals_shapes(values: list[dict], languages: list[dict]) -> list[Shape]:
    by_id = {w["ID"]: w for w in languages}
    out: list[Shape] = []
    for v in values:
        if v["Parameter_ID"] != WALS_SYLLABLES:
            continue
        w = by_id[v["Language_ID"]]
        out.append({
            "glottocode": w["Glottocode"], "family": w["Family"], "macro": w["Macroarea"],
            "point": (float(w["Latitude"]), float(w["Longitude"])), "shape": int(v["Value"]),
        })
    return out


# ---------- building ----------
def groups_of(glottocode: str, parent: dict[str, str], wanted: list[str]) -> list[int]:
    """Indexes (into `wanted`) of the Glottolog groups this language is, or is inside."""
    chain, node = set(), glottocode
    while node and node not in chain:
        chain.add(node)
        node = parent.get(node, "")
    return [i for i, group in enumerate(wanted) if group in chain]


def wanted_groups(rows: list[dict], expansions: dict) -> list[str]:
    named = {g for r in rows for g in r.get("wrote", {}).get("groups", [])}
    return sorted(named | {r["glottocode"] for r in expansions["rows"]})


def build(languages: list[dict], segments_by_language: dict[str, list[str]], shapes: list[Shape],
          parent: dict[str, str], table: dict, expansions: dict) -> dict:
    rows = table["rows"]
    groups = wanted_groups(rows, expansions)
    for group in groups:
        if group not in parent:
            raise ValueError(f"{group}: not a Glottolog id")
    kept = [l for l in languages if keep(l) and usable(segments_by_language.get(l["ID"], []))]

    spread = Counter(s for l in kept for s in set(segments_by_language[l["ID"]]))
    ipas = sorted(s for s in spread if base_of(s))
    index = {s: i for i, s in enumerate(ipas)}
    macroareas = sorted({l["Macroarea"] for l in kept})

    out_languages = []
    for l in sorted(kept, key=lambda l: l["ID"]):
        point = (float(l["Latitude"]), float(l["Longitude"]))
        family = l["Family_Name"] or l["Name"]
        out_languages.append([
            l["Name"], family, round(point[0], 2), round(point[1], 2), macroareas.index(l["Macroarea"]),
            shape_of(shapes, l["Glottocode"], family, point, l["Macroarea"]),
            sorted({index[s] for s in segments_by_language[l["ID"]] if s in index}),
            groups_of(l["Glottocode"], parent, groups),
        ])

    pools = []
    for macro in macroareas:
        members = [l for l in kept if l["Macroarea"] == macro]
        have = Counter(s for l in members for s in set(segments_by_language[l["ID"]]))
        pools.append({
            "languages": len(members),
            "shape": most_common_shape(shapes, macro),
            "segments": [[index[s], round(n / len(members), 3)] for s, n in sorted(have.items())
                         if s in index and n / len(members) >= POOL_SHARE],
        })

    return {
        "version": 1,
        "licence": "CC BY-SA 3.0 (made from PHOIBLE; WALS and Glottolog are CC BY 4.0)",
        "sources": ["PHOIBLE 2.0 (cldf-datasets/phoible 5c477f1)", "WALS Online 12A (cldf-datasets/wals 81298aa)",
                    f"Glottolog {glottolog.VERSION}", "footstep-generator/anthropology/written_languages.yaml"],
        "segments": [[s, base_of(s), round(spread[s] / len(kept), 4)] for s in ipas],
        "macroareas": macroareas,
        "groups": groups,
        "languages": out_languages,
        "pools": pools,
        "rows": rows,
    }


def render(asset: dict) -> str:
    """Compact, one list element per line, so a rebuild diffs readably."""
    def dump(value: object) -> str:
        return json.dumps(value, separators=(",", ":"), ensure_ascii=False)

    parts = []
    for key, value in asset.items():
        if isinstance(value, list) and value and isinstance(value[0], (list, dict)):
            parts.append(f"{dump(key)}:[\n" + ",\n".join(dump(v) for v in value) + "\n]")
        else:
            parts.append(f"{dump(key)}:{dump(value)}")
    return "{" + ",\n".join(parts) + "}\n"


def load(raw: Path = RAW) -> dict:
    classes = {p["ID"]: p["SegmentClass"] for p in read_csv(raw, "phoible/parameters.csv")}
    languoids, _ = glottolog.read_files(raw)
    return build(
        read_csv(raw, "phoible/languages.csv"),
        inventories(read_csv(raw, "phoible/values.csv"), classes),
        wals_shapes(read_csv(raw, "wals/values.csv"), read_csv(raw, "wals/languages.csv")),
        {g["id"]: g["parent_id"] for g in languoids},
        yaml.safe_load(ROWS.read_text()),
        json.loads(EXPANSIONS.read_text()),
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", nargs="?", choices=["build", "fetch"], default="build")
    if parser.parse_args().command == "fetch":
        fetch()
        return
    asset = load()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render(asset))
    print(f"{len(asset['languages'])} languages, {len(asset['segments'])} segments, {len(asset['rows'])} rows -> "
          f"{OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e3:.0f} KB)")


if __name__ == "__main__":
    main()
