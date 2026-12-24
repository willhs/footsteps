"""Footsteps 'Imagine their day' and anthropology API.

POST /api/day with the grounding facts for one clicked person returns a short,
clearly speculative day-in-the-life written by Claude. The request is checked and
reduced to a `Day` (closed sets, ranges, rounded values); the prompt is written from
that alone and the cache key covers all of it. A daily cap bounds spend.

GET /api/anthropology?lat=&lon=&year= returns the sourced record for that 5-degree
cell and era (atlas.py). Fields no dataset covers are gap-filled by the model on the
first request per cell x era, cached, and counted against a daily cap of their own; `&fill=0`
skips the model (the page's portraits and hover card pass it).

Env:
  OPENROUTER_API_KEY  required for real generations (absent -> canned demo text)
  DAY_MODEL           OpenRouter model id, default anthropic/claude-haiku-5.5
                      (~0.05c per day; Sonnet 5.5 ~1c, Opus 5.5 ~2c)
  DAY_FALLBACK_MODEL  used if the first declines or fails, default anthropic/claude-sonnet-5.5
  DAY_DAILY_CAP       new days per UTC day (default 150)
  DAY_GAPFILL_DAILY_CAP  new atlas gap-fills per UTC day (default 50)
  DAY_DB              sqlite path (default /data/days.db)
  ANTHROPOLOGY_ATLAS  atlas path (default anthropology.json.gz beside this file)
  ETHNOGRAPHY_EXPORT  D-PLACE societies (default ethnography.json.gz beside this file)
  TIME_USE            measured hours per day (default time_use.json beside this file)
"""
from __future__ import annotations

import contextlib
import hashlib
import json
import math
import os
import sqlite3
import threading
import time
from dataclasses import astuple, dataclass
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Literal
from urllib.parse import parse_qs, urlsplit

import analogs
import atlas
import grounding

MODEL = os.environ.get("DAY_MODEL", "anthropic/claude-haiku-5.5")
FALLBACK_MODEL = os.environ.get("DAY_FALLBACK_MODEL", "anthropic/claude-sonnet-5.5")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
KEY_ENV = "OPENROUTER_API_KEY"
DAILY_CAP = int(os.environ.get("DAY_DAILY_CAP", "150"))
GAPFILL_DAILY_CAP = int(os.environ.get("DAY_GAPFILL_DAILY_CAP", "50"))
DB_PATH = os.environ.get("DAY_DB", "/data/days.db")
PER_IP_PER_HOUR = 30  # counted per budget
# Connection limits: the largest request body, how long a silent socket is kept, and connections served at once.
MAX_BODY_BYTES = 8192
REQUEST_TIMEOUT_S = 30
MAX_THREADS = 32
BUSY_REPLY = b"HTTP/1.0 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
ATLAS_PATH = os.environ.get("ANTHROPOLOGY_ATLAS", str(Path(__file__).with_name("anthropology.json.gz")))
ATLAS = atlas.Atlas.load(ATLAS_PATH)
ETHNOGRAPHY = analogs.load(Path(os.environ.get("ETHNOGRAPHY_EXPORT", analogs.OUT)))
TIME_USE = grounding.load_time_use(Path(os.environ.get("TIME_USE", grounding.TIME_USE_PATH)))
# The user message (facts) stays under this many tokens, estimated at 4 characters each; `prompt` drops
# recorded societies, furthest down the ranking first, until it fits. The system prompt is extra.
PROMPT_TOKEN_BUDGET = 2000
CHARS_PER_TOKEN = 4

# Bump when the prompt changes so days written under an old prompt aren't served.
PROMPT_VERSION = 4
# Separate version for modelled years (before HYDE): bumping it leaves HYDE-era days cached.
DEEP_PROMPT_VERSION = 1

