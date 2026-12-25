"""Footsteps 'Imagine their day' and anthropology API: the HTTP side, and the entry point.

POST /api/day with the grounding facts for one clicked person returns a short,
clearly speculative day-in-the-life written by Claude. The request is checked and
reduced to a `Day` (closed sets, ranges, rounded values); the prompt is written from
that alone and the cache key covers all of it. A daily cap bounds spend.

GET /api/anthropology?lat=&lon=&year= returns the sourced record for that 5-degree
cell and era (atlas.py). Fields no dataset covers are gap-filled by the model on the
first request per cell x era, cached, and counted against a daily cap of their own; `&fill=0`
skips the model (the page's portraits and hover card pass it).

Where things are decided: what may be asked in page_requests.py; what to answer with in answers.py;
what the model is told in day_prompt.py and gapfill.py.

Env:
  OPENROUTER_API_KEY  required for real generations (absent -> canned demo text)
  DAY_MODEL           OpenRouter model id, default anthropic/claude-haiku-5.5
                      (~0.05c per day; Sonnet 5.5 ~1c, Opus 5.5 ~2c)
  DAY_FALLBACK_MODEL  used if the first declines or fails, default anthropic/claude-sonnet-5.5
  DAY_DAILY_CAP       new days per UTC day (default 150)
  DAY_GAPFILL_DAILY_CAP  new atlas gap-fills per UTC day (default 50)
  DAY_DB              sqlite path (default /data/days.db)
  ANTHROPOLOGY_ATLAS  atlas path (default anthropology.json.gz beside this file)
  ETHNOGRAPHY_EXPORT  D-PLACE societies (default ethnography.json.gz beside this file)
  TIME_USE            measured hours per day (default time_use.json beside this file)
"""
from __future__ import annotations

import contextlib
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlsplit

import answers
import budget
import library
import openrouter
import page_requests
import store
from atlas_record import FIRST_YEAR, LAST_YEAR

# Connection limits: the largest request body, how long a silent socket is kept, and connections served at once.
MAX_BODY_BYTES = 8192
REQUEST_TIMEOUT_S = 30
MAX_THREADS = 32
BUSY_REPLY = b"HTTP/1.0 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"

LIBRARY = library.load()  # at start, so a missing data file stops the server rather than a request


class Server(ThreadingHTTPServer):
    """A thread per connection, up to `max_threads`; a connection past that gets a 503 and is closed."""

    def __init__(self, address, handler, max_threads: int = MAX_THREADS):
        self._free = threading.BoundedSemaphore(max_threads)
        super().__init__(address, handler)

    def process_request(self, request: Any, client_address) -> None:
        if not self._free.acquire(blocking=False):
            with contextlib.suppress(OSError):
                request.sendall(BUSY_REPLY)
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:  # no thread started, so none will release
            self._free.release()
            raise

    def process_request_thread(self, request, client_address) -> None:
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._free.release()


class Handler(BaseHTTPRequestHandler):
    timeout = REQUEST_TIMEOUT_S

    def _send(self, code: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format: str, *args) -> None:  # quieter logs
        print(f"{self.address_string()} {format % args}", flush=True)

    def client_ip(self) -> str:
        return self.headers.get("CF-Connecting-IP") or self.client_address[0]

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        path = url.path.rstrip("/")
        if path in ("/api/day/health", "/health"):
            return self._send(200, {"ok": True, "model": openrouter.MODEL, "live": openrouter.live(),
                                    "atlas_version": LIBRARY.atlas.version})
        if path != "/api/anthropology":
            return self._send(404, {"error": "not found"})
        try:
            place = page_requests.parse_place(url.query)
        except (KeyError, ValueError):
            return self._send(400, {"error": f"Give lat (-90..90), lon (-180..180) and year "
                                             f"({FIRST_YEAR}..{LAST_YEAR})."})
        record = answers.anthropology(LIBRARY, store.db(), place, self.client_ip())
        if record is None:
            return self._send(404, {"error": "No land here in any era (HYDE 3.5, or the Ice Age climate model)."})
        self._send(200, record)

    def do_POST(self) -> None:
        if self.path.rstrip("/") != "/api/day":
            return self._send(404, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY_BYTES:
                raise ValueError("body length")
            day = page_requests.parse_day(json.loads(self.rfile.read(length)))
        except Exception:
            return self._send(400, {"error": "Bad request."})

        try:
            body = answers.day(LIBRARY, store.db(), day, self.client_ip())
        except answers.Capped as refused:
            return self._send(429, {"error": str(refused)})
        except answers.ModelFailed:
            return self._send(502, {"error": "Couldn't imagine this day right now."})
        self._send(200, body)


if __name__ == "__main__":
    store.make_folder()
    print(f"day api on :8000 model={openrouter.MODEL} caps={budget.DAILY_CAP} days, "
          f"{budget.GAPFILL_DAILY_CAP} gap-fills a day live={openrouter.live()} atlas v{LIBRARY.atlas.version} "
          f"({len(LIBRARY.atlas.cells)} cells)", flush=True)
    Server(("0.0.0.0", 8000), Handler).serve_forever()
