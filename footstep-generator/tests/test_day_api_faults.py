"""The day API against a slow, broken or over-budget model and a failing store: the real server over HTTP, calling a
fake model server on localhost and keeping its answers in a real sqlite file. Every case checks the same promises: the
visitor gets a usable answer or a clear "not available", a failure is never stored as a real day, and no failure makes
paid calls repeat without limit."""
import json
import socket
import sqlite3
import struct
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import Future
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "deploy" / "budgie" / "api"))
import answers  # noqa: E402
import budget  # noqa: E402
import day_api  # noqa: E402
import limits  # noqa: E402
import openrouter  # noqa: E402
import store  # noqa: E402
from tests import whole_answers  # noqa: E402

WAIT_S = 20            # longest a test waits for anything; generous for a loaded machine
SHORT_LIMIT_S = 1.0    # a time limit turned down so a test can run past it
STALL_S = 10.0         # how long a misbehaving peer keeps going: well past SHORT_LIMIT_S, on a loaded machine too
POLL_S = 0.01
RESET_SETTLE_S = 0.05  # long enough for a reset to come back over loopback

DAY = whole_answers.day()
FILL = whole_answers.fill()
EMPTY_FILL = {
    "dwelling": {"phrase": "", "material": ""},
    "clothing": {"garments": [], "materials": [], "palette": []},
    "hair_adornment": {"styles": [], "ornaments": [], "body_paint": ""},
    "tools_by_role": [],
    "diet": [],
    "skin_hair": {"skin_palette": [], "hair_palette": [], "note": ""},
    "climate": "",
    "technology": [],
}


# --- the fake model ------------------------------------------------------------------------------

def completion(content, finish: str = "stop") -> bytes:
    """An OpenRouter reply whose message is `content` (a str as it is, anything else as JSON)."""
    text = content if isinstance(content, str) else json.dumps(content)
    return json.dumps({"model": "fake/model",
                       "choices": [{"finish_reason": finish, "message": {"content": text}}]}).encode()


def send(handler, body: bytes, status: int = 200, length: int | None = None) -> None:
    handler.send_response(status)
    handler.send_header("Content-Length", str(len(body) if length is None else length))
    handler.end_headers()
    handler.wfile.write(body)
    handler.wfile.flush()


class FakeModel(ThreadingHTTPServer):
    """Answers each call with `self.behave(handler, name)`, where name is the schema asked for."""
    daemon_threads = True

    def __init__(self):
        super().__init__(("127.0.0.1", 0), _ModelHandler)
        self.calls: list[str] = []
        self.released = threading.Event()  # a stalling reply stops waiting when the test ends
        self.behave = self.well

    def handle_error(self, request, client_address):
        pass  # the API hanging up on a stalled reply is what several tests are for

    def well(self, handler, name):
        send(handler, completion(FILL if name == "anthropology_gapfill" else DAY))


class _ModelHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        asked = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        name = asked["response_format"]["json_schema"]["name"]
        self.server.calls.append(name)
        self.server.behave(self, name)

    def log_message(self, *args):
        pass


def replies(body: bytes, status: int = 200, length: int | None = None):
    return lambda handler, name: send(handler, body, status, length)


def answers_with(day, fill, finish: str = "stop"):
    return lambda handler, name: send(handler, completion(fill if name == "anthropology_gapfill" else day, finish))


def hangs_mid_answer(handler, name):
    send(handler, completion(DAY)[:20], length=10_000)
    handler.server.released.wait(STALL_S)


def trickles(handler, name):
    """A whole, good answer, one space at a time: no single wait is long, the call as a whole is."""
    body = completion(FILL if name == "anthropology_gapfill" else DAY)
    pad = int(STALL_S / 0.1)
    send(handler, b"", length=len(body) + pad)
    for _ in range(pad):
        if handler.server.released.wait(0.1):
            return
        handler.wfile.write(b" ")
        handler.wfile.flush()
    handler.wfile.write(body)


