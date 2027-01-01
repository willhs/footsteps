"""Rules for the modelled deep past (100,000-11,000 BCE): one atlas cell x era -> a record.

Data shape. The atlas's `deep` section holds, per 5-degree cell, one value per deep era for
climate (Beyer temperature and rain, Krapp biome, ice and land share) and the modelled head
count; per cell the large mammals whose ranges hold it; and, for all cells, the arrival table,
hominins and technocomplexes (deep_past.yaml). A record is those facts at one era. Everyone
is a forager; the only question per place and time is *which* hominins and *which* toolkit.
"""
from __future__ import annotations

from atlas_record import (BEYER, BIOME_PREY, CULTURES, DEEP_ERAS, FIELDS, KRAPP, PHYLACINE, PREHISTORY, build_record,
                          cell_centre, era_window_ka, field, ka_of_era, typical_settlement, unknown)


def in_box(box: list[float], lat: float, lon: float) -> bool:
    west, south, east, north = box
    return west <= lon <= east and south <= lat <= north


def box_area(box: list[float]) -> float:
    return (box[2] - box[0]) * (box[3] - box[1])


def sapiens_status(arrival: dict, window: tuple[float, float]) -> str:
    """'absent' before the region's central arrival date, 'arriving' while the era spans it,
    else 'established'. Ages are ka BP, so older means larger."""
    young, old = window
    if arrival["central"] < young:
        return "absent"
    return "established" if old <= arrival["central"] else "arriving"


def hominins_here(deep: dict, region: dict, lat: float, lon: float, window: tuple[float, float]) -> dict:
    young, old = window
    sapiens = {
        "status": sapiens_status(region["arrival_ka_bp"], window),
        "region": region["name"],
        "arrival_ka_bp": region["arrival_ka_bp"],
    }
    others = []
    for h in deep["other_hominins"]:
        # Present while the age is older than their last date: all of the era if it ends before that.
        if in_box(h["bbox"], lat, lon) and old >= h["last_ka_bp"]["central"]:
            others.append({
                "name": h["short"],
                "species": h["name"],
                "status": "present" if young >= h["last_ka_bp"]["central"] else "dying out",
                "last_ka_bp": h["last_ka_bp"],
                "verification": h["verification"],
            })
    return {"sapiens": sapiens, "others": others}


def rank_cultures(cultures: list[dict], lat: float, lon: float, window: tuple[float, float],
                  maker: str) -> list[dict]:
    """Technocomplexes made by `maker` that hold this place and overlap this era, best first: most
    overlap, then the smaller region box, then the earlier entry."""
    young, old = window
    found = []
    for i, c in enumerate(cultures):
        if maker not in c["makers"]:
            continue
        boxes = [b for b in c["bbox"] if in_box(b, lat, lon)]
        overlap = min(old, c["from_ka_bp"]) - max(young, c["to_ka_bp"])
        if boxes and overlap > 0:
            found.append(((-overlap, min(box_area(b) for b in boxes), i), c))
    return [c for _, c in sorted(found, key=lambda x: x[0])]


def pick_culture(cultures: list[dict], lat: float, lon: float, window: tuple[float, float],
                 maker: str) -> dict | None:
    ranked = rank_cultures(cultures, lat, lon, window, maker)
    return ranked[0] if ranked else None


def check_note(entry: dict, what: str = "Key claim") -> str:
    """How sure an arrival or culture entry is, in words: checked (maybe with details left unchecked) or could not verify."""
    reason = entry.get("could_not_verify")
    if entry["verification"] == "checked":
        return f"{what} checked against its source." + (f" Could not verify: {reason}" if reason else "")
    return f"Could not verify: {reason}"


def culture_note(c: dict) -> str:
    check = check_note(c)
    makers = " and ".join(c["makers"])
    return (f"{c['name']}, made by {makers}, c. {c['from_ka_bp']:g}-{c['to_ka_bp']:g} thousand years ago. "
            f"A regional pattern, not a record of this place. {check} Sources: {c['source']}")


def climate_text(biomes: dict, biome: int, temp: float | None, rain: float | None, ice: int) -> str | None:
    name = biomes.get(str(biome)) if biome else None
    if ice >= 50:
        return "Mostly under an ice sheet" + (f" ({name} where it was clear)" if name else "")
    parts = [name] if name else []
    if temp is not None:
        parts.append(f"annual mean {temp:.0f} °C" + (f", about {rain:.0f} mm of rain a year" if rain is not None else ""))
    return ", ".join(parts) or None


def prey_value(deep: dict, cell: dict, k: int, biome: int) -> dict | None:
    """Large mammals whose modelled natural range holds the cell at step k (ka BP), most widespread
    first; plus the biome's typical game. None if the data holds neither."""
    species = deep["species"]
    present = [(sid, n) for sid, last_ka, n in cell.get("fauna", ()) if k >= last_ka]
    present.sort(key=lambda p: (-p[1], -species[p[0]][2]))

    def entry(sid: int) -> dict:
        common, latin, kg, _, extinct = species[sid]
        return {"name": common, "latin": latin, "kg": kg, "extinct": bool(extinct)}

    game = [entry(s) for s, _ in present if species[s][3] in ("prey", "herd")][:8]
    predators = [entry(s) for s, _ in present if species[s][3] == "predator"][:4]
    group = next((g for g in deep["biome_prey"]["groups"] if biome in g["biomes"]), None)
    if not game and not predators and not group:
        return None
    return {"large_game": game, "large_predators": predators,
            "biome_game": group["game"] if group else [], "biome_group": group["name"] if group else None}


