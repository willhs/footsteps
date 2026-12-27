#!/usr/bin/env python3
"""Every claim in the hand-written fact files has a source, dates that make sense, a place that exists, and no other
entry saying something else about the same people and time.

    poetry run python footstep-generator/claims_check.py

Each file is read into `Claim`s, and each rule is written once, over claims. What the check found on the day it was
written is recorded per rule in claims_baseline.json; it fails only when a rule finds more than that. A finding is fixed
in the fact file, never by adding it to the baseline. A source is never written from memory.

Owned elsewhere and not repeated here: how each source was verified (tests/test_anthropology_deep.py,
languages_expansions.py, tests/test_time_use_sources.py), and the basis of each model number in arrivals.yaml, including
its habitat rules (tests/test_prehistory_sources.py).
"""
from __future__ import annotations

import json
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from functools import lru_cache
from itertools import combinations
from pathlib import Path

import numpy as np
import yaml
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
for folder in (HERE, HERE / "anthropology", ROOT / "deploy" / "budgie" / "api"):
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))

import deep  # noqa: E402  which arrival-table region a point is in
import site_terrain  # noqa: E402
from input_errors import InputError, message  # noqa: E402

ARRIVALS = "footstep-generator/prehistory/arrivals.yaml"
CULTURES = "footstep-generator/anthropology/deep_past.yaml"
EXPANSIONS = "footstep-generator/anthropology/languages_expansions.yaml"
WRITTEN = "footstep-generator/anthropology/written_languages.yaml"
TIME_USE = "footstep-generator/anthropology/time_use.yaml"
DEMOGRAPHY = "footstep-generator/anthropology/demography.yaml"
BANDS = "footstep-generator/other_humans/bands.yaml"
BASELINE = HERE / "claims_baseline.json"
TERRAIN = ROOT / "footsteps-web" / "public" / "sites" / "site_terrain.webp"

BP_ZERO = 1950            # "before present" counts from here, as every file that uses it says
OLDEST_YEAR = -500_000    # our bound, well before the oldest entry: an older date is a slip of units
LATEST_YEAR = 2025        # the last year on the map
LOWEST_SEA_M = 130        # about how far the sea stood below today's at the last glacial maximum
SAPIENS = "H. sapiens"
HOMININ_IDS = {"Neanderthals": "neanderthals", "Denisovans": "denisovans"}  # deep_past makers -> arrivals ids

Box = tuple[float, float, float, float]  # west, south, east, north: the one order inside this check


@dataclass(frozen=True)
class Claim:
    file: str
    entry: str
    source: str                             # what backs it, as the file says it; "" or "none..." is nothing
    years: tuple[float, float] | None = None  # (first, last) CE; None when the file gives the claim no dates
    best: float | None = None               # a central date, which must lie within `years`
    boxes: tuple[Box, ...] = ()
    polygons: tuple[tuple[tuple[float, float], ...], ...] = ()
    about: str | None = None                # whom and what it speaks of: claims with the same `about` must agree
    says: object = None                     # what it says of them; None: the dates themselves are the claim

    def __post_init__(self):
        """Refuse a field of the wrong type here, where the reader still knows the entry, not later inside a rule."""
        if self.source is None:  # `source:` with nothing after it is a claim with no source
            object.__setattr__(self, "source", "")
        if not isinstance(self.source, str):
            raise TypeError(f"the source must be text, not {self.source!r}")
        numbers = [*(self.years or ()), *([] if self.best is None else [self.best])]
        numbers += [n for box in self.boxes for n in box]
        numbers += [n for polygon in self.polygons for point in polygon for n in point]
        for n in numbers:
            if not isinstance(n, (int, float)):
                raise TypeError(f"{n!r} is not a number (write years and coordinates without quotes)")


@dataclass(frozen=True)
class Finding:
    rule: str   # no-source | dates | place | reference | contradiction
    file: str
    entry: str
    problem: str
    fix: str

    @property
    def key(self) -> str:
        return f"{self.file} | {self.entry}"

    def __str__(self) -> str:
        return message(self.file, self.entry, self.problem, self.fix)


# --- read -----------------------------------------------------------------------------------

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


def load(text: str, file: str) -> tuple[dict, list[Finding]]:
    loader = _Loader(text)
    try:
        data = loader.get_single_data()
    except yaml.YAMLError as error:
        raise InputError(file, "YAML", " ".join(str(error).split()), "correct the YAML at the line named") from error
    finally:
        loader.dispose()
    return data, [Finding("contradiction", file, f"line {line}, key {key!r}", "the key is already set in this entry",
                          "keep one of the two: the loader silently uses the last") for key, line in loader.repeated]


