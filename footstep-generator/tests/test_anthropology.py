"""Anthropology atlas: record schema and source tagging, builder aggregation, and the
GET /api/anthropology endpoint driven over HTTP with a stubbed model."""
import json
import sys
import threading
import urllib.error
import urllib.request
from datetime import date
from http.server import ThreadingHTTPServer
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
API = ROOT / "deploy" / "budgie" / "api"
sys.path.insert(0, str(API))
sys.path.insert(0, str(ROOT / "footstep-generator" / "anthropology"))
sys.path.insert(0, str(ROOT / "footstep-generator"))
import atlas  # noqa: E402
import atlas_measured  # noqa: E402
import atlas_record  # noqa: E402
import budget  # noqa: E402
import build  # noqa: E402
from atlas_build import fill  # noqa: E402
import day_api  # noqa: E402
import day_prompt  # noqa: E402
import gapfill  # noqa: E402
import grid_image  # noqa: E402
import limits  # noqa: E402
import openrouter  # noqa: E402
import page_requests  # noqa: E402
from tests import whole_answers  # noqa: E402
import store  # noqa: E402
import world_corrections  # noqa: E402

REAL = atlas.Atlas.load(API / "anthropology.json.gz")
DATASETS = {atlas_record.HYDE, atlas_record.EA, atlas_record.TEOW, atlas_record.SESHAT, atlas_record.PREHISTORY, atlas_record.CULTURES, atlas_record.BIOME_PREY,
            atlas_record.KRAPP, atlas_record.BEYER, atlas_record.PHYLACINE, atlas_record.GLOTTOLOG}

FILL = {
    "dwelling": {"phrase": "hide tent", "material": "hides"},
    "clothing": {"garments": ["cloak"], "materials": ["hide"], "palette": ["#8b5a2b", "not-a-colour", "#d2b48c"]},
    "hair_adornment": {"styles": ["braids"], "ornaments": ["shell beads"], "body_paint": "red ochre"},
    "tools_by_role": [{"role": "forager", "items": ["digging stick", "net bag"]}],
    "diet": ["tubers", "game"],
    "skin_hair": {"skin_palette": ["#8d5524", "#c68642"], "hair_palette": ["#1b1b1b"], "note": "broad range"},
    "climate": "hot savanna",
    "technology": ["stone tools"],
}


def assert_record_shape(record: dict) -> None:
    assert set(record["fields"]) == set(atlas_record.FIELDS)
    for name, f in [*record["fields"].items(), ("confidence", record["confidence"])]:
        assert isinstance(f["source"], str) and f["source"], name
        assert (f["value"] is None) == (f["source"] == atlas_record.NONE), name
        if f["source"] not in (atlas_record.NONE, atlas_record.MODEL, "derived"):
            assert set(f["source"].split("; ")) <= DATASETS, (name, f["source"])
    assert record["fields"]["subsistence"]["value"]["way"] in atlas_record.SUBSISTENCE
    assert record["fields"]["settlement"]["value"]["type"] in atlas_record.SETTLEMENT
    assert record["confidence"]["value"] in ("high", "medium", "low")


# --- bucketing ------------------------------------------------------------------------------

@pytest.mark.parametrize("year, era", [(-10000, -10000), (-9999, -10000), (-2500, -3000), (-1, -1000),
                                       (0, 0), (99, 0), (1850, 1800), (1900, 1900),
                                       (-10001, -11000), (-11000, -11000), (-43500, -44000), (-100000, -100000)])
def test_era_buckets_are_1000_years_bce_and_100_years_ce(year, era):
    assert atlas_record.era_of(year) == era
    assert era in atlas_record.ERAS or era in atlas_record.DEEP_ERAS


@pytest.mark.parametrize("year", [-100001, 1901])
def test_years_outside_the_data_are_refused(year):
    with pytest.raises(ValueError):
        atlas_record.era_of(year)


@pytest.mark.parametrize("lat, lon, key", [(0, 0, "0,0"), (-0.1, -0.1, "-5,-5"), (90, 180, "85,175"),
                                           (-90, -180, "-90,-180"), (51.5, -0.1, "50,-5")])
def test_cells_are_5_degree_south_west_corners(lat, lon, key):
    assert atlas_record.cell_of(lat, lon) == key


# --- rules ----------------------------------------------------------------------------------

