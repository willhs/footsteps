"""What the build's inputs must be. Every refusal of an input is here, so each rule has one place and one message."""
from __future__ import annotations

import re
from collections.abc import Iterable
from pathlib import Path
from typing import TypeVar

from input_errors import InputError, message

T = TypeVar("T")
BUILD = "footstep-generator/anthropology/build.py"
REFETCH = f"delete the file and run `poetry run python {BUILD} fetch`; if it is still so, the dataset's layout changed: update atlas_build/"


def one_member(zip_name: str, members: list[str], suffix: str) -> str:
    """The single file in a zip that ends in `suffix`."""
    found = [name for name in members if name.endswith(suffix)]
    if len(found) != 1:
        raise InputError(zip_name, suffix, f"expected one such file in the zip, found {found}", REFETCH)
    return found[0]


def in_workbook(value: T | None, path: Path, entry: str, problem: str) -> T:
    """A part the Seshat workbook must have."""
    if value is None or value == "":
        raise InputError(str(path), entry, problem, REFETCH)
    return value


def image_year(name: str) -> int:
    dated = re.search(r"_(-?\d+)\.", name)
    if not dated:
        raise InputError("population/land-use image", name, "no year in the name", "ask for humans_{year}.webp or landuse_{year}.png")
    return int(dated.group(1))


def missing_image(name: str, folders: Iterable[Path]) -> FileNotFoundError:
    return FileNotFoundError(message(
        " or ".join(str(folder) for folder in folders), name, "no such image here",
        "run footstep-generator/grid_image.py, or pass --base https://footsteps.willhs.me to read what the site serves"))


def no_cell_gone(had: Iterable[str], has: Iterable[str]) -> None:
    """A refresh keeps each cell's analogues and Seshat sites, so it cannot drop one."""
    if gone := set(had) - set(has):
        raise SystemExit(message(
            "deploy/budgie/api/anthropology.json.gz", f"cells {sorted(gone)[:3]} ({len(gone)} in all)",
            "land cells gone from the images", f"rebuild the whole atlas (`poetry run python {BUILD}`)"))
