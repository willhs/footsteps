"""Rules for the measured years (10,000 BCE-1900): one atlas cell x era -> a record.

The cell holds HYDE 3.5 numbers per era, the nearest D-PLACE society per way of life, a present-day biome,
Seshat snapshots and Glottolog languages (built by footstep-generator/anthropology/build.py).
"""
from __future__ import annotations

from atlas_record import (EA, ERAS, FIELDS, GLOTTOLOG, HYDE, LANGUAGES_FROM, NEAR_KM, SESHAT, TEOW, build_record,
                          field, typical_settlement, unknown)

ETHNOGRAPHIC_FROM = 1800  # D-PLACE's "ethnographic present" is ~1850-1950
# Farming: at least 0.1 ha of cropland per person (a 5-degree cell's share is diluted by desert
# and mountain). Herding: at least 5% of the cell's land grazed.
CROP_KM2_PER_PERSON, GRAZE_MIN = 0.001, 0.05
HERD_OVER_CROP = 20  # grazing land this many times the cropland: herders who also farm a little
# The map draws each 5' cell on its own: a crowded one is farmers even where HYDE records little or no land use (the islands
# HYDE leaves out have none). A 5-degree cell is farming when at least this share of its people live in such cells.
SETTLED_MAJORITY = 0.5

LANGUAGES_NOTE = (
    "Glottolog 5.4 languages whose documented point lies in this cell, by family, and the nearest few within "
    f"{NEAR_KM} km of its centre. Read as the recorded baseline for about {LANGUAGES_FROM} CE: the points are mostly "
    "19th-21st century and say where a language is documented, not where it was spoken in the year asked. Sign, pidgin, "
    "creole, artificial and post-1500 transplanted languages are left out; later movement and replacement are not applied.")


def way_of_life(people: float, land_km2: float, crop: float, graze: float, settled: float) -> str:
    """`settled`: the share of the people the map draws as farmers whatever their land use: in crowded cells, or on an
    island first settled by farmers (build.py)."""
    if people <= 0:
        return "uninhabited"
    farm, herd = crop * land_km2 / people >= CROP_KM2_PER_PERSON, graze >= GRAZE_MIN
    if herd and (not farm or graze >= HERD_OVER_CROP * crop):
        return "herding"
    if farm:
        return "mixed" if herd else "farming"
    return "farming" if settled >= SETTLED_MAJORITY else "foraging"


def analogue_class(way: str) -> str | None:
    return {"foraging": "foraging", "fishing": "fishing", "herding": "herding",
            "farming": "farming", "mixed": "farming"}.get(way)


def analogue_note(soc: dict, km: float, era: int) -> str:
    where = f"{soc['name']}, recorded c. {soc['year']}, {round(km)} km from the cell centre"
    if era >= ETHNOGRAPHIC_FROM:
        return f"Ethnographic record: {where}."
    return f"Ethnographic analogue from the 19th-20th c. ({where}); this era may have differed."


def confidence(fields: dict, era: int, analogue) -> dict:
    near = analogue is not None and analogue[1] <= NEAR_KM
    if fields["polity"]["source"] == SESHAT:
        level, note = "medium", "A Seshat site lies in this cell; other details are general."
        if era >= 0:
            level = "high"
    elif era >= ETHNOGRAPHIC_FROM and near:
        level, note = "high", "Recent era with an ethnographic record nearby."
    elif era >= 0 and analogue is not None:
        level, note = "medium", "Land use is estimated; ways of living come from a later analogue."
    else:
        level, note = "low", "Deep past or sparse records: land use is modelled and details are analogues or guesses."
    return field(level, "derived", note)


def measured_record(cell: dict, societies: dict, key: str, era: int, atlas_version) -> dict:
    """The record of one land cell at one HYDE era."""
    people, land_km2, crop, graze, irri, lived, settled = cell["hyde"][ERAS.index(era)]
    density = people / land_km2
    way = way_of_life(people, land_km2, crop, graze, settled)
    # Farming by the map's rules, not by land use: the record says so, or the shares of 0 would read as a contradiction.
    beyond_land_use = way == "farming" and way_of_life(people, land_km2, crop, graze, 0) == "foraging"
    fields = {name: unknown() for name in FIELDS}

    analogue = None
    if (cls := analogue_class(way)) and (hit := cell["analogues"].get(cls)):
        analogue = (societies[hit[0]], hit[1])
    # Recent foragers by a fishing people: D-PLACE knows better than HYDE's land use.
    fishers = cell["analogues"].get("fishing")
    if way == "foraging" and era >= ETHNOGRAPHIC_FROM and fishers and fishers[1] <= NEAR_KM:
        way, analogue = "fishing", (societies[fishers[0]], fishers[1])
        way_source = f"{HYDE}; {EA}"
    else:
        way_source = HYDE

    fields["subsistence"] = field(
        {"way": way, "cropland_share": crop, "grazing_share": graze, "irrigated_share": irri},
        way_source,
        "Shares of the cell's land in cropland, grazing land and irrigation (HYDE 3.5)." + (
            f" Read as farming, as the map draws them: {'no' if not crop else 'little'} cropland is recorded, but "
            "crops had arrived, and most lived too close together to forage or on islands whose first settlers "
            "were farmers." if beyond_land_use else ""),
    )

    settlement, s_source, s_note = typical_settlement(way, lived), HYDE, (
        f"Typical home from way of life and the {lived:.2f} people per km2 the average person lives among.")
    if analogue and era >= ETHNOGRAPHIC_FROM and analogue[1] <= NEAR_KM and analogue[0].get("settlement"):
        settlement, s_source = analogue[0]["settlement"], EA
        s_note = analogue_note(*analogue, era)
    fields["settlement"] = field(
        {"type": settlement, "people_in_cell": round(people), "people_per_km2": round(density, 3),
         "lived_density_per_km2": lived},
        s_source, s_note,
    )

    if analogue:
        soc, km = analogue
        note = analogue_note(soc, km, era)
        if soc.get("dwelling"):
            fields["dwelling"] = field(soc["dwelling"], EA, note)
        if soc.get("diet") and way in ("farming", "mixed", "herding"):
            fields["diet"] = field(soc["diet"], EA, note)

    if hit := cell.get("biome"):
        biome, km = hit
        note = "Present-day ecoregion (Olson et al. 2001) at the nearest recorded society."
        if era < -8000:
            note += " The Late Ice Age climate here was colder and drier than today."
        fields["climate"] = field(biome, TEOW, note)

    if snap := cell.get("seshat", {}).get(str(era)):
        if snap.get("technology"):
            fields["technology"] = field(snap["technology"], SESHAT, snap["site"])
        fields["polity"] = field(snap["polity"], SESHAT, snap["site"])

    if era >= LANGUAGES_FROM and (block := cell.get("languages")):
        fields["languages"] = field({"tier": "attested", "baseline_year": LANGUAGES_FROM, **block},
                                    GLOTTOLOG, LANGUAGES_NOTE)

    return build_record(key, era, fields, confidence(fields, era, analogue), atlas_version)