@pytest.mark.parametrize("people, land, crop, graze, settled, way", [
    (0, 1000, 0, 0, 0, "uninhabited"),
    (100, 1000, 0, 0, 0, "foraging"),
    (100_000, 100_000, 0.02, 0.01, 0, "farming"),   # 2 ha cropland per person
    (100_000, 100_000, 0.0005, 0.01, 0, "foraging"),  # 0.05 ha: a garden, not farming
    (100_000, 100_000, 0.2, 0.1, 0, "mixed"),
    (100_000, 100_000, 0.005, 0.5, 0, "herding"),   # grazing 100x cropland
    (100, 100_000, 0, 0.3, 0, "herding"),
    (17_500, 500, 0, 0, 1, "farming"),              # no land use, but the map draws them settled
    (17_500, 500, 0, 0, 0.4, "foraging"),           # most of them are not
    (100, 100_000, 0, 0.3, 1, "herding"),           # recorded grazing still says herding
])
def test_way_of_life_from_hyde_land_use(people, land, crop, graze, settled, way):
    assert atlas_measured.way_of_life(people, land, crop, graze, settled) == way


# The person cards sum up a 5-degree cell by way_of_life; the map classes each 5' cell by classifyCell (lib/waysOfLife.ts, ported in
# world_corrections). On a 5-degree cell that is the same all over, both can answer. They are meant to differ in part (mixed farming,
# thin land use), by this much. If this fails, one set of limits was edited alone: change the other, or record the new share here.
PEOPLE_PER_CELL = (5, 20, 60, 149, 150, 400, 599, 600, 5_000)
CROP_SHARES = GRAZING_SHARES = (0, 0.004, 0.005, 0.01, 0.02, 0.05, 0.1, 0.3)
CELL_KM2 = 80
CELLS = 60 * 60  # 5' cells in a 5-degree cell
NAMES = {world_corrections.FORAGER: "foragers", world_corrections.FARMER: "farmers", world_corrections.HERDER: "herders"}
# (on the card, on the map): how many of the 576 mixes
RECORDED_DIFFERENCES = {
    ("herders", "farmers"): 55,  # crowded grazing land: mixed farming on the map
    ("farmers", "herders"): 28,
    ("farmers", "foragers"): 20,  # few people: even a trace of cropland is 0.1 ha each
    ("foragers", "farmers"): 10,
    ("foragers", "herders"): 4,  # grazing from 2% on the map, 5% on the card
}
MAP_WAY = {"foraging": world_corrections.FORAGER, "farming": world_corrections.FARMER, "mixed": world_corrections.FARMER, "herding": world_corrections.HERDER}


def test_the_atlas_reads_a_uniform_cell_as_the_map_does_but_for_a_recorded_share():
    differ = {}
    for people in PEOPLE_PER_CELL:
        for crop in CROP_SHARES:
            for graze in GRAZING_SHARES:
                settled = float(people >= world_corrections.classification()["settled_min_cell"])
                card = MAP_WAY[atlas_measured.way_of_life(people * CELLS, CELL_KM2 * CELLS, crop, graze, settled)]
                yes, no = np.array([True]), np.array([False])
                on_map = int(world_corrections.classify_cells(np.array([people]), np.array([crop]), np.array([graze]), yes, yes, no, no)[0])
                if card != on_map:
                    pair = NAMES[card], NAMES[on_map]
                    differ[pair] = differ.get(pair, 0) + 1
    assert differ == RECORDED_DIFFERENCES


# --- the real atlas -------------------------------------------------------------------------

def test_every_land_cell_and_era_has_a_sourced_record():
    assert len(REAL.cells) > 800
    for key in REAL.cells:
        lat, lon = (int(v) + 2.5 for v in key.split(","))
        for era in atlas_record.ERAS:
            record = REAL.record(lat, lon, era)
            assert_record_shape(record)
            assert record["fields"]["subsistence"]["source"].startswith(atlas_record.HYDE)


def test_open_ocean_has_no_record():
    assert REAL.record(0, -160, 1900) is None


def test_known_places_read_as_expected():
    meso = REAL.record(32.5, 44.4, -2500)["fields"]
    assert meso["subsistence"]["value"]["way"] == "farming"
    assert meso["polity"]["source"] == atlas_record.SESHAT and "Akkadian Empire" in meso["polity"]["value"]["names"]
    assert "bronze" in meso["technology"]["value"]
    assert REAL.record(-20, 21, -8000)["fields"]["subsistence"]["value"]["way"] == "foraging"
    assert REAL.record(-20, 21, -8000)["confidence"]["value"] == "low"