SYSTEM = """You write short, plausible, clearly speculative snapshots of one ordinary \
person's day in the past, for an interactive map of human population history.

Ground everything in the facts given (place, year, head counts, density, way of life, \
the person's age, sex and role) plus well-established general knowledge of how people \
lived in that region and period. Where knowledge is thin (deep prehistory, sparse \
regions), stay general and say so in the uncertainty note rather than inventing \
specifics. Do not invent named historical events or famous people. Do not give the \
person a name or an exact age (the age given is a range). Avoid stereotypes; \
keep the role you are given. Do not divide work by \
sex for anyone in the scene: describe other group members by role or age (adults, \
children, elders), never as "the men" doing one task and "the women" another. Plain, warm, concrete English; present tense. Keep it short: 5 to 7 schedule \
entries of one sentence each."""

# Added when the facts carry grounding from grounding.py.
GROUNDING_SYSTEM = """

If the facts include nearest_recorded_societies, those are real peoples recorded later than this day \
(years_after_this_day), described by outsiders: analogies for how such a life has worked, not this \
person's own culture. Borrow texture only where it fits the place (camp or village size, how often \
camp moves, dwellings, staple foods); never copy a named custom, ritual or event from them, and do not \
name them in the schedule. In grounded_in, add one entry per society you drew on, starting with its \
cite_as text exactly as given (for example "like the Hadza (recorded 1910s)") and then what you took \
from it. The uncertainty note must say the analog is a later record. If the facts include \
typical_adult_time_use, keep the schedule's proportions consistent with those hours and do not invent \
hours it does not give; where it is absent, give no hours. Never assign tasks by sex, whatever the sources say."""

# Added for years before HYDE (before 10,000 BCE), where the people themselves are a model.
DEEP_SYSTEM = """

This person lived in the Palaeolithic, before farming. The head count and the place are modelled, \
not observed, and the toolkit comes from a regional table: nothing was found at this exact spot. \
Everyone in the scene is a hunter-gatherer: no crops, herds, pottery, looms or metal unless the facts \
list them. Use only tools, shelters, ornaments and animals the facts or well-established archaeology \
for that region and time support. Mention other kinds of humans only if the facts list them, and \
label them as the facts do. Say what is invented: the summary must open with "Imagined:", and the \
uncertainty note must say plainly that the day is speculation built on a model."""

# Other kinds of human (footsteps-web/lib/otherHumans.ts ids): (adjective or None, plural name).
OTHER_HUMANS = {
    "neanderthals": ("Neanderthal", "Neanderthals"),
    "denisovans": ("Denisovan", "Denisovans"),
    "floresiensis": (None, "Homo floresiensis"),
    "luzonensis": (None, "Homo luzonensis"),
}

# Added when the clicked person is one of them: their band is a guess and they are not us.
OTHER_HUMAN_SYSTEM = """

This person is not Homo sapiens: they belong to the other kind of human named in kind_of_human. \
Their band, its size and its place are guesses. Much less is known about their lives than about \
recorded foragers: use only what well-established archaeology supports for them in that region and \
time (tools, fire, food, shelter), and do not give them speech, beliefs, art or customs the evidence \
does not show. Do not describe them as if they were Homo sapiens hunter-gatherers. Say in the \
uncertainty note that they are another kind of human and how thin the evidence is."""

SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string", "description": "One or two sentences: who they are and their situation."},
        "schedule": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "time": {"type": "string", "description": "e.g. Before dawn, Morning, Midday, Afternoon, Evening, Night"},
                    "activity": {"type": "string"},
                },
                "required": ["time", "activity"],
                "additionalProperties": False,
            },
        },
        "grounded_in": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Which given facts or general knowledge shaped this, briefly.",
        },
        "uncertainty": {"type": "string", "description": "One sentence on what is most uncertain here."},
    },
    "required": ["summary", "schedule", "grounded_in", "uncertainty"],
    "additionalProperties": False,
}

_lock = threading.Lock()
_ip_hits: dict[tuple[str, str], list[float]] = {}


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.execute("create table if not exists days (key text primary key, body text, model text, created text)")
    con.execute("create table if not exists budget (day text, kind text, n integer, primary key (day, kind))")
    con.execute("create table if not exists anthro (key text primary key, body text, model text, created text)")
    return con