@contextmanager
def reading(file: str, entry: str) -> Iterator[None]:
    """Turn a missing or misshapen field into a message naming the entry, not a traceback."""
    fix = "make it look like its neighbours (the rules are in the file's header)"
    try:
        yield
    except InputError:  # already names its entry
        raise
    except KeyError as error:
        raise InputError(file, entry, f"field {error} is missing", fix) from error
    except (TypeError, ValueError, AttributeError) as error:
        raise InputError(file, entry, f"a field has the wrong shape ({error})", fix) from error


def entries(file: str, rows: list) -> Iterator[tuple[str, dict]]:
    """(id, row) for each row. Read its fields inside `reading(file, id)`: this cannot catch what the caller raises."""
    for i, row in enumerate(rows):
        with reading(file, f"entry {i + 1}"):
            name = row["id"]
            if not isinstance(name, str):
                raise TypeError(f"id must be text, not {name!r}")
        yield name, row


def year_of(years_bp: float) -> float:
    return BP_ZERO - years_bp


def box_wsen(box: list) -> Box:
    west, south, east, north = box
    return west, south, east, north


def box_swne(box: list) -> Box:
    south, west, north, east = box
    return west, south, east, north


def read_arrivals(data: dict) -> Iterator[Claim]:
    with reading(ARRIVALS, "regions"):
        if not data["regions"]:  # check_makers looks every toolkit's ground up in this table
            raise ValueError("the list is empty")
    for name, row in entries(ARRIVALS, data["regions"]):
        with reading(ARRIVALS, name):
            dates = row["arrival_ka_bp"]
            yield Claim(ARRIVALS, name, row.get("source", ""), boxes=(box_wsen(row["bbox"]),),
                        years=(year_of(dates["early"] * 1000), year_of(dates["late"] * 1000)),
                        best=year_of(dates["central"] * 1000))
    for name, row in entries(ARRIVALS, data["other_hominins"]):
        with reading(ARRIVALS, name):
            dates = row["last_ka_bp"]
            yield Claim(ARRIVALS, name, row.get("source", ""), boxes=(box_wsen(row["bbox"]),),
                        years=(year_of(dates["early"] * 1000), year_of(dates["late"] * 1000)),
                        best=year_of(dates["central"] * 1000), about=f"last {name}")


def read_cultures(data: dict) -> Iterator[Claim]:
    for name, row in entries(CULTURES, data["cultures"]):
        with reading(CULTURES, name):
            if not all(isinstance(maker, str) for maker in row["makers"]):
                raise TypeError(f"makers must be names, not {row['makers']!r}")
            yield Claim(CULTURES, name, row.get("source", ""), boxes=tuple(map(box_wsen, row["bbox"])),
                        years=(year_of(row["from_ka_bp"] * 1000), year_of(row["to_ka_bp"] * 1000)),
                        about=row["name"], says=tuple(row["makers"]))
    with reading(CULTURES, "biome_prey"):
        yield Claim(CULTURES, "biome_prey", data["biome_prey"].get("source", ""))


def read_expansions(data: dict) -> Iterator[Claim]:
    for name, row in entries(EXPANSIONS, data["rows"]):
        with reading(EXPANSIONS, name):
            if row["kind"] == "historical":
                years = (row["start_year"], row["start_year"])
            else:
                young, old = row["start_bp"]
                years = (year_of(old), year_of(young))
            yield Claim(EXPANSIONS, name, row.get("source", ""), years=years, boxes=tuple(map(box_swne, row["boxes"])),
                        about=f"the start of {row['family']} here")


def read_written(data: dict) -> Iterator[Claim]:
    for name, row in entries(WRITTEN, data["rows"]):
        with reading(WRITTEN, name):
            wrote = row.get("wrote")
            yield Claim(WRITTEN, name, row.get("source", ""), years=(row["from"], row["to"]),
                        boxes=tuple(map(box_swne, row["boxes"])),
                        about=f"the language written in {row['name']}" if wrote else None,
                        says=wrote["language"] if wrote else None)


def figures(data: dict) -> Iterator[tuple[str, dict]]:
    """Every time-use number: (entry, figure). A figure with no value claims nothing."""
    yield "daylight_hours", data["daylight_hours"]
    for way, entry in data["ways_of_life"].items():
        for name, figure in entry["figures"].items():
            yield f"{way}.{name}", figure
    for name, figure in data["human_baseline"].items():
        yield f"human_baseline.{name}", figure


def read_time_use(data: dict) -> Iterator[Claim]:
    for name, figure in figures(data):
        with reading(TIME_USE, name):
            if figure.get("value") is not None:
                yield Claim(TIME_USE, name, "; ".join(figure.get("cite") or []))


