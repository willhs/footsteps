"""Where a number comes from, declared beside the number.

    COLD: Annotated[float, Guess("no threshold found in the literature")] = -35.0

The value stays a plain number. A basis is one of two kinds, so "nobody said" is not an option:

    Source  a paper, a dataset, or a convention (a unit, a grid someone else chose). Say so if it was not read first-hand.
    Guess   our own choice. Say why this value, and name the paper that inspired it if one did.

tests/test_prehistory_sources.py fails when a number in prehistory_population.py or prehistory/arrivals.yaml has neither.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class _Basis:
    text: str

    def __post_init__(self) -> None:
        if not self.text.strip():
            raise ValueError(f"{type(self).__name__} needs a sentence")


class Source(_Basis):
    """Published, measured, or a convention others set."""


class Guess(_Basis):
    """Our own choice."""
