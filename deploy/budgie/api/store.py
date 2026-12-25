"""The sqlite file: model answers cached by key, and the daily counts budget.py keeps."""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone

DB_PATH = os.environ.get("DAY_DB", "/data/days.db")


def make_folder() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.execute("create table if not exists days (key text primary key, body text, model text, created text)")
    con.execute("create table if not exists budget (day text, kind text, n integer, primary key (day, kind))")
    con.execute("create table if not exists anthro (key text primary key, body text, model text, created text)")
    return con


def _cached(con: sqlite3.Connection, table: str, key: str) -> tuple[dict, str] | None:
    row = con.execute(f"select body, model from {table} where key = ?", (key,)).fetchone()
    return (json.loads(row[0]), row[1]) if row else None


def _save(con: sqlite3.Connection, table: str, key: str, body: dict, model: str) -> None:
    con.execute(f"insert or replace into {table}(key, body, model, created) values(?, ?, ?, ?)",
                (key, json.dumps(body), model, datetime.now(timezone.utc).isoformat()))
    con.commit()


def cached_day(con: sqlite3.Connection, key: str) -> tuple[dict, str] | None:
    """(day, model that wrote it), or None."""
    return _cached(con, "days", key)


def save_day(con: sqlite3.Connection, key: str, day: dict, model: str) -> None:
    _save(con, "days", key, day, model)


def cached_fill(con: sqlite3.Connection, key: str) -> tuple[dict, str] | None:
    """(gap-fill, model that wrote it), or None."""
    return _cached(con, "anthro", key)


def save_fill(con: sqlite3.Connection, key: str, fill: dict, model: str) -> None:
    _save(con, "anthro", key, fill, model)