def trickles_headers(handler, name):
    handler.wfile.write(b"HTTP/1.1 200 OK\r\nX-Slow: ")
    for _ in range(int(STALL_S / 0.1)):
        if handler.server.released.wait(0.1):
            return
        handler.wfile.write(b".")
        handler.wfile.flush()


def in_chunks(handler, name):
    """A good answer with no length given, sent in pieces."""
    handler.protocol_version = "HTTP/1.1"
    handler.send_response(200)
    handler.send_header("Transfer-Encoding", "chunked")
    handler.send_header("Connection", "close")
    handler.end_headers()
    body = completion(DAY)
    for start in range(0, len(body), 40):
        piece = body[start:start + 40]
        handler.wfile.write(b"%x\r\n%s\r\n" % (len(piece), piece))
        handler.wfile.flush()
    handler.wfile.write(b"0\r\n\r\n")


def held(model: FakeModel):
    """Answer well, but only once the returned event is set."""
    go = threading.Event()

    def behave(handler, name):
        go.wait(WAIT_S)
        model.well(handler, name)

    model.behave = behave
    return go


# --- the server under test -----------------------------------------------------------------------

@contextmanager
def running(server):
    thread = threading.Thread(target=server.serve_forever, args=(POLL_S,), daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()


@pytest.fixture
def model(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "days.db"))
    monkeypatch.setattr(budget, "_ip_hits", {})
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    with running(FakeModel()) as fake:
        monkeypatch.setattr(openrouter, "OPENROUTER_URL", f"http://127.0.0.1:{fake.server_port}/v1")
        yield fake
        fake.released.set()


@pytest.fixture
def api(model):
    with running(day_api.Server(("127.0.0.1", 0), day_api.Handler)) as server:
        yield f"http://127.0.0.1:{server.server_port}"


def fetch(url: str, body: dict | None = None, ip: str | None = None) -> tuple[int, dict]:
    """(status, JSON body). Anything that is not a JSON reply fails the test: that is not a plain answer."""
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, headers={"CF-Connecting-IP": ip} if ip else {})
    try:
        with urllib.request.urlopen(req, timeout=WAIT_S) as res:
            return res.status, json.load(res)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def person(cell_people: int = 900) -> dict:
    return {"lat": 32.51, "lon": 44.42, "year": -2500, "cellPeople": cell_people, "neighbourhoodPeople": 5000,
            "densityClass": "village",
            "person": {"age": 30, "female": True, "role": "potter", "groupKind": 1, "groupPeople": 200}}


def ask_day(api: str, cell_people: int = 900, ip: str | None = None):
    return fetch(f"{api}/api/day", person(cell_people), ip)


def ask_place(api: str, ip: str | None = None):
    return fetch(f"{api}/api/anthropology?lat=-20&lon=21&year=-7500", ip=ip)


def stored(table: str) -> int:
    return store.db().execute(f"select count(*) from {table}").fetchone()[0]


def not_available(reply: tuple[int, dict], status: int) -> None:
    code, body = reply
    assert code == status and set(body) == {"error"} and body["error"], reply


def unfilled(reply: tuple[int, dict], outcome: str = "failed") -> None:
    """The sourced record on its own, saying that no gap-fill came with it."""
    code, body = reply
    assert code == 200 and body["gapfill"] == outcome and body["gapfill_note"] and body["sources"], reply
    assert not [n for n, f in body["fields"].items() if f["source"] == "model"]


def whole_day(reply: tuple[int, dict]) -> dict:
    code, body = reply
    assert code == 200 and {k: body[k] for k in DAY} == DAY, reply
    return body


# --- a model that fails ---------------------------------------------------------------------------

