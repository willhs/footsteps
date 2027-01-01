"""Whether a value is a whole answer: the JSON shape that was asked for, with something in it. The model is asked
for a schema and a stored row was once a model's reply, but neither is taken on trust."""
from __future__ import annotations

_TYPES = {"object": dict, "array": list, "string": str}


def fits(value: object, schema: dict) -> bool:
    """`value` has the types and required fields of `schema`, in the parts of JSON Schema the two answers use. Extra
    fields are let be."""
    if not isinstance(value, _TYPES[schema["type"]]):
        return False
    if schema["type"] == "object":
        return all(name in value and fits(value[name], schema["properties"][name]) for name in schema["required"])
    if schema["type"] == "array":
        return all(fits(item, schema["items"]) for item in value)
    return True


def says_something(value: object) -> bool:
    """Some text anywhere in it that is not blank."""
    if isinstance(value, str):
        return bool(value.strip())
    parts = value.values() if isinstance(value, dict) else value if isinstance(value, list) else ()
    return any(says_something(part) for part in parts)
