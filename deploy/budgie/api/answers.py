"""Choosing what to answer a checked request with. Every paid answer takes one path: the stored one first; else
(with a key) join the call already being made for it, or count one against the caps, call the model, check the answer
is whole, keep it and serve it. Nothing here knows about HTTP.
"""
from __future__ import annotations

import sqlite3
import threading
from concurrent.futures import Future
from dataclasses import dataclass, replace
from typing import Callable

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
    """The model gave no usable answer; the details are in the log."""


@dataclass(frozen=True)
class Question:
    """One thing the model may be asked."""
    kind: budget.Kind  # the caps a call counts against, and the table its answer is kept in
    key: str           # what the answer is kept under: equal keys would have asked the same thing
    system: str
    prompt: Callable[[], str]  # the user message, built only if the model is to be called
    schema: dict
    schema_name: str
    usable: Callable[[object], bool]  # a whole answer; nothing else is stored or served


@dataclass(frozen=True)
class Answer:
    body: dict
    model: str
    cached: bool  # False only for the request that paid for it


# Calls being made now, by (kind, key): each done when its answer, or the reason there is none, is in.
_flights: dict[tuple[str, str], Future] = {}
_flights_lock = threading.Lock()


def _stored(con: sqlite3.Connection, asked: Question) -> Answer | None:
    hit = store.read(con, asked.kind, asked.key)
    return Answer(hit[0], hit[1], cached=True) if hit and asked.usable(hit[0]) else None


def _paid_for(con: sqlite3.Connection, asked: Question, ip: str) -> Answer:
    """One counted call to the model. Raises Capped or ModelFailed."""
    prompt = asked.prompt()
    if refused := budget.reserve_generation(con, ip, asked.kind):
        raise Capped(refused)
    try:
        body, model = openrouter.call_model(asked.system, prompt, asked.schema, asked.schema_name)
        if not asked.usable(body):
            raise ValueError(f"not a whole answer: {body!r:.200}")
    except Exception as e:  # keep the reason short; details go to the log
        print(f"{asked.kind} failed:", repr(e), flush=True)
        raise ModelFailed from e
    try:
        store.save(con, asked.kind, asked.key, body, model)
    except sqlite3.Error as e:  # paid for and whole, so serve it; asking again counts against the caps
        print(f"{asked.kind} not saved:", repr(e), flush=True)
    return Answer(body, model, cached=False)


def _new_answer(con: sqlite3.Connection, asked: Question, ip: str) -> Answer:
    """An answer to a question with none stored: one call however many ask at once. The first to arrive makes it; the
    rest wait and get what it got, the answer or the failure. A cap that refused the first may be that visitor's own,
    so the next then tries under theirs."""
    slot = (asked.kind, asked.key)
    while True:
        with _flights_lock:
            flight = _flights.get(slot)
            if flight is None:
                mine = _flights[slot] = Future()
                break
        if not isinstance(flight.exception(), Capped):  # waits; the call is bounded by limits.MODEL_TIMEOUT_S
            return replace(flight.result(), cached=True)
    try:
        answer = _stored(con, asked) or _paid_for(con, asked, ip)  # it may have landed since we looked
    except BaseException as e:
        with _flights_lock:
            del _flights[slot]
        mine.set_exception(e)
        raise
    with _flights_lock:
        del _flights[slot]
    mine.set_result(answer)
    return answer


def _day_question(library: Library, asked: Day, record: dict | None) -> Question:
    return Question("day", day_prompt.cache_key(asked, record), day_prompt.system_prompt(asked),
                    lambda: day_prompt.prompt(asked, record, library), day_prompt.SCHEMA, day_prompt.SCHEMA_NAME,
                    day_prompt.usable)


def _fill_question(record: dict) -> Question:
    return Question("gapfill", gapfill.cache_key(record), gapfill.SYSTEM, lambda: gapfill.prompt(record),
                    gapfill.SCHEMA, gapfill.SCHEMA_NAME, gapfill.usable)


def cached_record(library: Library, con: sqlite3.Connection, lat: float, lon: float, year: int) -> dict | None:
    """The real-data record merged with any cached model gap-fill; None off land or past the atlas's years."""
    record = library.atlas.record(lat, lon, year) if year <= LAST_YEAR else None
    if record is None:
        return None
    hit = _stored(con, _fill_question(record))
    return gapfill.merge(record, hit.body if hit else None)


def day(library: Library, con: sqlite3.Connection, asked: Day, ip: str) -> dict:
    """The day for a request. Raises Capped, ModelFailed, or sqlite3.Error when the store cannot be used."""
    question = _day_question(library, asked, cached_record(library, con, asked.lat, asked.lon, asked.year))
    answer = _stored(con, question)
    if answer is None:
        if not openrouter.live():
            return {**day_prompt.placeholder(asked), "model": "demo", "cached": False}
        answer = _new_answer(con, question, ip)
    return {**answer.body, "model": answer.model, "cached": answer.cached}


def _filled_record(con: sqlite3.Connection, record: dict, ip: str, fill: bool) -> dict:
    """The record with its gaps filled where that is allowed, and `gapfill` saying what happened."""
    question = _fill_question(record)
    answer = _stored(con, question)
    if answer is None:
        if not gapfill.needed(record):
            return {**record, "gapfill": "none-needed"}
        if not fill:
            return {**record, "gapfill": "skipped"}
        if not openrouter.live():
            return {**record, "gapfill": "off",
                    "gapfill_note": "No model key on this server; unknown fields stay empty."}
        try:
            answer = _new_answer(con, question, ip)
        except Capped as refused:
            return {**record, "gapfill": "capped", "gapfill_note": str(refused)}
        except ModelFailed:
            return {**record, "gapfill": "failed", "gapfill_note": "The model could not fill the gaps right now."}
    how = "cached" if answer.cached else "generated"
    return {**gapfill.merge(record, answer.body), "gapfill": how, "gapfill_model": answer.model}


def anthropology(library: Library, con: sqlite3.Connection, place: Place, ip: str) -> dict | None:
    """The record for a cell x era with its sources, gap-filled once (cached) when a key and budget allow; None
    where there is no land. `place.fill` False never calls the model: for lookups made as the visitor moves about
    (portraits, the hover card). Raises sqlite3.Error when the store cannot be used (`unfilled` then answers)."""
    record = library.atlas.record(place.lat, place.lon, place.year)
    if record is None:
        return None
    return {**_filled_record(con, record, ip, place.fill), "sources": library.atlas.sources}


def unfilled(library: Library, place: Place) -> dict | None:
    """The record without the store: the sourced fields alone, which need no model and no database."""
    record = library.atlas.record(place.lat, place.lon, place.year)
    if record is None:
        return None
    return {**record, "gapfill": "failed", "gapfill_note": "Gap-fills can't be read or made right now.",
            "sources": library.atlas.sources}