BROKEN = {
    "429": replies(b'{"error": {"message": "rate limited"}}', status=429),
    "500": replies(b"upstream fell over", status=500),
    "an error body with a 200": replies(b'{"error": {"message": "no provider"}}'),
    "an empty reply": replies(b""),
    "an empty message": answers_with("", ""),
    "no message at all": replies(completion("").replace(b'""', b"null")),
    "half a reply": replies(completion(DAY)[:30], length=10_000),
    "half a JSON answer": answers_with(json.dumps(DAY)[:40], json.dumps(FILL)[:40], finish="length"),
    "an answer cut off by an error": answers_with(DAY, FILL, finish="error"),
    "a refusal": answers_with(DAY, FILL, finish="content_filter"),
    "an empty object": answers_with({}, {}),
    "a list": answers_with([DAY], [FILL]),
    "a field of the wrong type": answers_with({**DAY, "schedule": "all day"}, {**FILL, "clothing": "furs"}),
    "a wrong type deep down": answers_with({**DAY, "schedule": ["dig clay"]},
                                           {**FILL, "tools_by_role": [{"role": "potter", "items": "paddle"}]}),
    "a missing field": answers_with({k: v for k, v in DAY.items() if k != "uncertainty"},
                                    {k: v for k, v in FILL.items() if k != "clothing"}),
    "the right shape with nothing in it": answers_with({**DAY, "summary": " ", "schedule": []}, EMPTY_FILL),
    "an empty schedule": answers_with({**DAY, "schedule": []}, EMPTY_FILL),
    "a blank summary": answers_with({**DAY, "summary": " "}, EMPTY_FILL),
}


@pytest.mark.parametrize("behaviour", BROKEN.values(), ids=BROKEN.keys())
def test_a_broken_answer_is_not_available_and_not_stored(api, model, behaviour):
    model.behave = behaviour
    not_available(ask_day(api), 502)
    assert stored("days") == 0 and len(model.calls) == 1
    model.behave = model.well
    assert whole_day(ask_day(api))["cached"] is False  # the failure left nothing in the way


@pytest.mark.parametrize("behaviour", BROKEN.values(), ids=BROKEN.keys())
def test_a_broken_gap_fill_leaves_the_record_as_it_was(api, model, behaviour):
    model.behave = behaviour
    unfilled(ask_place(api))
    assert stored("anthro") == 0 and len(model.calls) == 1
    model.behave = model.well
    assert ask_place(api)[1]["gapfill"] == "generated"


def test_a_reply_past_the_size_limit_is_not_read(api, model, monkeypatch):
    monkeypatch.setattr(limits, "MAX_REPLY_BYTES", 2000)
    model.behave = answers_with({**DAY, "summary": "long " * 1000}, FILL)
    not_available(ask_day(api), 502)
    assert stored("days") == 0


# --- a slow model ---------------------------------------------------------------------------------

def test_a_slow_answer_inside_the_limit_is_served_and_stored(api, model):
    def slow(handler, name):
        time.sleep(0.3)
        model.well(handler, name)

    model.behave = slow
    assert whole_day(ask_day(api))["cached"] is False
    assert stored("days") == 1


def test_an_answer_sent_in_chunks_is_read_whole(api, model):
    model.behave = in_chunks
    whole_day(ask_day(api))


@pytest.mark.parametrize("behaviour", [hangs_mid_answer, trickles, trickles_headers],
                         ids=["hangs mid-answer", "trickles", "trickles headers"])
def test_a_call_past_its_time_limit_is_given_up(api, model, monkeypatch, behaviour):
    monkeypatch.setattr(limits, "MODEL_TIMEOUT_S", SHORT_LIMIT_S)
    model.behave = behaviour
    started = time.monotonic()
    not_available(ask_day(api), 502)
    assert time.monotonic() - started < STALL_S - 1
    assert stored("days") == 0 and len(model.calls) == 1


# --- the budget -----------------------------------------------------------------------------------

