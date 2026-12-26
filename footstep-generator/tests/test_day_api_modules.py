"""The day API's modules called directly, with no server: what each request is answered with (cache, key, caps,
model), the model call, and the layout that keeps request handling apart from content."""
import ast
import io
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
API = ROOT / "deploy" / "budgie" / "api"
sys.path.insert(0, str(API))
import answers  # noqa: E402
import atlas_record  # noqa: E402
import budget  # noqa: E402
import gapfill  # noqa: E402
import library  # noqa: E402
import limits  # noqa: E402
import openrouter  # noqa: E402
import page_requests  # noqa: E402
import store  # noqa: E402
from tests import whole_answers  # noqa: E402

LIBRARY = library.load()
# The same limit footsteps-web/lib/guards/fileSize.test.ts sets for app source (that check does not read Python).
MAX_SOURCE_BYTES = 25 * 1024
IP = "1.2.3.4"


@pytest.fixture
def model(tmp_path, monkeypatch):
    """A keyed server's storage and caps, with the model stubbed; the list is the calls it got."""
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "days.db"))
    monkeypatch.setattr(budget, "_ip_hits", {})
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    calls = []

    def fake(_system, _user, _schema, name):
        calls.append(name)
        if name == gapfill.SCHEMA_NAME:
            return whole_answers.fill(climate="model weather", diet=["tubers"]), "test/model"
        return whole_answers.day(f"day {len(calls)}"), "test/model"

    monkeypatch.setattr(openrouter, "call_model", fake)
    return calls


def asked(**over) -> page_requests.Day:
    return page_requests.parse_day({
        "lat": -20, "lon": 21, "year": -7500, "cellPeople": 900, "neighbourhoodPeople": 5000, "densityClass": "band",
        "person": {"age": 30, "female": True, "role": "gatherer", "groupKind": 0, "groupPeople": 40}, **over})


def place(lat=-20, lon=21, year=-7500, fill=True) -> page_requests.Place:
    return page_requests.Place(lat, lon, year, fill)


def look_up(**over) -> dict:
    return answers.anthropology(LIBRARY, store.db(), place(**over), IP)


def broken_model(*_):
    raise OSError("no network")


# --- a day ----------------------------------------------------------------------------------------

def test_a_day_is_generated_once_then_served_from_the_cache(model):
    first = answers.day(LIBRARY, store.db(), asked(), IP)
    again = answers.day(LIBRARY, store.db(), asked(), IP)
    assert first == {**whole_answers.day("day 1"), "model": "test/model", "cached": False}
    assert again == {**first, "cached": True} and len(model) == 1


def test_a_gap_fill_changes_the_day_that_is_asked_for(model):
    answers.day(LIBRARY, store.db(), asked(), IP)
    look_up()
    assert answers.day(LIBRARY, store.db(), asked(), IP)["cached"] is False
    assert model == ["day_in_the_life", "anthropology_gapfill", "day_in_the_life"]


def test_without_a_key_a_day_is_a_placeholder_and_costs_nothing(model, monkeypatch):
    monkeypatch.delenv(openrouter.KEY_ENV)
    body = answers.day(LIBRARY, store.db(), asked(), IP)
    assert body["model"] == "demo" and not model and not budget._ip_hits
    assert store.db().execute("select count(*) from days").fetchone() == (0,)


def test_a_day_past_the_cap_is_refused_but_a_cached_one_is_still_served(model, monkeypatch):
    monkeypatch.setattr(limits, "DAILY_CAP", 1)
    answers.day(LIBRARY, store.db(), asked(), IP)
    with pytest.raises(answers.Capped, match="Today's budget"):
        answers.day(LIBRARY, store.db(), asked(cellPeople=12000), IP)
    assert answers.day(LIBRARY, store.db(), asked(), IP)["cached"] is True and len(model) == 1


def test_a_failed_day_is_not_cached(model, monkeypatch):
    monkeypatch.setattr(openrouter, "call_model", broken_model)
    with pytest.raises(answers.ModelFailed):
        answers.day(LIBRARY, store.db(), asked(), IP)
    assert store.db().execute("select count(*) from days").fetchone() == (0,)


# --- an atlas record ------------------------------------------------------------------------------

def test_a_record_is_gap_filled_once_and_carries_its_sources(model):
    first, again = look_up(), look_up()
    assert first["gapfill"] == "generated" and again["gapfill"] == "cached" and len(model) == 1
    assert first["fields"] == again["fields"] and first["sources"] == LIBRARY.atlas.sources
    assert first["fields"]["diet"] == {"value": ["tubers"], "source": atlas_record.MODEL}


def test_open_ocean_has_no_record(model):
    assert look_up(lat=0, lon=-160, year=1900) is None and not model


