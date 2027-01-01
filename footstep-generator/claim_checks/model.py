"""What the checks work on: claims, the facts they come from, and what a check says is wrong."""
from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING

from input_errors import InputError, message

if TYPE_CHECKING:
    from claim_checks.place import Land

Box = tuple[float, float, float, float]  # west, south, east, north: the one order inside this check


@dataclass(frozen=True)
class Form:
    """How one kind of claim is written in its file, in the words a fix is given in."""
    entry: str               # a valid entry, field by field
    key: str                 # the field that backs it
    source: str              # what to write there
    dates: str | None = None
    place: str | None = None
    says: str | None = None  # the field that entries about the same people must agree on


@dataclass(frozen=True)
class Claim:
    file: str
    entry: str
    source: str                             # what backs it, as the file says it; "" or "none..." is nothing
    form: Form
    years: tuple[float, float] | None = None  # (first, last) CE; None when the file gives the claim no dates
    best: float | None = None               # a central date, which must lie within `years`
    boxes: tuple[Box, ...] = ()
    polygons: tuple[tuple[tuple[float, float], ...], ...] = ()
    about: str | None = None                # whom and what it speaks of: claims with the same `about` must agree
    says: object = None                     # what it says of them; None: the dates themselves are the claim

    def __post_init__(self):
        """Refuse a field of the wrong type here, where the reader still knows the entry, not later inside a check."""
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
class Facts:
    """The fact files, read once: what every check looks at."""
    data: dict[str, dict]                  # path -> the parsed file
    claims: list[Claim]
    repeated: list[tuple[str, str, int]]   # (path, key, line) for each key written twice in one mapping
    land: Land
    root: Path                             # where the documents a fact file points at are looked for


@dataclass(frozen=True)
class Fault:
    """One thing a check found wrong."""
    file: str
    entry: str
    problem: str  # what is wrong or missing
    fix: str      # what a valid fix looks like


@dataclass(frozen=True)
class Finding:
    """A fault, under the rule its check counts towards."""
    rule: str     # no-source | dates | place | reference | contradiction
    file: str
    entry: str
    problem: str
    fix: str

    @property
    def key(self) -> str:
        return f"{self.file} | {self.entry}"

    def __str__(self) -> str:
        return message(self.file, self.entry, self.problem, self.fix)


@dataclass(frozen=True)
class Check:
    name: str     # its module here, and its tests: tests/test_claim_<name>.py
    rule: str     # what claims_baseline.json counts it under
    purpose: str  # in plain English
    find: Callable[[Facts], Iterable[Fault]]


@contextmanager
def reading(file: str, entry: str, like: str) -> Iterator[None]:
    """Turn a missing or misshapen field into a message naming the entry and what it should look like, not a traceback."""
    fix = f"make it look like its neighbours (the rules are in the file's header): {like}"
    try:
        yield
    except InputError:  # already names its entry
        raise
    except KeyError as error:
        raise InputError(file, entry, f"field {error} is missing", fix) from error
    except (TypeError, ValueError, AttributeError) as error:
        raise InputError(file, entry, f"a field has the wrong shape ({error})", fix) from error


def entries(file: str, rows: list, form: Form) -> Iterator[tuple[str, dict]]:
    """(id, row) for each row. Read its fields inside `reading(file, id, ...)`: this cannot catch what the caller raises."""
    for i, row in enumerate(rows):
        with reading(file, f"entry {i + 1}", form.entry):
            name = row["id"]
            if not isinstance(name, str):
                raise TypeError(f"id must be text, not {name!r}")
        yield name, row


def box_wsen(box: list) -> Box:
    west, south, east, north = box
    return west, south, east, north


def box_swne(box: list) -> Box:
    south, west, north, east = box
    return west, south, east, north


def boxes_overlap(a: Box, b: Box) -> bool:
    """Sharing ground, not just an edge."""
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