def read_demography(data: dict) -> Iterator[Claim]:
    with reading(DEMOGRAPHY, "sources"):
        known = data["sources"]
    for profile, row in data["profiles"].items():
        with reading(DEMOGRAPHY, profile):
            numbers = {f"age_structure.{age}": figure for age, figure in row["age_structure"].items()}
            numbers |= {metric: row[metric] for metric in ("e0", "e15", "tfr")}
            for name, figure in numbers.items():
                yield Claim(DEMOGRAPHY, f"{profile}.{name}", ", ".join(s for s in figure["sources"] if s in known))
    for name in ("tail", "early_farmer_window_years"):
        with reading(DEMOGRAPHY, f"sampling.{name}"):
            yield Claim(DEMOGRAPHY, f"sampling.{name}", data["sampling"][name].get("basis", ""))


def read_bands(data: dict) -> Iterator[Claim]:
    with reading(BANDS, "band"):
        yield Claim(BANDS, "band", data["band"].get("source", ""))
    for name, row in entries(BANDS, data["species"]):
        with reading(BANDS, name):
            yield Claim(BANDS, name, row.get("source", ""), about=f"the number of {name}", says=row["people"],
                        polygons=tuple(tuple((lon, lat) for lon, lat in r["polygon"]) for r in row["ranges"]))


READERS = {ARRIVALS: read_arrivals, CULTURES: read_cultures, EXPANSIONS: read_expansions, WRITTEN: read_written,
           TIME_USE: read_time_use, DEMOGRAPHY: read_demography, BANDS: read_bands}


# --- rules over any claim -------------------------------------------------------------------

def check_source(claim: Claim) -> Iterator[Finding]:
    said = claim.source.strip()
    if not said or said.lower().startswith("none"):
        yield Finding("no-source", claim.file, claim.entry, f"no source ({said!r})" if said else "no source",
                      "name the paper or dataset this was read in, or cut the claim; do not write one from memory")


def check_dates(claim: Claim) -> Iterator[Finding]:
    if claim.years is None:
        return
    first, last = claim.years
    problem = None
    if first > last:
        problem = f"it ends ({last:g}) before it starts ({first:g})"
    elif first < OLDEST_YEAR or last > LATEST_YEAR:
        problem = f"years {first:g} to {last:g} are outside {OLDEST_YEAR} to {LATEST_YEAR}"
    elif claim.best is not None and not first <= claim.best <= last:
        problem = f"the central year {claim.best:g} is outside {first:g} to {last:g}"
    if problem:
        yield Finding("dates", claim.file, claim.entry, problem,
                      "correct the dates from the source (negative is BCE; ka BP counts back from 1950)")


class Land:
    """Is there ground in a place? Today's, plus the shelf the lowest sea left dry (the terrain the site ranking reads)."""

    def __init__(self, path: Path = TERRAIN):
        depth, sea_share, _, _ = site_terrain.decode(path)
        self.land = (depth <= LOWEST_SEA_M) | (sea_share < 0.5)
        self.h, self.w = self.land.shape

    def xy(self, lon: float, lat: float) -> tuple[float, float]:
        return (lon + 180) / 360 * self.w, (90 - lat) / 180 * self.h

    def in_box(self, box: Box) -> bool:
        west, south, east, north = box
        (left, top), (right, bottom) = self.xy(west, north), self.xy(east, south)
        return bool(self.land[int(top):int(np.ceil(bottom)), int(left):int(np.ceil(right))].any())

    def in_polygon(self, polygon: tuple) -> bool:
        points = [self.xy(lon, lat) for lon, lat in polygon]
        xs, ys = zip(*points)
        left, top = int(min(xs)), int(min(ys))
        ground = self.land[top:int(max(ys)) + 1, left:int(max(xs)) + 1]  # only the polygon's own extent is drawn
        mask = Image.new("1", (ground.shape[1], ground.shape[0]))
        ImageDraw.Draw(mask).polygon([(x - left, y - top) for x, y in points], fill=1)
        return bool((np.asarray(mask) & ground).any())


def on_globe(lon: float, lat: float) -> bool:
    return -180 <= lon <= 180 and -90 <= lat <= 90