def test_analogues_from_the_ethnographic_present_say_so():
    dwelling = REAL.record(-20, 21, -8000)["fields"]["dwelling"]
    assert dwelling["source"] == atlas_record.EA
    assert "analogue" in dwelling["note"]


# --- gap-fill merge -------------------------------------------------------------------------

def test_gapfill_fills_only_unknown_fields_and_tags_them_model():
    record = REAL.record(32.5, 44.4, -2500)
    merged = gapfill.merge(record, FILL)
    assert_record_shape(merged)
    for name in atlas_record.FIELDS:
        before, after = record["fields"][name], merged["fields"][name]
        if before["source"] != atlas_record.NONE:
            assert after == before, name  # data always wins
        elif name in gapfill.MODEL_FIELDS:
            assert after["source"] == atlas_record.MODEL, name
    assert merged["fields"]["polity"] == record["fields"]["polity"]
    assert merged["fields"]["clothing"]["value"]["palette"] == ["#8b5a2b", "#d2b48c"]


def test_polity_is_never_model_filled():
    record = REAL.record(-20, 21, -8000)
    assert record["fields"]["polity"]["source"] == atlas_record.NONE
    assert gapfill.merge(record, {**FILL, "polity": "Made-up Kingdom"})["fields"]["polity"]["source"] == atlas_record.NONE


def test_gapfill_prompt_lists_real_facts_and_the_gaps():
    text = gapfill.prompt(REAL.record(-20, 21, -8000))
    assert atlas_record.HYDE in text and "clothing" in text and "skin_hair" in text


# --- builder --------------------------------------------------------------------------------

def test_aggregate_cells_sums_people_and_weights_shares_by_land():
    people = np.array([[10.0, 0, 0, 0], [30, 0, 0, 0]])
    landuse = np.zeros((2, 4, 3))
    landuse[0, 0, 0] = 1.0  # one fully cropped pixel
    land = np.array([[True, True, False, False], [True, True, False, False]])
    settled = np.where(people >= 30, people, 0)
    out = fill.aggregate_cells(people, landuse, land, np.full((2, 1), 2.0), cell_px=2, settled=settled)
    assert out.shape == (1, 2, 7)
    assert out[0, 0, 6] == pytest.approx(30 / 40) and out[0, 1, 6] == 0  # share of the people, 0 where nobody is
    assert out[0, 0, 0] == 40 and out[0, 0, 1] == 8  # 4 land pixels of 2 km2
    assert out[0, 0, 2] == pytest.approx(0.25)  # 2 of 8 km2 cropped
    assert out[0, 0, 5] == pytest.approx((10 * 5 + 30 * 15) / 40)  # people-weighted density
    assert out[0, 1, 1] == 0  # no land: the builder drops this cell


PARIS = (48.85, 2.35)


class WorldWithOnlyParis:
    """The published images of a world where HYDE has people in Paris and nowhere else, Tahiti and the other islands included."""

    def __init__(self):
        self.row, self.col = int((90 - PARIS[0]) * 12), int((PARIS[1] + 180) * 12)  # 5' cells

    def people(self, year):
        people = np.zeros((2160, 4320))
        people[self.row, self.col] = 5_000
        return people

    def landuse(self, year):
        landuse = np.zeros((2160, 4320, 3), dtype=np.float32)
        landuse[self.row, self.col, 0] = 0.5
        return landuse


def tahiti_and_paris_keys():
    tahiti = next(i for i in world_corrections.corrections()["missing_islands"] if i["name"].startswith("Society"))
    islands = {atlas_record.cell_of(lat, lon) for lon, lat in tahiti["centres"]}
    return tahiti, islands, atlas_record.cell_of(*PARIS)


def test_islands_the_map_fills_get_an_atlas_cell_though_hyde_leaves_them_empty(monkeypatch):
    monkeypatch.setattr(atlas_record, "ERAS", [1500, 1700])
    tahiti, island_keys, paris_key = tahiti_and_paris_keys()
    cells = fill.hyde_cells(WorldWithOnlyParis())
    assert paris_key in cells and island_keys <= set(cells)
    people_1700 = sum(cells[key][1][0] for key in island_keys)
    # The map stores the island's count as the image stores people (one level a cell): within half a level, then rounded.
    half_level = np.expm1(grid_image.STEP / 2)
    assert people_1700 == pytest.approx(world_corrections.island_people_at(tahiti, 1700), rel=half_level, abs=len(island_keys))
    assert all(cells[key][0][0] > 0 for key in island_keys)  # 1500: people, as the map draws them
    assert not any(key in cells for key in (atlas_record.cell_of(0, -160), atlas_record.cell_of(60, -150)))  # open ocean stays out