def test_a_budget_used_up_part_way_refuses_new_days_and_keeps_serving_stored_ones(api, model, monkeypatch):
    monkeypatch.setattr(limits, "DAILY_CAP", 2)
    whole_day(ask_day(api, 100))
    whole_day(ask_day(api, 200))
    not_available(ask_day(api, 300), 429)
    assert whole_day(ask_day(api, 100))["cached"] is True
    assert len(model.calls) == 2 and stored("days") == 2


def test_requests_arriving_together_cannot_overspend(api, model, monkeypatch):
    monkeypatch.setattr(limits, "DAILY_CAP", 3)
    got = together([lambda n=n: ask_day(api, 100 * n) for n in range(1, 9)])
    assert sorted(code for code, _ in got) == [200] * 3 + [429] * 5
    assert len(model.calls) == 3


@pytest.mark.parametrize("cap", ["DAILY_CAP", "PER_IP_PER_HOUR"])
def test_a_model_that_keeps_failing_is_called_no_more_than_the_cap(api, model, monkeypatch, cap):
    monkeypatch.setattr(limits, cap, 4)
    model.behave = BROKEN["500"]
    codes = [ask_day(api)[0] for _ in range(10)]
    assert codes == [502] * 4 + [429] * 6 and len(model.calls) == 4


# --- the store ------------------------------------------------------------------------------------

def test_a_corrupt_store_file_costs_nothing_and_says_so(api, model):
    Path(store.DB_PATH).write_bytes(b"this is not a database " * 200)
    not_available(ask_day(api), 503)
    unfilled(ask_place(api))
    assert not model.calls


def test_a_store_that_cannot_be_opened_is_not_available(api, model, tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "gone" / "days.db"))
    not_available(ask_day(api), 503)
    unfilled(ask_place(api))
    assert not model.calls


def test_a_store_locked_past_its_time_limit_costs_nothing(api, model, monkeypatch):
    store.db().close()
    monkeypatch.setattr(limits, "STORE_TIMEOUT_S", 0.2)
    other = sqlite3.connect(store.DB_PATH)
    other.execute("begin exclusive")
    try:
        not_available(ask_day(api), 503)
        unfilled(ask_place(api))
        assert not model.calls
    finally:
        other.close()


@pytest.mark.parametrize("row", ["half {", "[1, 2]", "{}", '{"summary": "s"}'])
def test_a_stored_row_that_is_not_a_whole_answer_is_replaced(api, model, row):
    whole_day(ask_day(api))
    ask_place(api)
    con = store.db()
    con.execute("update days set body = ?", (row,))
    con.execute("update anthro set body = ?", (row,))
    con.commit()
    assert whole_day(ask_day(api))["cached"] is False
    assert ask_place(api)[1]["gapfill"] == "generated"
    assert whole_day(ask_day(api))["cached"] is True
    assert ask_place(api)[1]["gapfill"] == "cached"
    assert len(model.calls) == 4


def fill_the_disk(monkeypatch, *, budget_too: bool) -> None:
    """From now on the sqlite file may not grow by a page: SQLite's own "database or disk is full". An answer larger
    than a page cannot be saved. With `budget_too`, the count's page is packed first so it cannot be written either."""
    open_store = store.db

    def full() -> sqlite3.Connection:
        con = open_store()
        pages = con.execute("pragma page_count").fetchone()[0]
        con.execute(f"pragma max_page_count = {pages}")
        return con

    if budget_too:
        con = full()
        n = 0
        for size in (500, 50, 5, 1):
            with pytest.raises(sqlite3.OperationalError, match="full"):
                while True:
                    n += 1
                    with con:
                        con.execute("insert into budget values(?, ?, 0)", (f"{n:06d}", "x" * size))
        con.close()
    monkeypatch.setattr(store, "db", full)


BIG = {**DAY, "summary": "A long day. " * 1000}