def check_place(claim: Claim, land: Land) -> Iterator[Finding]:
    fix = "correct the coordinates (boxes: deep_past and arrivals are [west, south, east, north], the language files " \
          "[south, west, north, east]; polygons are [lon, lat])"
    for box in claim.boxes:
        west, south, east, north = box
        if not (on_globe(west, south) and on_globe(east, north) and west < east and south < north):
            yield Finding("place", claim.file, claim.entry, f"box W{west} S{south} E{east} N{north} is empty or off the globe", fix)
        elif not land.in_box(box):
            yield Finding("place", claim.file, claim.entry, f"box W{west} S{south} E{east} N{north} holds no land", fix)
    for polygon in claim.polygons:
        if len(polygon) < 3 or not all(on_globe(*point) for point in polygon):
            yield Finding("place", claim.file, claim.entry, "a polygon has under three points or one off the globe", fix)
        elif not land.in_polygon(polygon):
            yield Finding("place", claim.file, claim.entry, "a polygon holds no land", fix)


def boxes_overlap(a: Box, b: Box) -> bool:
    """Sharing ground, not just an edge."""
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def check_agreement(claims: list[Claim]) -> Iterator[Finding]:
    """Entry ids name one entry each, and claims about the same people agree where their places and times meet."""
    seen: set[tuple[str, str]] = set()
    for claim in claims:
        if (claim.file, claim.entry) in seen:
            yield Finding("contradiction", claim.file, claim.entry, "two entries have this id", "merge them or rename one")
        seen.add((claim.file, claim.entry))
    for a, b in combinations((c for c in claims if c.about), 2):
        if (a.file, a.about) != (b.file, b.about):
            continue
        if a.boxes and b.boxes and not any(boxes_overlap(x, y) for x in a.boxes for y in b.boxes):
            continue
        if a.years is None or b.years is None:
            meet = True
        else:
            meet = a.years[0] <= b.years[1] and b.years[0] <= a.years[1]
        if a.says is None:  # the dates are the claim; a wider or narrower area is another movement (a second wave)
            if not meet and set(a.boxes) == set(b.boxes):
                yield Finding("contradiction", a.file, f"{a.entry} and {b.entry}",
                              f"two different dates for {a.about}, for the same area", "keep one date, or separate the boxes")
        elif meet and a.says != b.says:
            yield Finding("contradiction", a.file, f"{a.entry} and {b.entry}",
                          f"{a.about}: {a.says!r} and {b.says!r} for the same ground and time",
                          "keep one, or separate their boxes or dates")


def check_regions(arrivals: dict) -> Iterator[Finding]:
    """Arrival regions may overlap (the first box wins), but two with exactly the same box must give it the same dates."""
    seen: dict[Box, tuple[str, dict]] = {}
    for name, row in entries(ARRIVALS, arrivals["regions"]):
        other, dates = seen.setdefault(box_wsen(row["bbox"]), (name, row["arrival_ka_bp"]))
        if dates != row["arrival_ka_bp"]:
            yield Finding("contradiction", ARRIVALS, f"{other} and {name}",
                          f"two different arrival dates for the same box ({dates} and {row['arrival_ka_bp']})",
                          "keep one region, or separate the boxes")


# --- rules across files ---------------------------------------------------------------------

def check_makers(cultures: dict, arrivals: dict) -> Iterator[Finding]:
    """A toolkit cannot start before its only makers arrived, or outlast them."""
    region_at = lru_cache(maxsize=None)(deep.region_index(arrivals["regions"]))  # the toolkits' boxes overlap
    last = {h["id"]: h["last_ka_bp"]["late"] for h in arrivals["other_hominins"]}
    for name, row in entries(CULTURES, cultures["cultures"]):
        if row["makers"] == [SAPIENS]:
            points = [(lat, lon) for west, south, east, north in row["bbox"]
                      for lat in np.arange(south + 0.5, north, 1.0) for lon in np.arange(west + 0.5, east, 1.0)]
            earliest = max((arrivals["regions"][region_at(lat, lon)]["arrival_ka_bp"]["early"] for lat, lon in points),
                           default=None)
            if earliest is not None and row["from_ka_bp"] > earliest:
                yield Finding("contradiction", CULTURES, name,
                              f"starts {row['from_ka_bp']} ka BP, but arrivals.yaml has no {SAPIENS} anywhere in its "
                              f"boxes before {earliest} ka BP", "correct from_ka_bp here or the region's `early` date there")
        elif len(row["makers"]) == 1:
            gone = last.get(HOMININ_IDS.get(row["makers"][0], ""))
            if gone is not None and row["to_ka_bp"] < gone:
                yield Finding("contradiction", CULTURES, name,
                              f"lasts to {row['to_ka_bp']} ka BP, but arrivals.yaml has the last {row['makers'][0]} "
                              f"no later than {gone} ka BP", "correct to_ka_bp here or last_ka_bp there")


