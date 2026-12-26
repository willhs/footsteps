"""Whole model answers for the day API's tests. The server refuses anything less (day_prompt.usable,
gapfill.usable), so a stubbed model has to say at least this much."""


def day(summary: str = "A potter by the river.") -> dict:
    return {"summary": summary, "schedule": [{"time": "Morning", "activity": "She digs clay."}],
            "grounded_in": ["the village"], "uncertainty": "Almost all of it."}


def fill(**over) -> dict:
    return {
        "dwelling": {"phrase": "reed huts", "material": "reed"},
        "clothing": {"garments": ["wrap"], "materials": ["hide"], "palette": ["#aa8866"]},
        "hair_adornment": {"styles": ["braids"], "ornaments": ["beads"], "body_paint": ""},
        "tools_by_role": [{"role": "potter", "items": ["paddle"]}],
        "diet": ["barley"],
        "skin_hair": {"skin_palette": ["#aa7755"], "hair_palette": ["#221100"], "note": "a range"},
        "climate": "dry",
        "technology": ["pottery"],
        **over,
    }
