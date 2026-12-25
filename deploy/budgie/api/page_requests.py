"""What the page may ask for. Each request is checked and reduced to closed sets, ranges and rounded values here;
nothing else of it goes further. The sets mirror the page's own (footsteps-web), so this changes when the page does.
ValueError (or KeyError) means a bad request.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qs

import atlas_record

# --- the day request (POST /api/day) ------------------------------------------------------------
# The page builds a request from its own data (FootstepsViz.tsx), so each field has a closed set or a range.

# Roles drawn by footsteps-web/components/footsteps/layers/peopleGen.ts.
ROLES = frozenset({
    "young child", "child", "elder",
    "forager", "hunter", "gatherer", "toolmaker", "fire-keeper", "fisher",
    "herder", "shepherd", "milker", "weaver", "tanner",
    "farmer", "potter", "builder",
})
# layers/units.ts UnitKind: band, village, herding camp. A city glow (2) has no individual people.
GROUP_KINDS = frozenset({0, 1, 3})
# layers/grounding.ts densityClass; "unknown" when the page has no grid for the place.
DENSITY_CLASSES = frozenset({"band", "village", "glow", "unknown"})
# Other kinds of human (footsteps-web/lib/otherHumans.ts ids): (adjective or None, plural name).
OTHER_HUMANS = {
    "neanderthals": ("Neanderthal", "Neanderthals"),
    "denisovans": ("Denisovan", "Denisovans"),
    "floresiensis": (None, "Homo floresiensis"),
    "luzonensis": (None, "Homo luzonensis"),
}
MAX_AGE = 100  # footsteps-web/lib/demography.json max_age
# The largest count the page can read: 3x3 modelled blocks of 36 cells, each at grid_image.MAX_PEOPLE.
MAX_PEOPLE = 9 * 36 * 5_000_000
MAX_LON = 540  # the flat map repeats, so a click can land one world copy to either side
# Age bands by their lowest age. The prompt is given the band, never the exact age.
AGE_BANDS = {0: "under 2", 2: "2 to 4", 5: "5 to 12", 13: "13 to 19", 20: "20 to 49", 50: "50 or more"}
PLACE_STEPS_PER_DEGREE = 10
# The last year the page's slider reaches (lib/constants.ts MODERN_YEARS), past the atlas's own last year.
LAST_DAY_YEAR = 2025
# Years sharing a day: 500-year steps up to 2000 BCE, then 50-year steps, then 5-year steps past the atlas,
# where the page has a population image every five or ten years.
COARSE_YEARS_UNTIL, COARSE_YEAR_STEP, FINE_YEAR_STEP, MODERN_YEAR_STEP = -2000, 500, 50, 5

# The page's confidence notes (layers/grounding.ts), chosen here; the request's wording is never used.
ADJUSTED_LABEL = "Adjusted spread (modelled on HYDE)"  # lib/adjustedSpread.ts
DATA_NOTES = {
    "adjusted": f"{ADJUSTED_LABEL}: HYDE's people for this year moved within a continent-scale region toward where "
                "the climate then let people live, keeping the region's total. Moved people are spread evenly over "
                "~55 km blocks; this cell's count is a model output, not HYDE's estimate.",
    "modelled": "Modelled, not measured: this count is a model output (plant productivity, climate and when people "
                "arrived, scaled to a published world total). No one has seen people here.",
    "before_1ce": "Before 1 CE, HYDE population values are modelled from sparse evidence; local counts are "
                  "especially uncertain.",
    "historical": "Historical HYDE population estimates are modelled; local counts are uncertain, not a census of "
                  "this cell.",
    "recent": "HYDE estimates use more recent demographic evidence, but local counts remain modelled estimates.",
    # Past HYDE (lib/countSource.ts): the rough years, then GHS-POP's own.
    "blend": "A rough blend: this count mixes HYDE 3.5 for 1900 with GHS-POP for 1975, scaled to UN totals. The totals "
             "are right; where people lived is only rough.",
    "ghs": "GHS-POP (JRC): census counts shared over the ground by built-up area, scaled to UN totals. An estimate, "
           "not a census of this cell.",
}
# The first year mapped from GHS-POP (lib/constants.ts GHS_POP_FROM); after the atlas's last year and before this, counts are a blend.
GHS_POP_FROM = 1980


@dataclass(frozen=True)
class Day:
    """Everything about one request that the prompt is written from, and nothing else of it. `day_prompt.cache_key`
    covers every field and the atlas record's facts, so two requests that share a cached day would have sent the same prompt."""
    year: int                  # floored to its year step, so it stays in the same atlas era
    lat: float                 # floored to 0.1 degree, so it stays in the same atlas cell
    lon: float
    cell_people: int           # counts are to two significant figures
    neighbourhood_people: int
    group_people: int
    density_class: str
    data_note: str             # a DATA_NOTES key
    age_from: int              # an AGE_BANDS key
    female: bool
    role: str
    group_kind: int
    kind_of_human: str | None  # an OTHER_HUMANS key; None for Homo sapiens