def check_bands(bands: dict, arrivals: dict) -> Iterator[Finding]:
    """A kind of human drawn as bands is one the arrival table knows, living where that table puts it."""
    where = {h["id"]: box_wsen(h["bbox"]) for h in arrivals["other_hominins"]}
    for name, row in entries(BANDS, bands["species"]):
        if name not in where:
            yield Finding("reference", BANDS, name, f"not in other_hominins of {ARRIVALS}",
                          "add its last date and box there, or use the id that file uses")
            continue
        for i, spread in enumerate(row["ranges"]):
            if not spread["polygon"]:  # check_place has reported it
                continue
            lons, lats = zip(*spread["polygon"])
            if not boxes_overlap((min(lons), min(lats), max(lons), max(lats)), where[name]):
                yield Finding("contradiction", BANDS, f"{name}, range {i + 1}",
                              "it lies wholly outside the box arrivals.yaml gives this kind", "correct the polygon or that box")


def check_demography(data: dict, root: Path = ROOT) -> Iterator[Finding]:
    """Source ids and documents a number points at exist, and each central value lies in its own range."""
    with reading(DEMOGRAPHY, "sources"):
        known = data["sources"]
        sources = list(known.items())
    for name, source in sources:
        with reading(DEMOGRAPHY, f"sources.{name}"):
            url = source["url"]
            if url.startswith("docs/") and not (root / url).exists():
                yield Finding("reference", DEMOGRAPHY, f"sources.{name}", f"{url} is not in the repository", "correct the path")
    with reading(DEMOGRAPHY, "research"):
        if not (root / data["research"]).exists():
            yield Finding("reference", DEMOGRAPHY, "research", f"{data['research']} is not in the repository", "correct the path")
    for profile, row in data["profiles"].items():
        numbers = {f"age_structure.{age}": figure for age, figure in row["age_structure"].items()}
        numbers |= {metric: row[metric] for metric in ("e0", "e15", "tfr")}
        for name, figure in numbers.items():
            entry = f"{profile}.{name}"
            with reading(DEMOGRAPHY, entry):
                for missing in sorted(set(figure["sources"]) - set(known)):
                    yield Finding("reference", DEMOGRAPHY, entry, f"source id {missing!r} is not under `sources`",
                                  "add the source there or correct the id")
                low, high = figure["range"]
                if not low <= figure["value"] <= high:
                    yield Finding("contradiction", DEMOGRAPHY, entry, f"value {figure['value']} is outside its range {low}-{high}",
                                  "correct the value or the range from the source")


# --- run ------------------------------------------------------------------------------------

def findings(texts: dict[str, str], land: Land, root: Path = ROOT) -> tuple[list[Claim], list[Finding]]:
    """Every claim in the files (path -> text), and everything wrong with them."""
    data, found = {}, []
    for file, text in texts.items():
        data[file], repeated = load(text, file)
        found += repeated
    claims = []
    for file, read in READERS.items():
        with reading(file, "top level"):
            claims += list(read(data[file]))
    for claim in claims:
        found += [*check_source(claim), *check_dates(claim), *check_place(claim, land)]
    found += check_agreement(claims)
    found += check_regions(data[ARRIVALS])
    found += check_makers(data[CULTURES], data[ARRIVALS])
    found += check_bands(data[BANDS], data[ARRIVALS])
    found += check_demography(data[DEMOGRAPHY], root)
    return claims, found


def grown(found: list[Finding], recorded: dict[str, list[str]]) -> list[Finding]:
    """The findings to fail on: for each rule that now finds more than was recorded, those not in the record."""
    out = []
    for rule in sorted({f.rule for f in found}):
        now, before = [f for f in found if f.rule == rule], recorded.get(rule, [])
        if len(now) > len(before):
            out += [f for f in now if f.key not in before] or now  # the same entry, wrong twice over
    return out


def real_files() -> dict[str, str]:
    return {file: (ROOT / file).read_text() for file in READERS}


def main() -> int:
    claims, found = findings(real_files(), Land())
    recorded = json.loads(BASELINE.read_text())
    print(f"{len(claims)} claims in {len(READERS)} files; {len(found)} findings")
    for rule in sorted({f.rule for f in found} | set(recorded)):
        now = sum(f.rule == rule for f in found)
        print(f"  {rule}: {now} (recorded {len(recorded.get(rule, []))})")
    for finding in found:
        print(f"[{finding.rule}] {finding}")
    new = grown(found, recorded)
    if new:
        print(f"\nFAILED: {len(new)} new, over what {BASELINE.name} records:", file=sys.stderr)
        for finding in new:
            print(f"  [{finding.rule}] {finding}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
