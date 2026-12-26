"""The day API's request handling, driven over HTTP with a stubbed model: which client values reach the
prompt, what shares a cached day, what a refused request costs, the two budgets and the connection limits."""
import json
import re
import socket
import sys
import threading
import urllib.error
import urllib.request
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "deploy" / "budgie" / "api"))
import atlas_record  # noqa: E402
import budget  # noqa: E402
import day_api  # noqa: E402
import day_prompt  # noqa: E402
import limits  # noqa: E402
import openrouter  # noqa: E402
import page_requests  # noqa: E402
import store  # noqa: E402
from tests import whole_answers  # noqa: E402

WEB = ROOT / "footsteps-web"
SOCKET_WAIT_S = 20  # generous for a loaded machine, and below the server's own timeout so a hang still fails
SHUTDOWN_POLL_S = 0.01  # how often the server looks for shutdown(); the 0.5 s default was a wait at the end of every test
MARKER = "zebra-marker-text"


def request_body(person: dict | None = None, **over) -> dict:
    return {"lat": 32.51, "lon": 44.42, "year": -2500, "cellPeople": 900, "neighbourhoodPeople": 5000,
            "densityClass": "village",
            "person": {"age": 30, "female": True, "role": "potter", "groupKind": 1, "groupPeople": 200,
                       **(person or {})},
            **over}


def start(monkeypatch, tmp_path, **server_args):
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "days.db"))
    monkeypatch.setattr(budget, "_ip_hits", {})
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    calls = []

    def fake_model(_system, user, _schema, name):
        calls.append({"user": user, "name": name})
        if name == "anthropology_gapfill":
            return whole_answers.fill(), "test/model"
        return whole_answers.day(f"day {len(calls)}"), "test/model"

    monkeypatch.setattr(openrouter, "call_model", fake_model)
    httpd = day_api.Server(("127.0.0.1", 0), day_api.Handler, **server_args)
    threading.Thread(target=httpd.serve_forever, args=(SHUTDOWN_POLL_S,), daemon=True).start()
    return httpd, calls


@pytest.fixture
def server(tmp_path, monkeypatch):
    httpd, calls = start(monkeypatch, tmp_path)
    yield f"http://127.0.0.1:{httpd.server_port}", calls
    httpd.shutdown()
    httpd.server_close()


def post(base: str, body) -> tuple[int, dict]:
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    req = urllib.request.Request(f"{base}/api/day", data=data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as res:
            return res.status, json.load(res)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def gapfill(base: str, query: str = "lat=-20&lon=21&year=-7500") -> dict:
    with urllib.request.urlopen(f"{base}/api/anthropology?{query}") as res:
        return json.load(res)


def facts(call: dict) -> dict:
    return json.loads(call["user"].split("\n\n", 1)[1])


# --- what reaches the prompt -------------------------------------------------------------------

def test_client_wording_never_reaches_the_prompt(server):
    base, calls = server
    status, _ = post(base, request_body(confidence=MARKER, extra=MARKER, person={"nickname": MARKER}))
    assert status == 200
    assert MARKER not in calls[0]["user"]
    assert facts(calls[0])["data_confidence_note"].startswith("Before 1 CE, HYDE population values are modelled")


@pytest.mark.parametrize("change", [
    {"cellPeople": 12000}, {"neighbourhoodPeople": 90000}, {"densityClass": "glow"},
    {"person": {"groupPeople": 900}},
    {"confidence": "Adjusted spread (modelled on HYDE): anything"},
])
def test_a_request_with_different_facts_gets_its_own_day(server, change):
    base, calls = server
    _, first = post(base, request_body())
    _, other = post(base, request_body(**change))
    assert other["cached"] is False and other["summary"] != first["summary"]
    assert calls[0]["user"] != calls[1]["user"]


@pytest.mark.parametrize("change", [
    {"year": -2001}, {"lat": 32.58}, {"lon": 44.49}, {"person": {"age": 44}}, {"cellPeople": 901.4},
])
def test_requests_that_share_a_cached_day_would_have_sent_the_same_prompt(server, tmp_path, monkeypatch, change):
    base, calls = server
    post(base, request_body())
    _, again = post(base, request_body(**change))
    assert again["cached"] is True and len(calls) == 1
    # Ask the variant first on an empty cache: the model is told exactly the same thing.
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "fresh.db"))
    post(base, request_body(**change))
    assert calls[1]["user"] == calls[0]["user"]


