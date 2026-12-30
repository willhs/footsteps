"""The seven hand-written fact files, how each writes its claims (`Form`), and the reading of them into `Facts`."""
from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import yaml

from claim_checks import ROOT
from claim_checks.model import Claim, Facts, Form, box_swne, box_wsen, entries, reading
from claim_checks.place import Land
from input_errors import InputError

ARRIVALS = "footstep-generator/prehistory/arrivals.yaml"
CULTURES = "footstep-generator/anthropology/deep_past.yaml"
EXPANSIONS = "footstep-generator/anthropology/languages_expansions.yaml"
WRITTEN = "footstep-generator/anthropology/written_languages.yaml"
TIME_USE = "footstep-generator/anthropology/time_use.yaml"
DEMOGRAPHY = "footstep-generator/anthropology/demography.yaml"
BANDS = "footstep-generator/other_humans/bands.yaml"

BP_ZERO = 1950  # "before present" counts from here, as every file that uses it says

# --- how each kind of claim is written ------------------------------------------------------

CITATION = '"Surname et al. YEAR, Journal VOLUME:PAGE (doi:...; what it says there)"'
SOURCE = f"set `source: {CITATION}` on this entry"

REGION = Form(
    "a `regions` entry has a text `id`, `bbox: [west, south, east, north]`, "
    "`arrival_ka_bp: {central: 38, early: 40, late: 32}` and a text `source`",
    "source", SOURCE,
    dates="`arrival_ka_bp: {early: 40, central: 38, late: 32}`, thousands of years before 1950, so early >= central >= late",
    place="`bbox: [west, south, east, north]`")
HOMININ = Form(
    "an `other_hominins` entry has a text `id`, `bbox: [west, south, east, north]`, "
    "`last_ka_bp: {central: 40, early: 41, late: 39}` and a text `source`",
    "source", SOURCE,
    dates="`last_ka_bp: {early: 41, central: 40, late: 39}`, thousands of years before 1950, so early >= central >= late",
    place="`bbox: [west, south, east, north]`")
CULTURE = Form(
    "a `cultures` entry has a text `id` and `name`, `makers: [\"H. sapiens\"]`, "
    "`bbox: [[west, south, east, north]]`, `from_ka_bp: 145`, `to_ka_bp: 40` and a text `source`",
    "source", SOURCE,
    dates="`from_ka_bp: 145` and `to_ka_bp: 40`, thousands of years before 1950, so from >= to",
    place="`bbox: [[west, south, east, north], ...]`",
    says="makers")
BIOME_PREY = Form("`biome_prey:` is a mapping with a text `source`", "source", f"set `source: {CITATION}` under `biome_prey`")
EXPANSION = Form(
    "a `rows` entry has a text `id` and `family`, `kind`, `boxes: [[south, west, north, east]]`, a text `source`, and "
    "`start_year: 1494` (kind: historical) or `start_bp: [young, old]` (any other kind)",
    "source", SOURCE,
    dates="`start_year: 1494` (a CE year) when `kind: historical`, else `start_bp: [young, old]`, years before 1950",
    place="`boxes: [[south, west, north, east], ...]`")
LANGUAGE = Form(
    "a `rows` entry has a text `id` and `name`, `boxes: [[south, west, north, east]]`, `from: -3350`, `to: -2901`, "
    "a text `source` and, if the writing recorded a language, `wrote: {language: \"...\", groups: [...]}`",
    "source", SOURCE,
    dates="`from: -3350` and `to: -2901`, CE years (negative is BCE), so from <= to",
    place="`boxes: [[south, west, north, east], ...]`",
    says="wrote.language")
TIME_FIGURE = Form(
    "a figure is a mapping with `value` (a number, or null when nothing is claimed) and `cite: [\"...\"]`",
    "cite", f"set `cite: [{CITATION}]` (a list) on this figure")
DEMOGRAPHY_NUMBER = Form(
    "a profile has `age_structure`, `e0`, `e15` and `tfr`; each number is "
    "`{value: 30, range: [21, 37], sources: [ID]}`, each ID defined under the top-level `sources:`",
    "sources", "set `sources: [ID, ...]` on this number, naming at least one ID defined under the top-level `sources:`")
SAMPLING = Form(
    "`sampling:` has `tail` and `early_farmer_window_years`, each a mapping with a text `basis`",
    "basis", "set `basis: \"...\"` here, saying where the number comes from (a choice of ours says so: \"Editorial ...\")")