def test_a_full_disk_still_serves_the_day_that_was_paid_for(api, model, monkeypatch):
    monkeypatch.setattr(limits, "DAILY_CAP", 3)
    fill_the_disk(monkeypatch, budget_too=False)
    model.behave = answers_with(BIG, {**FILL, "climate": BIG["summary"]})
    code, body = ask_day(api)
    assert code == 200 and body["summary"] == BIG["summary"] and body["cached"] is False
    assert ask_place(api)[1]["gapfill"] == "generated"
    assert stored("days") == 0 and stored("anthro") == 0
    # Nothing could be kept, so it is asked for again, but only until the cap.
    assert [ask_day(api)[0] for _ in range(4)] == [200, 200, 429, 429]
    assert len(model.calls) == 4


def test_a_disk_too_full_to_count_a_call_makes_none(api, model, monkeypatch):
    whole_day(ask_day(api, 100))
    con = store.db()
    con.execute("delete from budget")  # a new UTC day: its first count needs a new row, not an update in place
    con.commit()
    con.close()
    fill_the_disk(monkeypatch, budget_too=True)
    not_available(ask_day(api, 200), 503)
    unfilled(ask_place(api))
    assert whole_day(ask_day(api, 100))["cached"] is True  # what is stored can still be read
    assert len(model.calls) == 1


def test_an_unexpected_fault_is_still_a_plain_reply(api, model, monkeypatch):
    def bug(*_):
        raise RuntimeError("a bug")

    monkeypatch.setattr(answers, "day", bug)
    monkeypatch.setattr(answers, "anthropology", bug)
    not_available(ask_day(api), 503)
    not_available(ask_place(api), 503)


# --- the same thing asked twice at once -----------------------------------------------------------

def together(requests: list) -> list:
    """Run the requests at once; their replies in order."""
    got: list = [None] * len(requests)

    def run(i):
        got[i] = requests[i]()

    threads = [threading.Thread(target=run, args=(i,)) for i in range(len(requests))]
    for t in threads:
        t.start()
    for t in threads:
        t.join(WAIT_S)
    return got


def until(true) -> None:
    deadline = time.monotonic() + WAIT_S
    while not true():
        assert time.monotonic() < deadline, "timed out"
        time.sleep(POLL_S)


def someone_waiting(monkeypatch) -> threading.Event:
    """Set once a request is waiting for another's model call."""
    waiting = threading.Event()

    class Watched(Future):
        def exception(self, timeout=None):
            waiting.set()
            return super().exception(timeout)

    monkeypatch.setattr(answers, "Future", Watched)
    return waiting


def second_while_the_first_waits(model, monkeypatch, go: threading.Event, first, second) -> list:
    """Send `first`, and `second` while the model is still answering it; then let the model answer."""
    waiting = someone_waiting(monkeypatch)

    def release():
        until(lambda: waiting.is_set() or len(model.calls) == 2)  # it waits, or it pays again
        go.set()

    def later():
        until(lambda: model.calls)
        return second()

    releaser = threading.Thread(target=release)
    releaser.start()
    got = together([first, later])
    releaser.join(WAIT_S)
    return got


def test_two_people_asking_for_the_same_day_at_once_pay_once(api, model, monkeypatch):
    go = held(model)
    got = second_while_the_first_waits(model, monkeypatch, go, lambda: ask_day(api), lambda: ask_day(api, ip="2.2.2.2"))
    assert [whole_day(r)["model"] for r in got] == ["fake/model"] * 2
    assert len(model.calls) == 1 and stored("days") == 1


def test_two_people_asking_for_the_same_place_at_once_pay_once(api, model, monkeypatch):
    go = held(model)
    got = second_while_the_first_waits(model, monkeypatch, go, lambda: ask_place(api),
                                       lambda: ask_place(api, ip="2.2.2.2"))
    assert [code for code, _ in got] == [200, 200] and got[0][1]["fields"] == got[1][1]["fields"]
    assert len(model.calls) == 1 and stored("anthro") == 1


