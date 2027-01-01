"""The atlas record's shape and the words every rule about it shares: eras, cells, fields and source names.

One record per 5-degree cell x era. Every field is

    {"value": <json or null>, "source": <str>, "note": <str, optional>}

where source is a dataset name (several joined with "; "), "model" (gap-filled by Claude),
"derived" (confidence only) or "none" (unknown; value is null).

Rules that fill a record: atlas_measured.py (10,000 BCE-1900) and atlas_modelled.py (before). The atlas build
(footstep-generator/anthropology/) imports this module too. Standard library only.
"""
from __future__ import annotations

import math

CELL_DEG = 5
ERAS = [*range(-10000, 0, 1000), *range(0, 2000, 100)]  # the 30 HYDE years
HYDE_FIRST = ERAS[0]
# The modelled pre-HYDE years: one era per 1,000-year step of the population images, 100,000-11,000 BCE.
DEEP_ERAS = list(range(-100000, HYDE_FIRST, 1000))
FIRST_YEAR, LAST_YEAR = DEEP_ERAS[0], ERAS[-1]
BP_ZERO = 1950

HYDE = "HYDE 3.5"
EA = "D-PLACE EA"
TEOW = "D-PLACE TEOW"
SESHAT = "Seshat Equinox 2020"
GLOTTOLOG = "Glottolog 5.4"
# Deep-past sources (built by footstep-generator/anthropology/deep.py; see the README).
PREHISTORY = "Footsteps prehistory model"      # arrivals.yaml + the modelled population (research 0002)
CULTURES = "Footsteps technocomplex table"     # footstep-generator/anthropology/deep_past.yaml
BIOME_PREY = "Footsteps biome-prey table"
KRAPP = "Krapp 2021"
BEYER = "Beyer 2020"
PHYLACINE = "PHYLACINE 1.2"
MODEL = "model"
NONE = "none"

SUBSISTENCE = ("foraging", "fishing", "herding", "farming", "mixed", "urban", "uninhabited")
SETTLEMENT = ("mobile camp", "seasonal camp", "hamlet", "village", "town", "city", "uninhabited")
FIELDS = (
    "subsistence", "settlement", "dwelling", "clothing", "hair_adornment", "tools_by_role",
    "diet", "skin_hair", "climate", "technology", "polity",
    # A baseline for about 1500 CE (languages.py): unknown before LANGUAGES_FROM, and never before 5 ka.
    "languages",
    # Deep past only (HYDE-era records leave them unknown): who else lived there, big game, art.
    "hominins", "prey", "art",
)

LANGUAGES_FROM = 1500  # Glottolog points are a baseline for about 1500 CE and later; earlier eras say "unknown"
NEAR_KM = 500  # a society this close counts as describing the place itself


def field(value, source: str, note: str | None = None) -> dict:
    f = {"value": value, "source": source if value is not None else NONE}
    if note:
        f["note"] = note
    return f


def unknown() -> dict:
    return field(None, NONE)


# --- eras ---------------------------------------------------------------------------------------

def is_modelled(year: int) -> bool:
    """Before HYDE: the people themselves are a model."""
    return year < HYDE_FIRST


def era_of(year: int) -> int:
    """1000-year buckets before 1 CE, 100-year after, floored; e.g. -2500 -> -3000, 1850 -> 1800.
    Before 10,000 BCE the buckets are the modelled population's, back to 100,000 BCE."""
    if not FIRST_YEAR <= year <= LAST_YEAR:
        raise ValueError(f"year must be {FIRST_YEAR}..{LAST_YEAR}")
    return -((-year + 999) // 1000) * 1000 if year < 0 else year // 100 * 100


def era_label(era: int) -> str:
    if era < 0:
        return f"{-era} to {-(era + 1000) or 1} BCE"
    return f"{era or 1} to {era + 99} CE"


def era_window_ka(era: int) -> tuple[float, float]:
    """(young, old) edges of an era in thousands of years before 1950; the era holds years era..era+999."""
    return (BP_ZERO - era - 999) / 1000, (BP_ZERO - era) / 1000


def ka_of_era(era: int) -> int:
    """The 1 ka climate step inside an era (the step nearest its middle)."""
    return int((BP_ZERO - era - 500) / 1000 + 0.5)


# --- cells --------------------------------------------------------------------------------------
# A cell's key is its south-west corner, "south,west".

def cell_of(lat: float, lon: float) -> str:
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("lat must be -90..90 and lon -180..180")
    lat0 = min(int(math.floor(lat / CELL_DEG)) * CELL_DEG, 90 - CELL_DEG)
    lon0 = min(int(math.floor(lon / CELL_DEG)) * CELL_DEG, 180 - CELL_DEG)
    return f"{lat0},{lon0}"


def south_west(key: str) -> tuple[int, int]:
    south, west = (int(v) for v in key.split(","))
    return south, west


def cell_centre(key: str) -> tuple[float, float]:
    """'-20,20' -> the cell's centre (lat, lon)."""
    south, west = south_west(key)
    return south + CELL_DEG / 2, west + CELL_DEG / 2


# --- records ------------------------------------------------------------------------------------

def typical_settlement(way: str, lived_density: float) -> str:
    """Typical home from way of life and the density the average person lives at (people per
    km2 around them, so empty desert in the cell does not dilute it)."""
    if way == "uninhabited":
        return "uninhabited"
    if way in ("foraging", "fishing"):
        return "mobile camp" if lived_density < 0.1 else "seasonal camp"
    if way == "herding":
        return "mobile camp" if lived_density < 10 else "hamlet"
    return "hamlet" if lived_density < 5 else "village" if lived_density < 1000 else "town"


def build_record(key: str, era: int, fields: dict, confidence: dict, atlas_version) -> dict:
    """The record of one cell x era from its filled fields."""
    south, west = south_west(key)
    return {
        "cell": {"key": key, "south": south, "west": west, "size_deg": CELL_DEG},
        "era": {"start": era, "label": era_label(era)},
        "fields": fields,
        "confidence": confidence,
        "evidence": "modelled" if is_modelled(era) else "measured",
        "atlas_version": atlas_version,
    }


def known_facts(record: dict, include_model: bool = True) -> dict:
    """Compact facts for a prompt: place, era, and every field with a value, with its source."""
    facts = {
        "region": f"5-degree cell from {record['cell']['south']} to {record['cell']['south'] + CELL_DEG} lat, "
                  f"{record['cell']['west']} to {record['cell']['west'] + CELL_DEG} lon",
        "era": record["era"]["label"],
    }
    if is_modelled(record["era"]["start"]):
        facts["evidence"] = ("MODELLED: the people, climate and toolkit here are a model and a regional table; "
                             "nothing was found at this place")
    for name, f in record["fields"].items():
        if name != "languages" and f["source"] != NONE and (include_model or f["source"] != MODEL):
            facts[name] = {"value": f["value"], "source": f["source"]}
    facts["confidence"] = f"{record['confidence']['value']}: {record['confidence']['note']}"
    return facts
