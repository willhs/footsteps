"""The caps on new model calls: per visitor per hour (in memory) and per UTC day (in the sqlite file), each
counted separately for days and gap-fills."""
from __future__ import annotations

import os
import sqlite3
import threading
import time
from datetime import datetime, timezone
from typing import Literal

DAILY_CAP = int(os.environ.get("DAY_DAILY_CAP", "150"))
GAPFILL_DAILY_CAP = int(os.environ.get("DAY_GAPFILL_DAILY_CAP", "50"))
PER_IP_PER_HOUR = 30  # counted per budget

_lock = threading.Lock()
_ip_hits: dict[tuple[str, str], list[float]] = {}


def reserve_generation(con: sqlite3.Connection, ip: str, kind: Literal["day", "gapfill"]) -> str | None:
    """Count one new model call against `kind`'s per-IP and daily caps; the reason if refused. Call only
    for a checked request that missed the cache."""
    cap = {"day": DAILY_CAP, "gapfill": GAPFILL_DAILY_CAP}[kind]
    now = time.time()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with _lock:
        hits = [t for t in _ip_hits.get((kind, ip), []) if now - t < 3600]
        if len(hits) >= PER_IP_PER_HOUR:
            return "Too many new generations from you this hour. Try again later."
        n = (con.execute("select n from budget where day = ? and kind = ?", (today, kind)).fetchone() or [0])[0]
        if n >= cap:
            return "Today's budget for new generations is used up. Come back tomorrow; cached results still work."
        hits.append(now)
        _ip_hits[(kind, ip)] = hits
        con.execute("insert into budget(day, kind, n) values(?, ?, 1) on conflict(day, kind) do update set n = n + 1",
                    (today, kind))
        con.commit()
    return None
