"""The model's part of an atlas record: what it is asked for, what an answer is cached under, and how it is
merged. It only ever fills fields no dataset covers. Calling the model is answers.py's job."""
from __future__ import annotations

import hashlib
import json
import re

import shape
from atlas_record import MODEL, NONE, field, is_modelled, known_facts

# Fields the model may fill when no dataset does. Subsistence and settlement always come
# from HYDE; polity only from Seshat (a guessed polity name would be fiction).
MODEL_FIELDS = (
    "dwelling", "clothing", "hair_adornment", "tools_by_role", "diet", "skin_hair",
    "climate", "technology",
)

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
_STR_LIST = {"type": "array", "items": {"type": "string"}}
_HEX_LIST = {"type": "array", "items": {"type": "string", "description": "#rrggbb"}}


def _obj(props: dict) -> dict:
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


SCHEMA_NAME = "anthropology_gapfill"
SCHEMA = _obj({
    "dwelling": _obj({"phrase": {"type": "string"}, "material": {"type": "string"}}),
    "clothing": _obj({"garments": _STR_LIST, "materials": _STR_LIST, "palette": _HEX_LIST}),
    "hair_adornment": _obj({"styles": _STR_LIST, "ornaments": _STR_LIST, "body_paint": {"type": "string"}}),
    "tools_by_role": {"type": "array", "items": _obj({"role": {"type": "string"}, "items": _STR_LIST})},
    "diet": _STR_LIST,
    "skin_hair": _obj({"skin_palette": _HEX_LIST, "hair_palette": _HEX_LIST, "note": {"type": "string"}}),
    "climate": {"type": "string"},
    "technology": _STR_LIST,
})

SYSTEM = """You are a careful anthropologist filling gaps in a small database for an \
interactive map of human population history. Given the real facts known for one 5-degree \
region and era, give conservative, general answers typical of ordinary people there and then. \
Prefer broad, well-attested descriptions over specifics; never invent named people or events. \
Clothing palette: 2 to 4 #rrggbb colours of natural materials and dyes available then. Skin \
and hair palettes: 3 to 5 #rrggbb colours spanning the broad, realistic range for the region, \
respectful and without caricature. Tools by role: 2 to 4 roles common for this way of life, \
2 to 4 objects each. Keep every string short. If a real fact is given, stay consistent with it."""

DEEP_NOTE = """This is the Palaeolithic or Ice Age, before farming. Everyone is a hunter-gatherer: no crops, \
herds, pottery, weaving looms or metal unless the facts give them. Clothing is of hide, fur, plant fibre and \
sinew, shaped to the climate given. The facts are a model and a regional table, so keep every answer general."""


def prompt(record: dict) -> str:
    missing = [n for n in MODEL_FIELDS if record["fields"][n]["source"] == NONE]
    note = f"\n\n{DEEP_NOTE}" if is_modelled(record["era"]["start"]) else ""
    return ("Real facts for this region and era:\n" + json.dumps(known_facts(record, False), indent=2)
            + note + "\n\nFill every field of the schema. The ones nobody has data for here are: "
            + ", ".join(missing) + ".")


def cache_key(record: dict) -> str:
    """A hash of what the model is asked (system prompt, schema, user prompt), so a corrected fact or an edited prompt
    stops serving gap-fills written from the old one, with no version to bump by hand. The head counts and land shares
    are left out of the hash (not out of the prompt): they move on every atlas people refresh, and the way of life and
    settlement type derived from them are what an answer depends on. The model is left out too."""
    fields = dict(record["fields"])
    for name, category in (("subsistence", "way"), ("settlement", "type")):
        if value := fields[name]["value"]:
            fields[name] = {**fields[name], "value": value[category]}
    asked = [SYSTEM, SCHEMA, prompt({**record, "fields": fields})]
    digest = hashlib.sha256(json.dumps(asked, sort_keys=True).encode()).hexdigest()[:32]
    return f"{record['cell']['key']}:{record['era']['start']}:{digest}"


def needed(record: dict) -> bool:
    return any(record["fields"][n]["source"] == NONE for n in MODEL_FIELDS)


def usable(answer: object) -> bool:
    """A whole fill: the shape asked for, and not every field of it blank."""
    return shape.fits(answer, SCHEMA) and shape.says_something(answer)


def _clean(name: str, value):
    """Keep model output inside the record's shape: valid colours, short lists."""
    if name == "clothing":
        value = {**value, "palette": [c for c in value["palette"] if HEX.match(c)][:4]}
    if name == "skin_hair":
        value = {**value, "skin_palette": [c for c in value["skin_palette"] if HEX.match(c)][:5],
                 "hair_palette": [c for c in value["hair_palette"] if HEX.match(c)][:5]}
    if isinstance(value, list):
        value = value[:6]
    return value


def merge(record: dict, fill: dict | None) -> dict:
    """Fill only the unknown model-eligible fields; data always wins over the model."""
    if not fill:
        return record
    fields = dict(record["fields"])
    for name in MODEL_FIELDS:
        if fields[name]["source"] == NONE and fill.get(name) not in (None, "", [], {}):
            fields[name] = field(_clean(name, fill[name]), MODEL)
    return {**record, "fields": fields}