BAND = Form("`band:` is a mapping with a text `source`", "source", f"set `source: {CITATION}` under `band`")
SPECIES = Form(
    "a `species` entry has a text `id`, `people: 500`, a text `source` and "
    "`ranges: [{polygon: [[lon, lat], [lon, lat], [lon, lat]]}]`",
    "source", SOURCE,
    place="`ranges: [{polygon: [[lon, lat], ...]}]`, at least three points",
    says="people")

# --- the YAML -------------------------------------------------------------------------------


class _Loader(getattr(yaml, "CSafeLoader", yaml.SafeLoader)):
    """The safe loader (in C where PyYAML has it) that notes a key written twice: plain YAML keeps the second and drops the first without a word."""

    def __init__(self, stream):
        super().__init__(stream)
        self.repeated: list[tuple[str, int]] = []

    def construct_mapping(self, node, deep=False):
        seen: set[str] = set()
        for key, _ in node.value:
            if isinstance(key, yaml.ScalarNode):
                if key.value in seen:
                    self.repeated.append((key.value, key.start_mark.line + 1))
                seen.add(key.value)
        return super().construct_mapping(node, deep=deep)


def load(text: str, file: str) -> tuple[dict, list[tuple[str, int]]]:
    """The parsed file, and (key, line) for each key written twice."""
    loader = _Loader(text)
    try:
        data = loader.get_single_data()
    except yaml.YAMLError as error:
        raise InputError(file, "YAML", " ".join(str(error).split()), "correct the YAML at the line named") from error
    finally:
        loader.dispose()
    return data, loader.repeated


# --- each file into claims ------------------------------------------------------------------

def year_of(years_bp: float) -> float:
    return BP_ZERO - years_bp


def read_arrivals(data: dict) -> Iterator[Claim]:
    with reading(ARRIVALS, "regions", f"`regions:` lists at least one entry; {REGION.entry}"):
        if not data["regions"]:  # the makers check looks every toolkit's ground up in this table
            raise ValueError("the list is empty")
    for name, row in entries(ARRIVALS, data["regions"], REGION):
        with reading(ARRIVALS, name, REGION.entry):
            dates = row["arrival_ka_bp"]
            yield Claim(ARRIVALS, name, row.get("source", ""), REGION, boxes=(box_wsen(row["bbox"]),),
                        years=(year_of(dates["early"] * 1000), year_of(dates["late"] * 1000)),
                        best=year_of(dates["central"] * 1000))
    for name, row in entries(ARRIVALS, data["other_hominins"], HOMININ):
        with reading(ARRIVALS, name, HOMININ.entry):
            dates = row["last_ka_bp"]
            yield Claim(ARRIVALS, name, row.get("source", ""), HOMININ, boxes=(box_wsen(row["bbox"]),),
                        years=(year_of(dates["early"] * 1000), year_of(dates["late"] * 1000)),
                        best=year_of(dates["central"] * 1000), about=f"last {name}")


def read_cultures(data: dict) -> Iterator[Claim]:
    for name, row in entries(CULTURES, data["cultures"], CULTURE):
        with reading(CULTURES, name, CULTURE.entry):
            if not all(isinstance(maker, str) for maker in row["makers"]):
                raise TypeError(f"makers must be names, not {row['makers']!r}")
            yield Claim(CULTURES, name, row.get("source", ""), CULTURE, boxes=tuple(map(box_wsen, row["bbox"])),
                        years=(year_of(row["from_ka_bp"] * 1000), year_of(row["to_ka_bp"] * 1000)),
                        about=row["name"], says=tuple(row["makers"]))
    with reading(CULTURES, "biome_prey", BIOME_PREY.entry):
        yield Claim(CULTURES, "biome_prey", data["biome_prey"].get("source", ""), BIOME_PREY)


def read_expansions(data: dict) -> Iterator[Claim]:
    for name, row in entries(EXPANSIONS, data["rows"], EXPANSION):
        with reading(EXPANSIONS, name, EXPANSION.entry):
            if row["kind"] == "historical":
                years = (row["start_year"], row["start_year"])
            else:
                young, old = row["start_bp"]
                years = (year_of(old), year_of(young))
            yield Claim(EXPANSIONS, name, row.get("source", ""), EXPANSION, years=years,
                        boxes=tuple(map(box_swne, row["boxes"])), about=f"the start of {row['family']} here")


