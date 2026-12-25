"""Anthropology atlas: one record per 5-degree cell x era: real data first, model gap-fill second.

The atlas (anthropology.json.gz, built by footstep-generator/anthropology/build.py) holds
per-cell numbers from HYDE 3.5, decoded D-PLACE societies and Seshat snapshots. This module loads it and
looks a place and year up. The record's shape is atlas_record.py, the rules that fill it atlas_measured.py
and atlas_modelled.py, and the model's part gapfill.py. Standard library only.
"""
from __future__ import annotations

import gzip
import json
from pathlib import Path

import atlas_modelled
from atlas_measured import measured_record
from atlas_record import TEOW, cell_of, era_of, is_modelled


class Atlas:
    def __init__(self, data: dict):
        self.data = data
        self.version = data["version"]
        self.sources = data["sources"]
        self.cells = data["cells"]
        self.societies = data["societies"]
        self.deep = data.get("deep")  # absent in an atlas built before the deep past was added

    @classmethod
    def load(cls, path: str | Path) -> "Atlas":
        with gzip.open(path, "rt") as f:
            return cls(json.load(f))

    def record(self, lat: float, lon: float, year: int) -> dict | None:
        """The real-data record, or None when the cell has no land in that era."""
        key, era = cell_of(lat, lon), era_of(year)
        if is_modelled(era):
            return atlas_modelled.modelled_record(self.deep, key, era, self.version)
        cell = self.cells.get(key)
        if cell is None:
            return None
        return measured_record(cell, self.societies, key, era, self.version)

    def environment(self, record: dict) -> tuple[str | None, float | None, float | None]:
        """(biome name, annual mean C, annual rain mm) of a record, None where unknown. Modelled years
        have Krapp's biome and Beyer's climate for the era; HYDE years only the present-day TEOW biome."""
        era = record["era"]["start"]
        if is_modelled(era):
            return atlas_modelled.environment(self.deep, record["cell"]["key"], era)
        climate = record["fields"]["climate"]
        return (climate["value"] if climate["source"] == TEOW else None), None, None