@pytest.mark.parametrize("outcome, arrange", [
    ("skipped", lambda patch: None),
    ("none-needed", lambda patch: patch.setattr(gapfill, "needed", lambda record: False)),
    ("off", lambda patch: patch.delenv(openrouter.KEY_ENV)),
    ("capped", lambda patch: patch.setattr(limits, "GAPFILL_DAILY_CAP", 0)),
    ("failed", lambda patch: patch.setattr(openrouter, "call_model", broken_model)),
])
def test_a_record_that_cannot_be_filled_is_served_as_it_is(model, monkeypatch, outcome, arrange):
    arrange(monkeypatch)
    body = look_up(fill=outcome != "skipped")
    assert body["gapfill"] == outcome and not model
    assert body["fields"] == LIBRARY.atlas.record(-20, 21, -7500)["fields"]
    assert store.db().execute("select count(*) from anthro").fetchone() == (0,)


# --- requests and caps ----------------------------------------------------------------------------

@pytest.mark.parametrize("query, fill", [("", True), ("&fill=1", True), ("&fill=0", False), ("&fill=no", True)])
def test_only_fill_0_keeps_the_model_out(query, fill):
    assert page_requests.parse_place(f"lat=-20&lon=21&year=-7500{query}") == place(fill=fill)


@pytest.mark.parametrize("query", ["", "lat=0&lon=0", "lat=91&lon=0&year=0", "lat=0&lon=0&year=1901",
                                   "lat=0&lon=0&year=1.5"])
def test_a_place_query_outside_the_atlas_is_refused(query):
    with pytest.raises((KeyError, ValueError)):
        page_requests.parse_place(query)


def test_each_visitor_has_an_hourly_limit_per_kind(model, monkeypatch):
    monkeypatch.setattr(limits, "PER_IP_PER_HOUR", 1)
    con = store.db()
    assert budget.reserve_generation(con, IP, "day") is None
    assert "this hour" in budget.reserve_generation(con, IP, "day")
    assert budget.reserve_generation(con, IP, "gapfill") is None
    assert budget.reserve_generation(con, "5.6.7.8", "day") is None


# --- the model call -------------------------------------------------------------------------------

def reply(monkeypatch, choice: dict, **body) -> list:
    sent = []
    monkeypatch.setenv(openrouter.KEY_ENV, "secret")
    monkeypatch.setattr(openrouter.urllib.request, "urlopen", lambda req, timeout: sent.append(req) or io.BytesIO(
        json.dumps({"choices": [choice], **body}).encode()))
    return sent


def test_the_model_is_asked_for_the_schema_with_a_fallback(monkeypatch):
    sent = reply(monkeypatch, {"message": {"content": '{"a": 1}'}}, model="used/model")
    assert openrouter.call_model("system words", "user words", {"type": "object"}, "n") == ({"a": 1}, "used/model")
    payload = json.loads(sent[0].data)
    assert payload["models"] == [openrouter.MODEL, openrouter.FALLBACK_MODEL]
    assert payload["response_format"]["json_schema"] == {"name": "n", "strict": True, "schema": {"type": "object"}}
    assert [m["content"] for m in payload["messages"]] == ["system words", "user words"]
    assert sent[0].get_header("Authorization") == "Bearer secret"


@pytest.mark.parametrize("reason", ["content_filter", "refusal"])
def test_a_declined_request_is_an_error(monkeypatch, reason):
    reply(monkeypatch, {"finish_reason": reason, "message": {"content": "{}"}})
    with pytest.raises(RuntimeError, match="declined"):
        openrouter.call_model("s", "u", {}, "n")


# --- the layout -----------------------------------------------------------------------------------

# What request handling may use: it parses, asks answers.py and sends. Prompts, gap-fills, grounding and atlas
# rules are reached only through answers.py.
REQUEST_HANDLING = "day_api"
HANDLING_MAY_USE = {"answers", "atlas_record", "library", "limits", "openrouter", "page_requests", "store"}


def imports(module: Path) -> set[str]:
    names = set()
    for node in ast.walk(ast.parse(module.read_text())):
        if isinstance(node, ast.Import):
            names |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            names.add(node.module)
    return names


def test_request_handling_and_content_stay_apart():
    modules = {path.stem: imports(path) for path in API.glob("*.py")}
    assert modules[REQUEST_HANDLING] & set(modules) <= HANDLING_MAY_USE
    for name, used in modules.items():
        if name != REQUEST_HANDLING:
            assert not used & {REQUEST_HANDLING, "http.server"}, f"{name} handles requests: that is day_api.py's job"


def test_no_api_module_grows_past_the_source_size_limit():
    """day_api.py and atlas.py reached about 30 KB each. Past the limit, split by what changes together."""
    sizes = {p.name: p.stat().st_size for p in API.glob("*.py")}
    assert len(sizes) > 12  # the walk found the modules
    assert {name: size for name, size in sizes.items() if size > MAX_SOURCE_BYTES} == {}