def test_a_shared_call_that_fails_is_not_made_again_for_the_second_person(api, model, monkeypatch):
    go = threading.Event()

    def fails_when_told(handler, name):
        go.wait(WAIT_S)
        send(handler, b"down", status=500)

    model.behave = fails_when_told
    got = second_while_the_first_waits(model, monkeypatch, go, lambda: ask_day(api), lambda: ask_day(api, ip="2.2.2.2"))
    for reply in got:
        not_available(reply, 502)
    assert len(model.calls) == 1 and stored("days") == 0


def test_one_persons_hourly_limit_does_not_refuse_the_person_waiting_with_them(api, model, monkeypatch):
    """The first to ask is over their limit; the second, who asked for the same day meanwhile, is not."""
    monkeypatch.setattr(limits, "PER_IP_PER_HOUR", 1)
    whole_day(ask_day(api, 100, ip="1.1.1.1"))
    reserve = budget.reserve_generation
    deciding, go = threading.Event(), threading.Event()

    def slow_to_refuse(con, ip, kind):
        if ip == "1.1.1.1":
            deciding.set()
            go.wait(WAIT_S)
        return reserve(con, ip, kind)

    monkeypatch.setattr(budget, "reserve_generation", slow_to_refuse)
    waiting = someone_waiting(monkeypatch)
    releaser = threading.Thread(target=lambda: waiting.wait(WAIT_S) and go.set())
    releaser.start()
    got = together([lambda: ask_day(api, 200, ip="1.1.1.1"),
                    lambda: deciding.wait(WAIT_S) and ask_day(api, 200, ip="2.2.2.2")])
    releaser.join(WAIT_S)
    not_available(got[0], 429)
    whole_day(got[1])


def test_a_stalled_day_does_not_hold_up_another(api, model):
    go = threading.Event()

    def first_stalls(handler, name):
        if len(model.calls) == 1:
            go.wait(WAIT_S)
        model.well(handler, name)

    model.behave = first_stalls
    waiting = threading.Thread(target=ask_day, args=(api, 100))
    waiting.start()
    until(lambda: model.calls)
    whole_day(ask_day(api, 200))
    assert waiting.is_alive()
    go.set()
    waiting.join(WAIT_S)


# --- visitors -------------------------------------------------------------------------------------

def address(url: str) -> tuple[str, int]:
    return "127.0.0.1", int(url.rsplit(":", 1)[1])


def post_bytes(body: dict) -> bytes:
    data = json.dumps(body).encode()
    return b"POST /api/day HTTP/1.1\r\nHost: x\r\nContent-Length: %d\r\n\r\n%s" % (len(data), data)


def test_a_visitor_who_leaves_early_costs_one_call_and_leaves_no_mess(model, capfd):
    go = held(model)
    with running(day_api.Server(("127.0.0.1", 0), day_api.Handler, max_threads=1)) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        sock = socket.create_connection(address(url), timeout=WAIT_S)
        sock.sendall(post_bytes(person()))
        until(lambda: model.calls)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack("ii", 1, 0))  # close with a reset
        sock.close()
        go.set()
        until(lambda: stored("days") == 1)

        got = []

        def free_again() -> bool:  # the only thread is free once the abandoned request ends
            try:
                got.append(ask_day(url))
            except (OSError, ValueError):
                return False
            return got[-1][0] == 200

        until(free_again)
        assert whole_day(got[-1])["cached"] is True and len(model.calls) == 1
    out = capfd.readouterr()
    assert "Traceback" not in out.err + out.out


@pytest.mark.parametrize("start", [b"POST /api/day HTTP/1.1\r\nX: ",
                                   b"POST /api/day HTTP/1.1\r\nContent-Length: 500\r\n\r\n"],
                         ids=["headers", "body"])