# --- the day request ----------------------------------------------------------------------------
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
MAX_AGE = 100  # footsteps-web/lib/demography.json max_age
# The largest count the page can read: 3x3 modelled blocks of 36 cells, each at grid_image.MAX_PEOPLE.
MAX_PEOPLE = 9 * 36 * 5_000_000
MAX_LON = 540  # the flat map repeats, so a click can land one world copy to either side
# Age bands by their lowest age. The prompt is given the band, never the exact age.
AGE_BANDS = {0: "under 2", 2: "2 to 4", 5: "5 to 12", 13: "13 to 19", 20: "20 to 49", 50: "50 or more"}
ADULT_BAND_FROM = 13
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
    """Everything about one request that the prompt is written from, and nothing else of it. `cache_key`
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
    if year < atlas.HYDE_FIRST:
        return "modelled"
    if year > atlas.LAST_YEAR:  # HYDE's last year
        return "ghs" if year >= GHS_POP_FROM else "blend"
    return "before_1ce" if year < 1 else "historical" if year < 1800 else "recent"


def parse_day(body: object) -> Day:
    """The request body as a `Day`; ValueError for anything missing or outside its set or range."""
    if not isinstance(body, dict) or not isinstance(person := body.get("person"), dict):
        raise ValueError("expected an object with a person")
    year = math.floor(_number(body, "year", atlas.FIRST_YEAR, LAST_DAY_YEAR))
    if year > atlas.LAST_YEAR:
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


def cache_key(day: Day, record: dict | None = None) -> str:
    """The request plus the atlas facts the prompt is written from (`prompt` puts `known_facts(record)` in it), so a
    corrected cell (its way of life, people or matched society) stops serving days written from the old record."""
    parts = [PROMPT_VERSION, *astuple(day)]
    if day.year < atlas.HYDE_FIRST:
        parts.append(f"deep{DEEP_PROMPT_VERSION}")
    if record is not None:
        parts.append(json.dumps(atlas.known_facts(record), sort_keys=True, default=str))
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:32]


def prompt(day: Day, record: dict | None = None) -> str:
    when = f"{-day.year} BCE" if day.year < 0 else f"{day.year or 1} CE"
    if day.age_from < ADULT_BAND_FROM:
        who = "girl" if day.female else "boy"
    else:
        who = "woman" if day.female else "man"
    age = f"aged {AGE_BANDS[day.age_from]}"
    deep = day.year < atlas.HYDE_FIRST
    # Modelled years are read per 0.5 degree block (~55 km), HYDE years per ~10 km cell.
    block, group = ("~55km_block", "blocks") if deep else ("~10km_cell", "cells")
    facts = {
        "year": when,
        "place": f"latitude {day.lat:.1f}, longitude {day.lon:.1f}",
        f"people_in_this_{block}": day.cell_people,
        f"people_in_surrounding_3x3_{group}": day.neighbourhood_people,
        "density_class": day.density_class,
        # Everyone is a forager before farming, whatever size the mark: a big band, not a village.
        "group": f"{'a foraging band' if deep or day.group_kind == 0 else 'a village'} of about {day.group_people} people",
        "person": f"a {who} {age}, role: {day.role}",
        "data_confidence_note": DATA_NOTES[day.data_note],
    }
    if deep:
        facts["head_counts"] = "modelled, not measured: a model of where foragers would live, scaled to a published total"
    if day.kind_of_human:
        adjective, name = OTHER_HUMANS[day.kind_of_human]
        # Our own head counts and later recorded foragers describe Homo sapiens, not them.
        for k in list(facts):
            if k.startswith("people_in_") or k == "density_class":
                del facts[k]
        facts["kind_of_human"] = f"{name}: another kind of human, not Homo sapiens"
        facts["person"] = (f"a {adjective} {who}" if adjective else f"a {who} of {name}") + f" {age}, role: {day.role}"
        facts["group"] = f"a band of about {day.group_people} {name}"
        facts["head_counts"] = "guessed: no census of them exists; their band, its size and its place are guesses"
    if record:
        # Real data with its sources, plus any cached model gap-fill (marked "model"), so the
        # day agrees with the portrait drawn from the same record.
        facts["what_we_know_about_this_region_and_era"] = atlas.known_facts(record)
        if not day.kind_of_human:
            facts.update(grounding_facts(record))
    return fit_budget(facts)


def setting_of(record: dict) -> grounding.Setting | None:
    """The way of life, cell centre, year and environment of a record; None for an empty cell."""
    way = record["fields"]["subsistence"]["value"]["way"]
    if way == "uninhabited":
        return None
    lat, lon = analogs.cell_centre(record["cell"]["key"], atlas.CELL_DEG)
    biome, temp_c, precip_mm = ATLAS.environment(record)
    return grounding.Setting(way, lat, lon, record["era"]["start"], biome, temp_c, precip_mm)


def grounding_facts(record: dict) -> dict:
    """The nearest recorded societies and measured hours for the record's cell, era and way of life.
    Keys are left out when there is nothing sourced to say."""
    setting = setting_of(record)
    if setting is None:
        return {}
    found = {
        "nearest_recorded_societies": grounding.analog_facts(ETHNOGRAPHY, setting),
        "typical_adult_time_use": grounding.time_use_facts(TIME_USE, setting.way),
    }
    return {k: v for k, v in found.items() if v}


def render(facts: dict) -> str:
    return "Write a day in this person's life.\n\n" + json.dumps(facts, indent=2)


def fit_budget(facts: dict) -> str:
    """The user message, with recorded societies dropped from the bottom of the ranking until it is
    within PROMPT_TOKEN_BUDGET (at least one is kept: the card must cite its analog)."""
    text = render(facts)
    societies = facts.get("nearest_recorded_societies", {}).get("societies", [])
    while len(text) > PROMPT_TOKEN_BUDGET * CHARS_PER_TOKEN and len(societies) > 1:
        societies.pop()
        text = render(facts)
    return text


def demo(day: Day) -> dict:
    return {
        "summary": "Demo text: the server has no API key yet, so this is a placeholder.",
        "schedule": [
            {"time": "Morning", "activity": f"The {day.role} wakes as the camp stirs."},
            {"time": "Evening", "activity": "Everyone gathers around the fire to eat."},
        ],
        "grounded_in": ["placeholder"],
        "uncertainty": "Nothing here is generated yet.",
    }


def call_model(system: str, user: str, schema: dict, name: str) -> tuple[dict, str]:
    """One call to OpenRouter (OpenAI-style chat completions), JSON schema output,
    with OpenRouter's model fallback list."""
    import urllib.request

    payload = {
        "models": [MODEL, FALLBACK_MODEL],
        "max_tokens": 4000,
        "reasoning": {"effort": "low"},
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": name, "strict": True, "schema": schema},
        },
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    req = urllib.request.Request(
        OPENROUTER_URL,
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {os.environ[KEY_ENV]}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://footsteps.willhs.me",
            "X-Title": "Footsteps of Time",
        },
    )
    with urllib.request.urlopen(req, timeout=90) as res:
        body = json.load(res)
    choice = body["choices"][0]
    if choice.get("finish_reason") in ("content_filter", "refusal"):
        raise RuntimeError("The model declined this request.")
    return json.loads(choice["message"]["content"]), body.get("model", MODEL)


