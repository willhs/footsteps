"""Choosing what to answer a checked request with: the cache first, then (with a key and budget) the model
once, saved before it is served. Nothing here knows about HTTP."""
from __future__ import annotations

import sqlite3

import budget
import day_prompt
import gapfill
import openrouter
import store
from atlas_record import LAST_YEAR
from library import Library
from page_requests import Day, Place


class Capped(Exception):
    """A spend cap refused a new model call; the message says which."""


class ModelFailed(Exception):
    """The model gave no usable day; the details are in the log."""


def cached_record(library: Library, con: sqlite3.Connection, lat: float, lon: float, year: int) -> dict | None:
    """The real-data record merged with any cached model gap-fill; None off land or past the atlas's years."""
    record = library.atlas.record(lat, lon, year) if year <= LAST_YEAR else None
    if record is None:
        return None
    hit = store.cached_fill(con, gapfill.cache_key(record))
    return gapfill.merge(record, hit[0] if hit else None)


def day(library: Library, con: sqlite3.Connection, asked: Day, ip: str) -> dict:
    """The day for a request. Raises Capped or ModelFailed."""
    record = cached_record(library, con, asked.lat, asked.lon, asked.year)
    key = day_prompt.cache_key(asked, record)
    if hit := store.cached_day(con, key):
        body, model = hit
        return {**body, "model": model, "cached": True}

    if not openrouter.live():
        return {**day_prompt.placeholder(asked), "model": "demo", "cached": False}

    if refused := budget.reserve_generation(con, ip, "day"):
        raise Capped(refused)

    try:
        body, model = openrouter.call_model(day_prompt.system_prompt(asked),
                                            day_prompt.prompt(asked, record, library),
                                            day_prompt.SCHEMA, day_prompt.SCHEMA_NAME)
    except Exception as e:  # keep the reason short; details go to the log
        print("generate failed:", repr(e), flush=True)
        raise ModelFailed from e
    store.save_day(con, key, body, model)
    return {**body, "model": model, "cached": False}


def _filled_record(con: sqlite3.Connection, record: dict, ip: str, fill: bool) -> dict:
    """The record with its gaps filled where that is allowed, and `gapfill` saying what happened."""
    key = gapfill.cache_key(record)
    if hit := store.cached_fill(con, key):
        answer, model = hit
        return {**gapfill.merge(record, answer), "gapfill": "cached", "gapfill_model": model}
    if not gapfill.needed(record):
        return {**record, "gapfill": "none-needed"}
    if not fill:
        return {**record, "gapfill": "skipped"}
    if not openrouter.live():
        return {**record, "gapfill": "off", "gapfill_note": "No model key on this server; unknown fields stay empty."}
    if refused := budget.reserve_generation(con, ip, "gapfill"):
        return {**record, "gapfill": "capped", "gapfill_note": refused}
    try:
        answer, model = openrouter.call_model(gapfill.SYSTEM, gapfill.prompt(record), gapfill.SCHEMA,
                                              gapfill.SCHEMA_NAME)
    except Exception as e:
        print("gapfill failed:", repr(e), flush=True)
        return {**record, "gapfill": "failed", "gapfill_note": "The model could not fill the gaps right now."}
    store.save_fill(con, key, answer, model)
    return {**gapfill.merge(record, answer), "gapfill": "generated", "gapfill_model": model}


def anthropology(library: Library, con: sqlite3.Connection, place: Place, ip: str) -> dict | None:
    """The record for a cell x era with its sources, gap-filled once (cached) when a key and budget allow; None
    where there is no land. `place.fill` False never calls the model: for lookups made as the visitor moves about
    (portraits, the hover card)."""
    record = library.atlas.record(place.lat, place.lon, place.year)
    if record is None:
        return None
    return {**_filled_record(con, record, ip, place.fill), "sources": library.atlas.sources}