def read_written(data: dict) -> Iterator[Claim]:
    for name, row in entries(WRITTEN, data["rows"], LANGUAGE):
        with reading(WRITTEN, name, LANGUAGE.entry):
            wrote = row.get("wrote")
            yield Claim(WRITTEN, name, row.get("source", ""), LANGUAGE, years=(row["from"], row["to"]),
                        boxes=tuple(map(box_swne, row["boxes"])),
                        about=f"the language written in {row['name']}" if wrote else None,
                        says=wrote["language"] if wrote else None)


def time_figures(data: dict) -> Iterator[tuple[str, dict]]:
    """Every time-use number: (entry, figure). A figure with no value claims nothing."""
    yield "daylight_hours", data["daylight_hours"]
    for way, entry in data["ways_of_life"].items():
        for name, figure in entry["figures"].items():
            yield f"{way}.{name}", figure
    for name, figure in data["human_baseline"].items():
        yield f"human_baseline.{name}", figure


def read_time_use(data: dict) -> Iterator[Claim]:
    for name, figure in time_figures(data):
        with reading(TIME_USE, name, TIME_FIGURE.entry):
            if figure.get("value") is not None:
                yield Claim(TIME_USE, name, "; ".join(figure.get("cite") or []), TIME_FIGURE)


def profile_numbers(profile: str, row: dict) -> dict[str, dict]:
    """A demography profile's numbers: entry -> {value, range, sources}."""
    numbers = {f"{profile}.age_structure.{age}": figure for age, figure in row["age_structure"].items()}
    return numbers | {f"{profile}.{metric}": row[metric] for metric in ("e0", "e15", "tfr")}


def read_demography(data: dict) -> Iterator[Claim]:
    with reading(DEMOGRAPHY, "sources", "`sources:` maps each ID to `{citation, url, locator}`"):
        known = data["sources"]
    for profile, row in data["profiles"].items():
        with reading(DEMOGRAPHY, profile, DEMOGRAPHY_NUMBER.entry):
            for name, figure in profile_numbers(profile, row).items():
                yield Claim(DEMOGRAPHY, name, ", ".join(s for s in figure["sources"] if s in known), DEMOGRAPHY_NUMBER)
    for name in ("tail", "early_farmer_window_years"):
        with reading(DEMOGRAPHY, f"sampling.{name}", SAMPLING.entry):
            yield Claim(DEMOGRAPHY, f"sampling.{name}", data["sampling"][name].get("basis", ""), SAMPLING)


def read_bands(data: dict) -> Iterator[Claim]:
    with reading(BANDS, "band", BAND.entry):
        yield Claim(BANDS, "band", data["band"].get("source", ""), BAND)
    for name, row in entries(BANDS, data["species"], SPECIES):
        with reading(BANDS, name, SPECIES.entry):
            yield Claim(BANDS, name, row.get("source", ""), SPECIES, about=f"the number of {name}", says=row["people"],
                        polygons=tuple(tuple((lon, lat) for lon, lat in r["polygon"]) for r in row["ranges"]))


# path -> (its reader, what its top level holds)
FILES = {
    ARRIVALS: (read_arrivals, "the top level has the lists `regions:` and `other_hominins:`"),
    CULTURES: (read_cultures, "the top level has the list `cultures:` and the mapping `biome_prey:`"),
    EXPANSIONS: (read_expansions, "the top level has the list `rows:`"),
    WRITTEN: (read_written, "the top level has the list `rows:`"),
    TIME_USE: (read_time_use, "the top level has `daylight_hours:`, `ways_of_life:` (each with `figures:`) "
                              "and `human_baseline:`"),
    DEMOGRAPHY: (read_demography, "the top level has `research:`, `sources:`, `sampling:` and `profiles:`"),
    BANDS: (read_bands, "the top level has the mapping `band:` and the list `species:`"),
}


def real_files() -> dict[str, str]:
    return {file: (ROOT / file).read_text() for file in FILES}


def read_facts(texts: dict[str, str], land: Land, root: Path = ROOT) -> Facts:
    """The files (path -> text), parsed and read into claims."""
    data, repeated = {}, []
    for file, text in texts.items():
        data[file], twice = load(text, file)
        repeated += [(file, key, line) for key, line in twice]
    claims = []
    for file, (read, top) in FILES.items():
        with reading(file, "top level", top):
            claims += list(read(data[file]))
    return Facts(data, claims, repeated, land, root)
