"""The read-only data the API answers from, loaded once from the files beside this one (or the paths in the
environment)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

import analogs
import grounding
from atlas import Atlas


@dataclass(frozen=True)
class Library:
    atlas: Atlas
    ethnography: dict  # D-PLACE societies (analogs.py)
    time_use: dict     # measured hours per day (grounding.py)


def load() -> Library:
    atlas_path = os.environ.get("ANTHROPOLOGY_ATLAS", str(Path(__file__).with_name("anthropology.json.gz")))
    return Library(
        atlas=Atlas.load(atlas_path),
        ethnography=analogs.load(Path(os.environ.get("ETHNOGRAPHY_EXPORT", analogs.OUT))),
        time_use=grounding.load_time_use(Path(os.environ.get("TIME_USE", grounding.TIME_USE_PATH))),
    )
