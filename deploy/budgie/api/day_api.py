"""Footsteps 'Imagine their day' and anthropology API: the HTTP side, and the entry point.

POST /api/day with the grounding facts for one clicked person returns a short,
clearly speculative day-in-the-life written by Claude. The request is checked and
reduced to a `Day` (closed sets, ranges, rounded values); the prompt is written from
that alone and the cache key covers all of it. A daily cap bounds spend.

GET /api/anthropology?lat=&lon=&year= returns the sourced record for that 5-degree
cell and era (atlas.py). Fields no dataset covers are gap-filled by the model on the
first request per cell x era, cached, and counted against a daily cap of their own; `&fill=0`
skips the model (the page's portraits and hover card pass it).

A GET or POST gets a JSON reply: what was asked for, or `error` saying why there is none (400, 404,
429 a spend cap, 502 the model, 503 busy or the store). A gap-fill that cannot be had leaves the
atlas record as it is, with `gapfill` saying why. Other methods, and requests that cannot be parsed,
get the standard library's HTML error page (unless every thread is busy: that reply is always JSON).
A request still not received when its time is up is cut off, with no reply promised.

Where things are decided: what may be asked in page_requests.py; what to answer with in answers.py;
what the model is told in day_prompt.py and gapfill.py; every limit in limits.py.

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
import socket
import sqlite3
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlsplit

import answers
import library
import limits
import openrouter
import page_requests
import store
from atlas_record import FIRST_YEAR, LAST_YEAR

NOT_AVAILABLE = {"error": "Not available right now. Try again later."}
_BUSY = json.dumps({"error": "Busy right now. Try again in a moment."}).encode()
BUSY_REPLY = (b"HTTP/1.0 503 Service Unavailable\r\nContent-Type: application/json\r\nContent-Length: %d\r\n"
              b"Connection: close\r\n\r\n%s" % (len(_BUSY), _BUSY))

LIBRARY = library.load()  # at start, so a missing data file stops the server rather than a request


class Server(ThreadingHTTPServer):
    """A thread per connection, up to `max_threads`; a connection past that gets a 503 and is closed."""

    request_queue_size = limits.LISTEN_BACKLOG

    def __init__(self, address, handler, max_threads: int = limits.MAX_THREADS):
        self._free = threading.BoundedSemaphore(max_threads)
        self._refusing = threading.BoundedSemaphore(limits.MAX_REFUSALS)
        super().__init__(address, handler)

    def _turn_away(self, request: socket.socket) -> None:
        """Say "busy", then wait briefly for the visitor to finish sending: closing while bytes are still arriving
        resets the connection, which loses the reply."""
        try:
            with contextlib.suppress(OSError):
                request.settimeout(limits.BUSY_LINGER_S)
                request.sendall(BUSY_REPLY)
                request.shutdown(socket.SHUT_WR)
                deadline = time.monotonic() + limits.BUSY_LINGER_S
                while time.monotonic() < deadline and request.recv(limits.MAX_BODY_BYTES):
                    pass
        finally:
            self.shutdown_request(request)
            self._refusing.release()

    def _turn_away_at_once(self, request: socket.socket) -> None:
        """Say "busy" and close without waiting, for when no thread is free to wait on this visitor. What has already
        arrived is read first, because closing on unread bytes resets the connection and loses the reply."""
        with contextlib.suppress(OSError):
            request.setblocking(False)
            request.send(BUSY_REPLY)  # a new connection's send buffer holds all of it
            request.recv(2 * limits.MAX_BODY_BYTES)  # room for the headers and the largest body
        self.shutdown_request(request)

    def process_request(self, request: Any, client_address) -> None:
        if not self._free.acquire(blocking=False):
            if self._refusing.acquire(blocking=False):  # off the thread that accepts connections
                threading.Thread(target=self._turn_away, args=(request,), daemon=True).start()
            else:
                self._turn_away_at_once(request)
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
    timeout = limits.REQUEST_TIMEOUT_S

    def setup(self) -> None:
        super().setup()
        # `timeout` bounds each wait; this bounds receiving the request, so one that trickles in ends too.
        self._receiving = threading.Timer(self.timeout, self._stop_receiving)
        self._receiving.daemon = True
        self._receiving.start()

    def finish(self) -> None:
        self._receiving.cancel()
        super().finish()

    def _stop_receiving(self) -> None:
        with contextlib.suppress(OSError):
            self.connection.shutdown(socket.SHUT_RDWR)

    def log_message(self, format: str, *args) -> None:  # quieter logs
        print(f"{self.address_string()} {format % args}", flush=True)

    def client_ip(self) -> str:
        return self.headers.get("CF-Connecting-IP") or self.client_address[0]

    def _reply(self, route) -> None:
        """Send what `route` returns, as (status, JSON body); every GET and POST gets one, whatever goes wrong."""
        try:
            code, body = route()
        except sqlite3.Error as e:
            print("store failed:", repr(e), flush=True)
            code, body = 503, NOT_AVAILABLE
        except Exception:
            traceback.print_exc()
            code, body = 503, NOT_AVAILABLE
        data = json.dumps(body).encode()
        try:
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except OSError as e:  # the visitor left; anything paid for is already stored
            self.log_message("left before the reply: %r", e)

    def do_GET(self) -> None:
        self._reply(self._get)

    def do_POST(self) -> None:
        self._reply(self._post)

    def _get(self) -> tuple[int, dict]:
        self._receiving.cancel()
        url = urlsplit(self.path)
        path = url.path.rstrip("/")
        if path in ("/api/day/health", "/health"):
            return 200, {"ok": True, "model": openrouter.MODEL, "live": openrouter.live(),
                         "atlas_version": LIBRARY.atlas.version}
        if path != "/api/anthropology":
            return 404, {"error": "not found"}
        try:
            place = page_requests.parse_place(url.query)
        except (KeyError, ValueError):
            return 400, {"error": f"Give lat (-90..90), lon (-180..180) and year ({FIRST_YEAR}..{LAST_YEAR})."}
        try:
            record = answers.anthropology(LIBRARY, store.db(), place, self.client_ip())
        except sqlite3.Error as e:
            print("store failed:", repr(e), flush=True)
            record = answers.unfilled(LIBRARY, place)
        if record is None:
            return 404, {"error": "No land here in any era (HYDE 3.5, or the Ice Age climate model)."}
        return 200, record

    def _post(self) -> tuple[int, dict]:
        if self.path.rstrip("/") != "/api/day":
            return 404, {"error": "not found"}
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= limits.MAX_BODY_BYTES:
                raise ValueError("body length")
            data = self.rfile.read(length)
            self._receiving.cancel()
            day = page_requests.parse_day(json.loads(data))
        except Exception:
            return 400, {"error": "Bad request."}
        try:
            return 200, answers.day(LIBRARY, store.db(), day, self.client_ip())
        except answers.Capped as refused:
            return 429, {"error": str(refused)}
        except answers.ModelFailed:
            return 502, {"error": "Couldn't imagine this day right now."}


if __name__ == "__main__":
    store.make_folder()
    print(f"day api on :8000 model={openrouter.MODEL} caps={limits.DAILY_CAP} days, "
          f"{limits.GAPFILL_DAILY_CAP} gap-fills a day live={openrouter.live()} atlas v{LIBRARY.atlas.version} "
          f"({len(LIBRARY.atlas.cells)} cells)", flush=True)
    Server(("0.0.0.0", 8000), Handler).serve_forever()