def generate(day: Day, record: dict | None = None) -> tuple[dict, str]:
    system = SYSTEM + (DEEP_SYSTEM if day.year < atlas.HYDE_FIRST else "") + GROUNDING_SYSTEM
    if day.kind_of_human:
        system += OTHER_HUMAN_SYSTEM
    return call_model(system, prompt(day, record), SCHEMA, "day_in_the_life")


def reserve_generation(con: sqlite3.Connection, ip: str, kind: Literal["day", "gapfill"]) -> str | None:
    """Count one new model call against `kind`'s per-IP and daily caps; the reason if refused. Call only
    for a checked request that missed the cache."""
    cap = {"day": DAILY_CAP, "gapfill": GAPFILL_DAILY_CAP}[kind]
    now = time.time()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with _lock:
        hits = [t for t in _ip_hits.get((kind, ip), []) if now - t < 3600]
        if len(hits) >= PER_IP_PER_HOUR:
            return "Too many new generations from you this hour. Try again later."
        n = (con.execute("select n from budget where day = ? and kind = ?", (today, kind)).fetchone() or [0])[0]
        if n >= cap:
            return "Today's budget for new generations is used up. Come back tomorrow; cached results still work."
        hits.append(now)
        _ip_hits[(kind, ip)] = hits
        con.execute("insert into budget(day, kind, n) values(?, ?, 1) on conflict(day, kind) do update set n = n + 1",
                    (today, kind))
        con.commit()
    return None