def test_a_request_that_trickles_in_is_cut_off(api, model, monkeypatch, start):
    monkeypatch.setattr(day_api.Handler, "timeout", SHORT_LIMIT_S)
    with socket.create_connection(address(api), timeout=WAIT_S) as sock:
        sock.sendall(start)
        sock.settimeout(0.1)
        started = time.monotonic()
        while time.monotonic() - started < STALL_S:
            try:
                sock.sendall(b" ")
                if not sock.recv(4096):
                    break
            except TimeoutError:
                continue
            except OSError:
                break
            else:
                break  # the server replied: it has stopped waiting
        assert time.monotonic() - started < STALL_S - 1
    assert not model.calls


def test_a_burst_of_visitors_all_get_a_reply():
    """As many connections as can be served or told "busy" at once, all arriving before the server takes the first."""
    server = day_api.Server(("127.0.0.1", 0), day_api.Handler)  # listening, not yet accepting
    socks = []
    try:
        for _ in range(limits.MAX_THREADS + limits.MAX_REFUSALS):
            socks.append(socket.create_connection(("127.0.0.1", server.server_port), timeout=SHORT_LIMIT_S))
            socks[-1].sendall(b"GET /health HTTP/1.1\r\nHost: x\r\n\r\n")
        with running(server):
            for sock in socks:
                sock.settimeout(WAIT_S)
                with sock, sock.makefile("rb") as reply:
                    head, _, body = reply.read().partition(b"\r\n\r\n")
                assert head.split()[1] in (b"200", b"503") and json.loads(body), head
    finally:
        for sock in socks:
            sock.close()
        server.server_close()


def test_a_visitor_turned_away_for_want_of_a_thread_is_told_so(model):
    with running(day_api.Server(("127.0.0.1", 0), day_api.Handler, max_threads=1)) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        with socket.create_connection(address(url), timeout=WAIT_S) as busy:
            busy.sendall(b"GET /health HTTP/1.1\r\n")  # holds the only thread
            for _ in range(10):  # the request is already sent when the refusal comes, as from a proxy
                not_available(ask_day(url), 503)
            busy.sendall(b"Host: x\r\n\r\n")
    assert not model.calls


def test_a_visitor_past_every_refusal_slot_is_still_told_so(monkeypatch):
    monkeypatch.setattr(limits, "MAX_REFUSALS", 0)
    server = day_api.Server(("127.0.0.1", 0), day_api.Handler, max_threads=0)  # listening, not yet accepting
    try:
        with socket.create_connection(("127.0.0.1", server.server_port), timeout=WAIT_S) as sock:
            sock.sendall(b"GET /health HTTP/1.1\r\nHost: x\r\n\r\n")  # all there before the refusal
            with running(server), sock.makefile("rb") as reply:
                head, _, body = reply.read().partition(b"\r\n\r\n")
    finally:
        server.server_close()
    assert head.startswith(b"HTTP/1.0 503") and json.loads(body)["error"], head


def test_a_visitor_still_sending_after_being_told_busy_is_not_reset(model, monkeypatch):
    """Closing on a visitor who is still sending resets the connection, which can lose the "busy" reply."""
    monkeypatch.setattr(limits, "BUSY_LINGER_S", WAIT_S)  # so a loaded machine cannot outlast it
    with running(day_api.Server(("127.0.0.1", 0), day_api.Handler, max_threads=1)) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        with socket.create_connection(address(url), timeout=WAIT_S) as busy:
            busy.sendall(b"GET /health HTTP/1.1\r\n")  # holds the only thread
            with socket.create_connection(address(url), timeout=WAIT_S) as late:
                with late.makefile("rb") as reply:
                    assert reply.read().startswith(b"HTTP/1.0 503")
                late.sendall(b"a")
                time.sleep(RESET_SETTLE_S)  # a server that had closed would have answered "a" with a reset by now
                late.sendall(b"b")
            busy.sendall(b"Host: x\r\n\r\n")
