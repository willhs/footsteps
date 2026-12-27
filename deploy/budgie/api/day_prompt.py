"""What the model is asked for one "Imagine their day": the system prompt, the facts, the answer's shape, and
what an answer is cached under. A change to the prompt is made here, with its version."""
from __future__ import annotations

import hashlib
import json
from dataclasses import astuple

import atlas_record
import grounding
import limits
import shape
from library import Library
from page_requests import AGE_BANDS, DATA_NOTES, OTHER_HUMANS, Day

# Bump when the prompt changes so days written under an old prompt aren't served.
PROMPT_VERSION = 4
# Separate version for modelled years (before HYDE): bumping it leaves HYDE-era days cached.
DEEP_PROMPT_VERSION = 1

ADULT_BAND_FROM = 13  # a key of AGE_BANDS: from here a person is a woman or man, not a girl or boy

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

# Added when the clicked person is one of them: their band is a guess and they are not us.
OTHER_HUMAN_SYSTEM = """

This person is not Homo sapiens: they belong to the other kind of human named in kind_of_human. \
Their band, its size and its place are guesses. Much less is known about their lives than about \
recorded foragers: use only what well-established archaeology supports for them in that region and \
time (tools, fire, food, shelter), and do not give them speech, beliefs, art or customs the evidence \
does not show. Do not describe them as if they were Homo sapiens hunter-gatherers. Say in the \
uncertainty note that they are another kind of human and how thin the evidence is."""

SCHEMA_NAME = "day_in_the_life"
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


def usable(answer: object) -> bool:
    """A whole day: the shape asked for, a summary, at least one schedule entry, each saying when and what, and what
    is uncertain."""
    if not shape.fits(answer, SCHEMA) or not answer["schedule"]:
        return False
    entries = (entry[name] for entry in answer["schedule"] for name in ("time", "activity"))
    return all(shape.says_something(text) for text in (answer["summary"], answer["uncertainty"], *entries))


def system_prompt(day: Day) -> str:
    system = SYSTEM + (DEEP_SYSTEM if atlas_record.is_modelled(day.year) else "") + GROUNDING_SYSTEM
    if day.kind_of_human:
        system += OTHER_HUMAN_SYSTEM
    return system


def prompt(day: Day, record: dict | None, library: Library) -> str:
    when = f"{-day.year} BCE" if day.year < 0 else f"{day.year or 1} CE"
    if day.age_from < ADULT_BAND_FROM:
        who = "girl" if day.female else "boy"
    else:
        who = "woman" if day.female else "man"
    age = f"aged {AGE_BANDS[day.age_from]}"
    deep = atlas_record.is_modelled(day.year)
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
        facts["what_we_know_about_this_region_and_era"] = atlas_record.known_facts(record)
        if not day.kind_of_human:
            facts.update(grounding.record_facts(record, library.atlas, library.ethnography, library.time_use))
    return fit_budget(facts)


def render(facts: dict) -> str:
    return "Write a day in this person's life.\n\n" + json.dumps(facts, indent=2)


def fit_budget(facts: dict) -> str:
    """The user message, with recorded societies dropped from the bottom of the ranking until it is
    within limits.PROMPT_TOKEN_BUDGET (at least one is kept: the card must cite its analog)."""
    text = render(facts)
    societies = facts.get("nearest_recorded_societies", {}).get("societies", [])
    while len(text) > limits.PROMPT_TOKEN_BUDGET * limits.CHARS_PER_TOKEN and len(societies) > 1:
        societies.pop()
        text = render(facts)
    return text


def cache_key(day: Day, record: dict | None = None) -> str:
    """The request plus the atlas facts the prompt is written from (`prompt` puts `known_facts(record)` in it), so a
    corrected cell (its way of life, people or matched society) stops serving days written from the old record."""
    parts = [PROMPT_VERSION, *astuple(day)]
    if atlas_record.is_modelled(day.year):
        parts.append(f"deep{DEEP_PROMPT_VERSION}")
    if record is not None:
        parts.append(json.dumps(atlas_record.known_facts(record), sort_keys=True, default=str))
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:32]


def placeholder(day: Day) -> dict:
    """The day served where the server has no model key."""
    return {
        "summary": "Demo text: the server has no API key yet, so this is a placeholder.",
        "schedule": [
            {"time": "Morning", "activity": f"The {day.role} wakes as the camp stirs."},
            {"time": "Evening", "activity": "Everyone gathers around the fire to eat."},
        ],
        "grounded_in": ["placeholder"],
        "uncertainty": "Nothing here is generated yet.",
    }