def gapfill_key(record: dict) -> str:
    """A hash of what the model is asked (system prompt, schema, user prompt), so a corrected fact or an edited prompt
    stops serving gap-fills written from the old one, with no version to bump by hand. The head counts and land shares
    are left out of the hash (not out of the prompt): they move on every atlas people refresh, and the way of life and
    settlement type derived from them are what an answer depends on. The model is left out too."""
    fields = dict(record["fields"])
    for name, category in (("subsistence", "way"), ("settlement", "type")):
        if value := fields[name]["value"]:
            fields[name] = {**fields[name], "value": value[category]}
    asked = [atlas.GAPFILL_SYSTEM, atlas.GAPFILL_SCHEMA, atlas.gapfill_prompt({**record, "fields": fields})]
    digest = hashlib.sha256(json.dumps(asked, sort_keys=True).encode()).hexdigest()[:32]
    return f"{record['cell']['key']}:{record['era']['start']}:{digest}"


def cached_record(con: sqlite3.Connection, lat: float, lon: float, year: int) -> dict | None:
    """The real-data record merged with any cached model gap-fill; None off land or past the atlas's years."""
    record = ATLAS.record(lat, lon, year) if year <= atlas.LAST_YEAR else None
    if record is None:
        return None
    row = con.execute("select body from anthro where key = ?", (gapfill_key(record),)).fetchone()
    return atlas.merge_gapfill(record, json.loads(row[0]) if row else None)


def anthropology(con: sqlite3.Connection, lat: float, lon: float, year: int, ip: str, fill: bool = True) -> dict | None:
    """Record for a cell x era, gap-filling once (cached) when a key and budget allow. `fill=False` (query `fill=0`)
    never calls the model: for lookups made as the visitor moves about (portraits, the hover card)."""
    record = ATLAS.record(lat, lon, year)
    if record is None:
        return None
    key = gapfill_key(record)
    row = con.execute("select body, model from anthro where key = ?", (key,)).fetchone()
    if row:
        return {**atlas.merge_gapfill(record, json.loads(row[0])), "gapfill": "cached", "gapfill_model": row[1]}
    if not atlas.needs_gapfill(record):
        return {**record, "gapfill": "none-needed"}
    if not fill:
        return {**record, "gapfill": "skipped"}
    if not os.environ.get(KEY_ENV):
        return {**record, "gapfill": "off", "gapfill_note": "No model key on this server; unknown fields stay empty."}
    if refused := reserve_generation(con, ip, "gapfill"):
        return {**record, "gapfill": "capped", "gapfill_note": refused}
    try:
        fill, model = call_model(atlas.GAPFILL_SYSTEM, atlas.gapfill_prompt(record), atlas.GAPFILL_SCHEMA,
                                 "anthropology_gapfill")
    except Exception as e:
        print("gapfill failed:", repr(e), flush=True)
        return {**record, "gapfill": "failed", "gapfill_note": "The model could not fill the gaps right now."}
    con.execute("insert or replace into anthro(key, body, model, created) values(?, ?, ?, ?)",
                (key, json.dumps(fill), model, datetime.now(timezone.utc).isoformat()))
    con.commit()
    return {**atlas.merge_gapfill(record, fill), "gapfill": "generated", "gapfill_model": model}