def test_a_longitude_from_a_repeated_world_copy_is_the_same_place(server):
    base, calls = server
    post(base, request_body())
    status, again = post(base, request_body(lon=44.42 + 360))
    assert status == 200 and again["cached"] is True and len(calls) == 1


BAD_FIELDS = [
    ("year", 2026), ("year", -100001), ("year", "-2500"), ("year", None),
    ("lat", 90.5), ("lat", float("nan")), ("lat", True), ("lon", 100000),
    ("cellPeople", -1), ("cellPeople", float("inf")), ("cellPeople", 10 ** 40), ("neighbourhoodPeople", "many"),
    ("densityClass", MARKER), ("densityClass", ["village"]),
    ("person", None), ("person", []),
    ("person.age", -1), ("person.age", 101), ("person.female", "yes"), ("person.role", MARKER),
    ("person.role", ["potter"]), ("person.groupKind", 2), ("person.groupKind", True),
    ("person.groupPeople", None),
]


def broken(path: str, value) -> dict:
    body = request_body()
    target, _, name = path.rpartition(".")
    (body[target] if target else body)[name] = value
    return body


@pytest.mark.parametrize("path, value", BAD_FIELDS)
def test_a_value_outside_the_allowed_set_or_range_is_refused_without_a_model_call(server, path, value):
    base, calls = server
    status, _ = post(base, broken(path, value))
    assert status == 400 and not calls


@pytest.mark.parametrize("body", [b"[]", b"null", b"\"day\"", b"{", b"[" * 5000])
def test_a_body_that_is_not_a_request_is_refused(server, body):
    base, calls = server
    assert post(base, body)[0] == 400 and not calls


@pytest.mark.parametrize("path", ["cellPeople", "densityClass", "person.groupPeople", "person.age"])
def test_a_refused_request_does_not_use_up_the_budget(server, monkeypatch, path):
    base, calls = server
    monkeypatch.setattr(limits, "DAILY_CAP", 1)
    body = request_body()
    target, _, name = path.rpartition(".")
    del (body[target] if target else body)[name]
    assert post(base, body)[0] == 400
    assert post(base, request_body())[0] == 200 and len(calls) == 1


# --- the page's own values are all accepted ----------------------------------------------------

def test_every_role_the_page_draws_is_accepted():
    source = (WEB / "components/footsteps/layers/peopleGen.ts").read_text()
    drawn = set()
    for name in ("BAND_ROLES", "CAMP_ROLES", "VILLAGE_ROLES"):
        block = re.search(rf"const {name} = \[(.*?)\];", source, re.S).group(1)
        drawn |= set(re.findall(r"'([^']+)'", block))
    drawn |= set(re.findall(r"return '([^']+)';", source[source.index("function role("):source.index("groupSeed =")]))
    assert drawn == set(page_requests.ROLES)


def test_the_confidence_notes_are_the_ones_the_page_shows():
    source = "".join((WEB / f).read_text() for f in ("components/footsteps/layers/grounding.ts", "lib/provenance.ts")).replace("\\'", "'")
    for key, note in page_requests.DATA_NOTES.items():
        text = note.removeprefix(f"{page_requests.ADJUSTED_LABEL}: ")
        assert text in source, key
    assert f"'{page_requests.ADJUSTED_LABEL}'" in (WEB / "lib/provenance.ts").read_text()


@pytest.mark.parametrize("year, age, kind, density, lon", [
    (atlas_record.FIRST_YEAR, 0, 0, "band", -180), (-10001, 4, 3, "unknown", 180), (-10000, 100, 1, "village", 181.5),
    (0, 12, 1, "glow", -200), (atlas_record.LAST_YEAR, 50, 3, "village", 0), (2025, 30, 1, "village", 0),
])
def test_the_ends_of_every_range_are_accepted(server, year, age, kind, density, lon):
    base, _ = server
    body = request_body(year=year, lon=lon, densityClass=density, cellPeople=0, neighbourhoodPeople=45_000_000,
                        person={"age": age, "groupKind": kind, "groupPeople": 5_000_000.0})
    assert post(base, body)[0] == 200


def test_a_year_past_the_atlas_gets_its_own_day_without_a_record(server):
    base, calls = server
    for year in (1987, 2025):
        assert post(base, request_body(year=year))[0] == 200
    assert [facts(c)["year"] for c in calls] == ["1985 CE", "2025 CE"]
    assert not any("what_we_know_about_this_region_and_era" in facts(c) for c in calls)