def stub_cell_entries(cells):
    return {key: {"hyde": rows, "analogues": {}} for key, rows in cells.items()}, {"soc": {"name": "new society"}}


def test_refresh_people_adds_the_new_cells_and_updates_the_old_ones(monkeypatch):
    import languages  # noqa: PLC0415
    monkeypatch.setattr(atlas_record, "ERAS", [1500, 1700])
    monkeypatch.setattr(fill, "cell_entries", stub_cell_entries)
    monkeypatch.setattr(languages, "add_to", lambda atlas_, raw: atlas_)
    _, island_keys, paris_key = tahiti_and_paris_keys()
    stale = {"hyde": [[1, 1, 0, 0, 0, 0, 0]] * 2,"analogues": {"foraging": ["kept", 1]}}
    before = {"cells": {paris_key: stale}, "societies": {}, "built": "2000-01-01", "corrections": "old"}
    after = build.refresh_people(before, WorldWithOnlyParis())
    assert island_keys <= set(after["cells"]) and list(after["cells"]) == sorted(after["cells"])
    assert after["cells"][paris_key]["hyde"][0][0] == 5_000 and after["cells"][paris_key]["analogues"] == stale["analogues"]
    assert after["societies"] == {"soc": {"name": "new society"}}
    assert after["built"] == date.today().isoformat() and after["corrections"] == world_corrections.tables_digest()


def test_refresh_people_refuses_a_cell_that_has_gone_from_the_images(monkeypatch):
    monkeypatch.setattr(atlas_record, "ERAS", [1500, 1700])
    gone = {"cells": {"-60,0": {"hyde": []}}, "societies": {}}
    with pytest.raises(SystemExit):
        build.refresh_people(gone, WorldWithOnlyParis())


def test_corrected_people_reach_the_committed_atlas():
    """End to end: the islands the map draws have person cards, with the people the map draws."""
    tahiti, island_keys, _ = tahiti_and_paris_keys()
    for key in island_keys:
        assert key in REAL.cells
    people = sum(REAL.cells[key]["hyde"][atlas_record.ERAS.index(1700)][0] for key in island_keys)
    assert people == pytest.approx(world_corrections.island_people_at(tahiti, 1700), rel=0.01)
    for name, lat, lon in [("Tahiti", -17.6, -149.5), ("Marquesas", -9.4, -139.5), ("Rapa Nui", -27.1, -109.4), ("Azores", 38.7, -27.2)]:
        record = REAL.record(lat, lon, 1700)
        assert record is not None, f"{name}: no atlas cell"
        assert record["fields"]["settlement"]["value"]["people_in_cell"] > 0, name
    assert REAL.record(-17.6, -149.5, 1000)["fields"]["settlement"]["value"]["people_in_cell"] == 0  # before its first settlers


@pytest.mark.parametrize("name, lat, lon, year", [
    # HYDE records no land use on these islands, so only the number of people says how they lived
    ("Tahiti", -17.6, -149.5, 1700), ("Raiatea", -16.8, -151.4, 1700), ("Marquesas", -9.4, -139.5, 1700),
    ("Rapa Nui", -27.1, -109.4, 1700), ("Azores", 38.7, -27.2, 1700), ("Azores", 38.7, -27.2, 1500),
])
def test_crowded_islands_without_land_use_read_farming_as_the_map_draws_them(name, lat, lon, year):
    fields = REAL.record(lat, lon, year)["fields"]
    assert fields["subsistence"]["value"]["way"] == "farming", name
    assert "no cropland" in fields["subsistence"]["note"]
    assert fields["settlement"]["value"]["type"] == "village"


def test_ethnographic_codes_decode_to_phrases():
    assert fill.dwelling({"EA079": 2, "EA081": 5, "EA083": 5}) == {
        "phrase": "circular house, walls of hides or skins, roof of hides or skins", "material": "hides or skins"}
    assert fill.diet({"EA029": 6, "EA040": 7, "EA041": 2}) == ["cereal grains", "meat from cattle, yaks or water buffalo", "milk"]
    assert fill.way_class({"EA001": 8, "EA002": 2, "EA003": 0, "EA004": 0, "EA005": 0}) == "foraging"