def parse_place(query: str) -> tuple[float, float, int]:
    q = parse_qs(query)
    lat, lon, year = float(q["lat"][0]), float(q["lon"][0]), int(q["year"][0])
    atlas.cell_of(lat, lon)  # range checks raise ValueError
    atlas.era_of(year)
    return lat, lon, year


class Server(ThreadingHTTPServer):
    """A thread per connection, up to `max_threads`; a connection past that gets a 503 and is closed."""

    def __init__(self, address, handler, max_threads: int = MAX_THREADS):
        self._free = threading.BoundedSemaphore(max_threads)
        super().__init__(address, handler)

    def process_request(self, request: Any, client_address) -> None:
        if not self._free.acquire(blocking=False):
            with contextlib.suppress(OSError):
                request.sendall(BUSY_REPLY)
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:  # no thread started, so none will release
            self._free.release()
            raise

    def process_request_thread(self, request, client_address) -> None:
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._free.release()


class Handler(BaseHTTPRequestHandler):
    timeout = REQUEST_TIMEOUT_S

    def _send(self, code: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format: str, *args) -> None:  # quieter logs
        print(f"{self.address_string()} {format % args}", flush=True)

    def client_ip(self) -> str:
        return self.headers.get("CF-Connecting-IP") or self.client_address[0]

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        path = url.path.rstrip("/")
        if path in ("/api/day/health", "/health"):
            return self._send(200, {"ok": True, "model": MODEL, "live": bool(os.environ.get(KEY_ENV)),
                                    "atlas_version": ATLAS.version})
        if path != "/api/anthropology":
            return self._send(404, {"error": "not found"})
        try:
            lat, lon, year = parse_place(url.query)
        except (KeyError, ValueError):
            return self._send(400, {"error": f"Give lat (-90..90), lon (-180..180) and year "
                                             f"({atlas.FIRST_YEAR}..{atlas.LAST_YEAR})."})
        fill = parse_qs(url.query).get("fill", ["1"])[0] != "0"
        record = anthropology(db(), lat, lon, year, self.client_ip(), fill)
        if record is None:
            return self._send(404, {"error": "No land here in any era (HYDE 3.5, or the Ice Age climate model)."})
        self._send(200, {**record, "sources": ATLAS.sources})

    def do_POST(self) -> None:
        if self.path.rstrip("/") != "/api/day":
            return self._send(404, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY_BYTES:
                raise ValueError("body length")
            day = parse_day(json.loads(self.rfile.read(length)))
        except Exception:
            return self._send(400, {"error": "Bad request."})

        con = db()
        record = cached_record(con, day.lat, day.lon, day.year)
        key = cache_key(day, record)
        row = con.execute("select body, model from days where key = ?", (key,)).fetchone()
        if row:
            return self._send(200, {**json.loads(row[0]), "model": row[1], "cached": True})

        live = bool(os.environ.get(KEY_ENV))
        if not live:
            return self._send(200, {**demo(day), "model": "demo", "cached": False})

        if refused := reserve_generation(con, self.client_ip(), "day"):
            return self._send(429, {"error": refused})

        try:
            body, model = generate(day, record)
        except Exception as e:  # keep the reason short; details go to the log
            print("generate failed:", repr(e), flush=True)
            return self._send(502, {"error": "Couldn't imagine this day right now."})
        con.execute(
            "insert or replace into days(key, body, model, created) values(?, ?, ?, ?)",
            (key, json.dumps(body), model, datetime.now(timezone.utc).isoformat()),
        )
        con.commit()
        self._send(200, {**body, "model": model, "cached": False})


if __name__ == "__main__":
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    print(f"day api on :8000 model={MODEL} caps={DAILY_CAP} days, {GAPFILL_DAILY_CAP} gap-fills a day "
          f"live={bool(os.environ.get(KEY_ENV))} atlas v{ATLAS.version} ({len(ATLAS.cells)} cells)", flush=True)
    Server(("0.0.0.0", 8000), Handler).serve_forever()