@pytest.mark.parametrize("year, note", [(1900, "recent"), (1950, "blend"), (1975, "blend"), (1980, "ghs"), (2025, "ghs")])
def test_a_day_past_hyde_is_not_told_its_counts_are_hydes(year, note):
    day = page_requests.parse_day(request_body(year=year))
    assert day.data_note == note
    assert page_requests.DATA_NOTES[note] in day_prompt.prompt(day, None, day_api.LIBRARY)


def test_the_last_accepted_year_is_the_last_the_page_reaches():
    source = (WEB / "lib/constants.ts").read_text()
    years = re.search(r"MODERN_YEARS: readonly number\[\] = \[(.*?)\];", source).group(1)
    assert page_requests.LAST_DAY_YEAR == max(int(y) for y in years.split(","))


# --- budgets ------------------------------------------------------------------------------------

def test_days_and_gap_fills_have_separate_daily_caps(server, monkeypatch):
    base, calls = server
    monkeypatch.setattr(limits, "DAILY_CAP", 1)
    monkeypatch.setattr(limits, "GAPFILL_DAILY_CAP", 1)
    assert gapfill(base)["gapfill"] == "generated"
    assert gapfill(base, "lat=48&lon=2&year=1500")["gapfill"] == "capped"
    assert post(base, request_body())[0] == 200
    assert post(base, request_body(cellPeople=12000))[0] == 429
    assert [c["name"] for c in calls] == ["anthropology_gapfill", "day_in_the_life"]


def test_gap_fills_do_not_count_against_a_visitors_days(server, monkeypatch):
    base, _ = server
    monkeypatch.setattr(limits, "PER_IP_PER_HOUR", 1)
    assert gapfill(base)["gapfill"] == "generated"
    assert post(base, request_body())[0] == 200
    assert post(base, request_body(cellPeople=12000))[0] == 429


# --- connections --------------------------------------------------------------------------------

def read_all(sock: socket.socket) -> bytes:
    out = b""
    while chunk := sock.recv(4096):
        out += chunk
    return out


@pytest.mark.parametrize("length", ["-1", "0", "1000000"])
def test_a_body_length_outside_the_limit_is_refused_at_once(server, length):
    base, _ = server
    port = int(base.rsplit(":", 1)[1])
    with socket.create_connection(("127.0.0.1", port), timeout=SOCKET_WAIT_S) as sock:
        sock.sendall(f"POST /api/day HTTP/1.1\r\nHost: x\r\nContent-Length: {length}\r\n\r\n{{}}".encode())
        assert read_all(sock).startswith(b"HTTP/1.0 400")


def test_a_connection_that_stops_sending_is_dropped(tmp_path, monkeypatch):
    monkeypatch.setattr(day_api.Handler, "timeout", 0.2)
    httpd, _ = start(monkeypatch, tmp_path)
    try:
        with socket.create_connection(("127.0.0.1", httpd.server_port), timeout=SOCKET_WAIT_S) as sock:
            sock.sendall(b"POST /api/day HTTP/1.1\r\n")
            assert read_all(sock) == b""  # closed by the server, well before SOCKET_WAIT_S
    finally:
        httpd.shutdown()
        httpd.server_close()


def test_connections_past_the_thread_limit_are_turned_away(tmp_path, monkeypatch):
    httpd, _ = start(monkeypatch, tmp_path, max_threads=1)
    address = ("127.0.0.1", httpd.server_port)
    health = b"GET /api/day/health HTTP/1.1\r\nHost: x\r\n\r\n"
    try:
        with socket.create_connection(address, timeout=SOCKET_WAIT_S) as busy:
            busy.sendall(b"GET /api/day/health HTTP/1.1\r\n")  # holds the only thread
            with socket.create_connection(address, timeout=SOCKET_WAIT_S) as extra:
                assert read_all(extra).startswith(b"HTTP/1.0 503")
            busy.sendall(b"Host: x\r\n\r\n")
            assert read_all(busy).startswith(b"HTTP/1.0 200")
        # The thread is free again once its request ends.
        for _ in range(50):
            with socket.create_connection(address, timeout=SOCKET_WAIT_S) as after:
                after.sendall(health)
                reply = read_all(after)
            if reply.startswith(b"HTTP/1.0 200"):
                break
            threading.Event().wait(0.05)
        assert reply.startswith(b"HTTP/1.0 200")
    finally:
        httpd.shutdown()
        httpd.server_close()
