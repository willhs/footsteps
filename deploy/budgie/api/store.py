"""The sqlite file: model answers cached by key, and the daily counts budget.py keeps. A file that cannot be opened,
read or written raises sqlite3.Error."""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone

import limits
from budget import Kind

DB_PATH = os.environ.get("DAY_DB", "/data/days.db")
TABLES: dict[Kind, str] = {"day": "days", "gapfill": "anthro"}  # where each kind of answer is kept


def make_folder() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, timeout=limits.STORE_TIMEOUT_S)
    con.execute("create table if not exists days (key text primary key, body text, model text, created text)")
    con.execute("create table if not exists budget (day text, kind text, n integer, primary key (day, kind))")
    con.execute("create table if not exists anthro (key text primary key, body text, model text, created text)")
    return con


def read(con: sqlite3.Connection, kind: Kind, key: str) -> tuple[object, str] | None:
    """(the stored value, model that wrote it); None where there is none, or the row is not JSON. Whether the value
    is a usable answer is for the caller to check."""
    row = con.execute(f"select body, model from {TABLES[kind]} where key = ?", (key,)).fetchone()
    if not row:
        return None
    try:
        return json.loads(row[0]), row[1]
    except (TypeError, ValueError):
        print(f"unreadable {kind} row {key}", flush=True)
        return None


def save(con: sqlite3.Connection, kind: Kind, key: str, body: dict, model: str) -> None:
    with con:  # commits, or rolls back so a failed write holds no lock
        con.execute(f"insert or replace into {TABLES[kind]}(key, body, model, created) values(?, ?, ?, ?)",
                    (key, json.dumps(body), model, datetime.now(timezone.utc).isoformat()))