def _number(fields: dict[str, Any], name: str, low: float, high: float) -> float:
    value = fields.get(name)
    # A bool is an int, so it is named. NaN fails the comparison.
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise ValueError(f"{name} must be a number from {low} to {high}")
    return value


def _choice(fields: dict[str, Any], name: str, allowed: frozenset) -> Any:
    value = fields.get(name)
    if type(value) not in (str, int) or value not in allowed:
        raise ValueError(f"{name} is not one of the allowed values")
    return value


def _about(count: float) -> int:
    n = round(count)
    return n if n < 100 else round(n, 2 - len(str(n)))


def _data_note(year: int, confidence: object) -> str:
    # Only the page knows it is showing the adjusted spread; it says so by how its note starts.
    if isinstance(confidence, str) and confidence.startswith(f"{ADJUSTED_LABEL}:"):
        return "adjusted"
    if atlas_record.is_modelled(year):
        return "modelled"
    if year > atlas_record.LAST_YEAR:  # HYDE's last year
        return "ghs" if year >= GHS_POP_FROM else "blend"
    return "before_1ce" if year < 1 else "historical" if year < 1800 else "recent"


def parse_day(body: object) -> Day:
    """The request body as a `Day`; ValueError for anything missing or outside its set or range."""
    if not isinstance(body, dict) or not isinstance(person := body.get("person"), dict):
        raise ValueError("expected an object with a person")
    year = math.floor(_number(body, "year", atlas_record.FIRST_YEAR, LAST_DAY_YEAR))
    if year > atlas_record.LAST_YEAR:
        year_step = MODERN_YEAR_STEP
    else:
        year_step = FINE_YEAR_STEP if year > COARSE_YEARS_UNTIL else COARSE_YEAR_STEP
    lat = _number(body, "lat", -90, 90)
    lon = _number(body, "lon", -MAX_LON, MAX_LON)
    if not -180 <= lon <= 180:
        lon = (lon + 180) % 360 - 180
    age = _number(person, "age", 0, MAX_AGE)
    female = person.get("female")
    if type(female) is not bool:
        raise ValueError("female must be true or false")
    kind = person.get("kindOfHuman")
    return Day(
        year=year // year_step * year_step,
        lat=math.floor(lat * PLACE_STEPS_PER_DEGREE) / PLACE_STEPS_PER_DEGREE,
        lon=math.floor(lon * PLACE_STEPS_PER_DEGREE) / PLACE_STEPS_PER_DEGREE,
        cell_people=_about(_number(body, "cellPeople", 0, MAX_PEOPLE)),
        neighbourhood_people=_about(_number(body, "neighbourhoodPeople", 0, MAX_PEOPLE)),
        group_people=_about(_number(person, "groupPeople", 0, MAX_PEOPLE)),
        density_class=_choice(body, "densityClass", DENSITY_CLASSES),
        data_note=_data_note(year, body.get("confidence")),
        age_from=max(start for start in AGE_BANDS if start <= age),
        female=female,
        role=_choice(person, "role", ROLES),
        group_kind=_choice(person, "groupKind", GROUP_KINDS),
        # An id this server does not know is read as Homo sapiens.
        kind_of_human=kind if isinstance(kind, str) and kind in OTHER_HUMANS else None,
    )


# --- the anthropology request (GET /api/anthropology) -------------------------------------------

@dataclass(frozen=True)
class Place:
    lat: float
    lon: float
    year: int
    fill: bool  # False (`fill=0`): never call the model


def parse_place(query: str) -> Place:
    q = parse_qs(query)
    lat, lon, year = float(q["lat"][0]), float(q["lon"][0]), int(q["year"][0])
    atlas_record.cell_of(lat, lon)  # range checks raise ValueError
    atlas_record.era_of(year)
    return Place(lat, lon, year, fill=q.get("fill", ["1"])[0] != "0")