# --- HTTP endpoint --------------------------------------------------------------------------

@pytest.fixture
def server(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "days.db"))
    monkeypatch.setattr(budget, "_ip_hits", {})
    calls = []

    def fake_model(system, user, schema, name):
        calls.append({"system": system, "user": user, "name": name})
        if name == "anthropology_gapfill":
            return FILL, "test/haiku"
        return whole_answers.day(), "test/haiku"

    monkeypatch.setattr(openrouter, "call_model", fake_model)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), day_api.Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}", calls
    httpd.shutdown()


def get(url: str) -> tuple[int, dict]:
    try:
        with urllib.request.urlopen(url) as res:
            return res.status, json.load(res)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def test_endpoint_without_key_returns_real_fields_and_no_model(server, monkeypatch):
    base, calls = server
    monkeypatch.delenv(openrouter.KEY_ENV, raising=False)
    status, body = get(f"{base}/api/anthropology?lat=-20&lon=21&year=1900")
    assert status == 200 and body["gapfill"] == "off" and not calls
    assert_record_shape(body)
    assert atlas_record.HYDE in body["sources"] and "licence" in body["sources"][atlas_record.EA]


def test_endpoint_gapfills_once_then_serves_from_cache(server, monkeypatch):
    base, calls = server
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    status, first = get(f"{base}/api/anthropology?lat=-20&lon=21&year=-7500")
    assert status == 200 and first["gapfill"] == "generated"
    assert_record_shape(first)
    assert first["fields"]["clothing"]["source"] == atlas_record.MODEL
    _, again = get(f"{base}/api/anthropology?lat=-18&lon=24&year=-7100")  # same cell and era
    assert again["gapfill"] == "cached" and again["fields"] == first["fields"]
    assert len(calls) == 1 and calls[0]["name"] == "anthropology_gapfill"


def test_endpoint_fill_0_never_calls_the_model_but_still_serves_the_languages(server, monkeypatch):
    base, calls = server
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    status, body = get(f"{base}/api/anthropology?lat=15&lon=-100&year=1500&fill=0")
    assert status == 200 and body["gapfill"] == "skipped" and not calls
    assert_record_shape(body)
    assert body["fields"]["languages"]["source"] == atlas_record.GLOTTOLOG
    assert atlas_record.GLOTTOLOG in body["sources"] and body["sources"][atlas_record.GLOTTOLOG]["licence"].startswith("CC BY 4.0")


def test_endpoint_respects_the_gapfill_daily_cap(server, monkeypatch):
    base, calls = server
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    monkeypatch.setattr(limits, "GAPFILL_DAILY_CAP", 0)
    status, body = get(f"{base}/api/anthropology?lat=-20&lon=21&year=1900")
    assert status == 200 and body["gapfill"] == "capped" and not calls
    assert body["fields"]["subsistence"]["source"] == atlas_record.HYDE


@pytest.mark.parametrize("query, code", [("lat=0&lon=-160&year=1900", 404), ("lat=0&lon=0", 400),
                                         ("lat=95&lon=0&year=0", 400), ("lat=0&lon=0&year=1950", 400),
                                         ("lat=x&lon=0&year=0", 400)])
def test_endpoint_rejects_bad_input_and_open_ocean(server, query, code):
    base, _ = server
    assert get(f"{base}/api/anthropology?{query}")[0] == code


def test_day_prompt_carries_the_record_and_keeps_its_cache_key(server, monkeypatch):
    base, calls = server
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    f = {"lat": 32.5, "lon": 44.4, "year": -2500, "cellPeople": 900, "neighbourhoodPeople": 5000,
         "densityClass": "village", "person": {"age": 30, "female": True, "role": "potter", "groupKind": 1,
                                               "groupPeople": 200}}
    key_before = day_prompt.cache_key(page_requests.parse_day(f))
    req = urllib.request.Request(f"{base}/api/day", data=json.dumps(f).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as res:
        assert res.status == 200
    user = calls[-1]["user"]
    facts = json.loads(user.split("\n\n", 1)[1])["what_we_know_about_this_region_and_era"]
    assert facts["polity"]["source"] == atlas_record.SESHAT and facts["subsistence"]["source"] == atlas_record.HYDE
    assert day_prompt.cache_key(page_requests.parse_day(f)) == key_before
