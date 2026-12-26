"""The caps on new model calls: per visitor per hour (in memory) and per UTC day (in the sqlite file), each
counted separately for days and gap-fills."""
from __future__ import annotations

import sqlite3
import threading
import time
from datetime import datetime, timezone
from typing import Literal

import limits

Kind = Literal["day", "gapfill"]  # what a model call is for: each has its own caps (and table, store.py)

_lock = threading.Lock()
_ip_hits: dict[tuple[str, str], list[float]] = {}


def reserve_generation(con: sqlite3.Connection, ip: str, kind: Kind) -> str | None:
    """Count one new model call against `kind`'s per-IP and daily caps; the reason if refused. Call only
    for a checked request that missed the cache."""
    cap = {"day": limits.DAILY_CAP, "gapfill": limits.GAPFILL_DAILY_CAP}[kind]
    now = time.time()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with _lock:
        hits = [t for t in _ip_hits.get((kind, ip), []) if now - t < 3600]
        if len(hits) >= limits.PER_IP_PER_HOUR:
            return "Too many new generations from you this hour. Try again later."
        n = (con.execute("select n from budget where day = ? and kind = ?", (today, kind)).fetchone() or [0])[0]
        if n >= cap:
            return "Today's budget for new generations is used up. Come back tomorrow; cached results still work."
        with con:  # a count that cannot be written raises, and no call is made
            con.execute("insert into budget(day, kind, n) values(?, ?, 1) on conflict(day, kind) "
                        "do update set n = n + 1", (today, kind))
        hits.append(now)
        _ip_hits[(kind, ip)] = hits
    return None