def environment(deep: dict, key: str, era: int) -> tuple[str | None, float | None, float | None]:
    """(Krapp biome name, Beyer annual mean C, annual rain mm) of a cell at one era, None where unknown."""
    cell, i = deep["cells"][key], DEEP_ERAS.index(era)
    return deep["biomes"].get(str(cell["biome"][i])), cell["temp"][i], cell["rain"][i]


def modelled_record(deep: dict | None, key: str, era: int, atlas_version) -> dict | None:
    """Record for a modelled era: foragers only, with the hominins, toolkit, climate and big
    game the deep-past tables give for this 5-degree cell. None if the cell has no land then,
    or the atlas was built without the deep past."""
    if deep is None:
        return None
    cell = deep["cells"].get(key)
    if cell is None:
        return None
    i = DEEP_ERAS.index(era)
    lat, lon = cell_centre(key)
    window, k = era_window_ka(era), ka_of_era(era)
    fields = {name: unknown() for name in FIELDS}

    region = deep["regions"][cell["region"]]
    hom = hominins_here(deep, region, lat, lon, window)
    sapiens_here = hom["sapiens"]["status"] != "absent"
    s_note = (f"Arrival date for {region['name']}: {region['arrival_ka_bp']['central']:g} thousand years ago "
              f"(credible range {region['arrival_ka_bp']['late']:g}-{region['arrival_ka_bp']['early']:g}). "
              f"{check_note(region, 'Arrival date')} "
              f"{region['source']}")
    people = cell["people"][i]
    if people > 0 and not sapiens_here:
        s_note += (" The population model still draws people here (its regions blur at their edges "
                   "and in places the catch-all region leaks onto islands), so read this cell as a model artefact.")
    if people <= 0 and sapiens_here:
        s_note += (" The map draws nobody in this cell in this era (the population model, after the map's corrections "
                   "for abandoned and not-yet-settled places), so it reads as uninhabited here.")
    fields["hominins"] = field(hom, PREHISTORY, s_note)

    land = cell["land_km2"]
    # The head count is the map's own (corrections applied, build.py), so a cell it empties reads uninhabited even
    # where the arrival table says humans had reached the region: an abandonment or a not-yet-settled island.
    way = "foraging" if people > 0 else "uninhabited"
    fields["subsistence"] = field(
        {"way": way, "cropland_share": 0, "grazing_share": 0, "irrigated_share": 0}, PREHISTORY,
        "Before farming (c. 10,000 BCE in the Near East) everyone lived by hunting and gathering. "
        "This is the population model's assumption, not an observation at this place.")
    density = people / land if land else 0.0
    fields["settlement"] = field(
        {"type": typical_settlement(way, density), "people_in_cell": round(people),
         "people_per_km2": round(density, 4), "lived_density_per_km2": None},
        PREHISTORY,
        f"Modelled head count for this cell at the start of the era (research 0002); camps are assumed, "
        f"not found. Typical home from way of life and {density:.3f} people per km2.")

    temp, rain, biome, ice = cell["temp"][i], cell["rain"][i], cell["biome"][i], cell["ice"][i]
    if text := climate_text(deep["biomes"], biome, temp, rain, ice):
        fields["climate"] = field(
            text, f"{KRAPP}; {BEYER}",
            f"Climate model for the {k:,} thousand years ago step (Beyer, Krapp & Manica 2020), averaged "
            f"over the cell's land; biome from Krapp et al. 2021.")

    ranked = rank_cultures(deep["cultures"], lat, lon, window, "H. sapiens") if sapiens_here else []
    if ranked:
        culture = ranked[0]
        note = culture_note(culture)
        # The best fit speaks for the person; others that overlap the era are named, not used.
        tech = [f"{culture['name']}: {culture['summary']}"]
        tech += [f"Also in this period: {c['name']}" for c in ranked[1:3]]
        fields["technology"] = field(tech, CULTURES, note)
        if culture["shelter"]:
            fields["dwelling"] = field(culture["shelter"], CULTURES, note)
        if culture["tools"]:
            fields["tools_by_role"] = field(culture["tools"], CULTURES, note)
        if culture["ornaments"]:
            fields["hair_adornment"] = field(
                {"styles": [], "ornaments": culture["ornaments"], "body_paint": None}, CULTURES, note)
        if culture["art"]:
            fields["art"] = field(culture["art"], CULTURES, note)
    # Another hominin's toolkit is named in the hominins field, never as this person's.
    for other in hom["others"]:
        other_culture = pick_culture(deep["cultures"], lat, lon, window, other["name"])
        if other_culture:
            other["culture"] = other_culture["name"]

    if prey := prey_value(deep, {} if ice >= 50 else cell, k, biome):  # nothing lives under an ice sheet
        sources = [BIOME_PREY] if prey["biome_game"] else []
        if prey["large_game"] or prey["large_predators"]:
            sources.insert(0, PHYLACINE)
        fields["prey"] = field(
            prey, "; ".join(sources),
            "Modelled, not found: animals whose natural range (today's climate, not the Ice Age's) holds "
            "this cell and which were not yet extinct there by a mostly regional date (PHYLACINE 1.2, "
            "Faurby et al. 2018). The biome's typical game is a general table (Kelly 2013, Binford 2001).")

    confidence = field(
        "low", "derived",
        "Modelled people in a modelled climate, with a regional toolkit table: nobody has seen "
        "these people. Treat everything here as an informed sketch.")
    return build_record(key, era, fields, confidence, f"{atlas_version}.d{deep['version']}")
