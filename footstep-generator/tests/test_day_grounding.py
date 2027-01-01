"""The day API prompt builder: nearest recorded societies and measured hours in the facts, the token
budget, no work assigned by sex, and the deploy image shipping every file the prompt needs."""
import json
import random
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
API = ROOT / "deploy" / "budgie" / "api"
sys.path.insert(0, str(API))
sys.path.insert(0, str(ROOT / "footstep-generator" / "anthropology"))
import analogs  # noqa: E402
import answers  # noqa: E402
import atlas_record  # noqa: E402
import budget  # noqa: E402
import day_prompt  # noqa: E402
import grounding  # noqa: E402
import library  # noqa: E402
import limits  # noqa: E402
import openrouter  # noqa: E402
import page_requests  # noqa: E402
import store  # noqa: E402
import time_use as time_use_build  # noqa: E402
from tests import whole_answers  # noqa: E402

LIBRARY = library.load()
SEX_WORDS = re.compile(r"\b(men|women|man|woman|male|female|sex|sexes|girls|boys)\b", re.I)


def request(lat: float, lon: float, year: int, **person) -> dict:
    return {"lat": lat, "lon": lon, "year": year, "cellPeople": 900, "neighbourhoodPeople": 5000,
            "densityClass": "band",
            "person": {"age": 30, "female": True, "role": "gatherer", "groupKind": 0, "groupPeople": 40, **person}}


def prompt_for(f: dict) -> str:
    day = page_requests.parse_day(f)
    return day_prompt.prompt(day, LIBRARY.atlas.record(day.lat, day.lon, day.year), LIBRARY)


def facts_of(f: dict) -> dict:
    return json.loads(prompt_for(f).split("\n\n", 1)[1])


KALAHARI = grounding.Setting("foraging", -17.5, 22.5, -6000, "Tropical xerophytic shrubland", 22.0, 250.0)


# --- decade labels ---------------------------------------------------------------------------

@pytest.mark.parametrize("year, label", [(1938, "1930s"), (1950, "1950s"), (1800, "1800s"), (-2000, "2000 BCE"),
                                         (None, "date unknown")])
def test_decade_label(year, label):
    assert grounding.decade_label(year) == label


# --- nearest recorded societies --------------------------------------------------------------

def test_analog_facts_cite_each_society_with_its_record_decade_and_carry_the_caveat():
    out = grounding.analog_facts(LIBRARY.ethnography, KALAHARI)
    assert out["caveat"] == analogs.CAVEAT
    assert len(out["societies"]) == grounding.ANALOGS_SHOWN
    scores = [s["similarity_0_to_1"] for s in out["societies"]]
    assert scores == sorted(scores, reverse=True)
    for s in out["societies"]:
        assert re.fullmatch(r"like the .+ \(recorded \d{4}s\)", s["cite_as"])
        assert s["years_after_this_day"] > 1000  # recorded millennia after this day: the prompt says so
        assert 0 < len(s["recorded_traits"]) <= grounding.MAX_TRAITS


def test_analog_facts_are_none_when_no_society_has_the_way_of_life():
    assert grounding.analog_facts({"societies": [], "variables": {}}, KALAHARI) is None


def test_historical_accounts_are_marked_and_not_called_ethnographic_present():
    city = grounding.Setting("urban", 31.5, 46.5, -2500, "Desert", 24.0, 170.0)
    out = grounding.analog_facts(LIBRARY.ethnography, city)
    assert any(s.get("kind_of_record") == "historical account" for s in out["societies"])


def test_no_sex_difference_reaches_the_analog_facts():
    for way in ("foraging", "farming", "herding", "fishing"):
        out = grounding.analog_facts(LIBRARY.ethnography, grounding.Setting(way, 5, 20, 1500))
        text = json.dumps({k: v for k, v in out.items() if k != "caveat"})
        assert not SEX_WORDS.search(text), (way, SEX_WORDS.search(text))


# --- measured hours --------------------------------------------------------------------------

def test_time_use_for_foragers_gives_ranged_hours_and_sources():
    out = grounding.time_use_facts(LIBRARY.time_use, "foraging")
    assert set(out["hours_per_day_adult"]) == {"food_getting", "domestic_chores", "social_leisure"}
    assert out["hours_per_day_adult"]["food_getting"].startswith("about 4 (studies range 2.2-6")
    assert any("Lee 1979" in c for c in out["sources"])
    assert "not Palaeolithic people" in out["measured_among"]


def test_mixed_farming_uses_the_farming_row_with_its_caution():
    farming = grounding.time_use_facts(LIBRARY.time_use, "farming")
    assert grounding.time_use_facts(LIBRARY.time_use, "mixed") == farming
    assert "not long-established farmers" in farming["measured_among"]
    assert "Do not generalise to ancient farmers" in farming["caution"]


@pytest.mark.parametrize("way", ["herding", "fishing", "urban", "uninhabited"])
def test_no_hours_for_a_way_of_life_no_study_measured(way):
    assert grounding.time_use_facts(LIBRARY.time_use, way) is None


def test_time_use_facts_never_mention_sex():
    for way in ("foraging", "farming"):
        assert not SEX_WORDS.search(json.dumps(grounding.time_use_facts(LIBRARY.time_use, way)))


def test_time_use_export_keeps_only_read_figures_and_drops_sex_notes():
    table = {"version": 1, "units": "hours_per_day_adult", "ways_of_life": {
        "foraging": {"summary": "s", "measured_among": "m", "sex_note": "women do more", "figures": {
            "food_getting": {"value": 4.0, "range": [2, 6], "cite": ["Lee"], "check": "secondary"},
            "sleep": {"value": 7.0, "range": [6, 8], "cite": [], "check": "recalled"},
            "travel": {"value": None, "range": None, "cite": [], "check": "none"}}},
        "herding": {"summary": "s", "measured_among": "m", "figures": {}}}}
    out = time_use_build.export(table)
    assert list(out["ways_of_life"]) == ["foraging"]  # herding has no figure: left out, not filled
    assert list(out["ways_of_life"]["foraging"]["figures"]) == ["food_getting"]
    assert "women" not in json.dumps(out)


def test_committed_time_use_json_matches_the_yaml():
    """Edit time_use.yaml, then rerun footstep-generator/anthropology/time_use.py."""
    table = yaml.safe_load(time_use_build.SOURCE.read_text())
    assert json.loads((API / "time_use.json").read_text()) == time_use_build.export(table)


# --- the prompt ------------------------------------------------------------------------------

def test_prompt_for_foragers_carries_analogs_and_hours_beside_the_atlas_record():
    facts = facts_of(request(-17.5, 22.5, 1900))
    assert "what_we_know_about_this_region_and_era" in facts
    assert facts["nearest_recorded_societies"]["societies"][0]["cite_as"].startswith("like the ")
    assert "food_getting" in facts["typical_adult_time_use"]["hours_per_day_adult"]


def test_prompt_for_herders_has_analogs_but_no_hours():
    f = request(-12.5, 127.5, 1900)  # HYDE grazing land: herding
    record = LIBRARY.atlas.record(f["lat"], f["lon"], f["year"])
    assert record["fields"]["subsistence"]["value"]["way"] == "herding"
    facts = facts_of(f)
    assert facts["nearest_recorded_societies"]["societies"]
    assert "typical_adult_time_use" not in facts


def test_prompt_without_an_atlas_record_has_no_grounding():
    day = page_requests.parse_day(request(0, -160, 1900))
    facts = json.loads(day_prompt.prompt(day, None, LIBRARY).split("\n\n", 1)[1])
    assert not {"nearest_recorded_societies", "typical_adult_time_use"} & set(facts)


def test_modelled_years_rank_analogs_on_the_ice_age_climate():
    record = LIBRARY.atlas.record(47.5, 2.5, -30000)
    setting = grounding.setting_of(LIBRARY.atlas, record)
    assert setting.way == "foraging" and setting.biome and setting.temp_c is not None and setting.precip_mm
    assert (setting.lat, setting.lon) == atlas_record.cell_centre(record["cell"]["key"])
    result = analogs.nearest_analogs(LIBRARY.ethnography, setting.lat, setting.lon, setting.year, setting.way,
                                     biome=setting.biome, temp_c=setting.temp_c, precip_mm=setting.precip_mm)
    assert {"temperature", "precipitation", "biome"} <= set(result.basis)


def test_hyde_years_know_only_the_present_day_biome():
    record = LIBRARY.atlas.record(-17.5, 22.5, 1900)
    biome, temp, rain = LIBRARY.atlas.environment(record)
    assert biome and temp is None and rain is None


def test_system_prompt_asks_for_the_citation_and_forbids_work_by_sex():
    system = day_prompt.SYSTEM + day_prompt.GROUNDING_SYSTEM
    assert "cite_as" in system and "grounded_in" in system and "recorded 1910s" in system
    assert "later record" in system
    assert "Never assign tasks by sex" in system


def test_the_model_is_sent_the_grounding_system_and_facts(monkeypatch, tmp_path):
    sent = {}
    monkeypatch.setenv(openrouter.KEY_ENV, "test")
    monkeypatch.setattr(store, "DB_PATH", str(tmp_path / "days.db"))
    monkeypatch.setattr(budget, "_ip_hits", {})
    monkeypatch.setattr(openrouter, "call_model", lambda system, user, schema, name: sent.update(
        system=system, user=user) or (whole_answers.day(), "m"))
    answers.day(LIBRARY, store.db(), page_requests.parse_day(request(-17.5, 22.5, 1900)), "1.2.3.4")
    assert day_prompt.GROUNDING_SYSTEM in sent["system"]
    assert "nearest_recorded_societies" in sent["user"]


def test_prompt_version_was_bumped_so_old_days_are_not_served():
    assert day_prompt.PROMPT_VERSION >= 3


# --- token budget ----------------------------------------------------------------------------

def sample_requests(n: int = 300):
    rng = random.Random(7)
    keys = [*LIBRARY.atlas.cells, *LIBRARY.atlas.deep["cells"]]
    out = []
    while len(out) < n:
        lat, lon = atlas_record.cell_centre(rng.choice(keys))
        year = rng.choice([*atlas_record.DEEP_ERAS, *atlas_record.ERAS])
        if LIBRARY.atlas.record(lat, lon, year):
            out.append(request(lat, lon, year))
    return out


def test_every_sampled_prompt_fits_the_token_budget():
    for f in sample_requests():
        text = prompt_for(f)
        facts = json.loads(text.split("\n\n", 1)[1])
        kept = len(facts.get("nearest_recorded_societies", {}).get("societies", []))
        assert len(text) <= limits.PROMPT_TOKEN_BUDGET * limits.CHARS_PER_TOKEN or kept == 1, (f, len(text))


def test_over_budget_prompts_drop_the_lowest_ranked_societies_but_keep_one(monkeypatch):
    f = request(-17.5, 22.5, 1900)
    full = facts_of(f)["nearest_recorded_societies"]["societies"]
    assert len(full) == 3
    monkeypatch.setattr(limits, "PROMPT_TOKEN_BUDGET", 1)
    kept = facts_of(f)["nearest_recorded_societies"]["societies"]
    assert kept == full[:1]


# --- the deploy image --------------------------------------------------------------------------

def test_the_image_holds_everything_the_server_needs_to_start(tmp_path):
    """Lay out only what the Dockerfile copies, as `docker build` would, and import the server there."""
    for line in (API / "Dockerfile").read_text().splitlines():
        if not line.startswith("COPY"):
            continue
        for pattern in line.split()[1:-1]:
            files = list(API.glob(pattern))
            assert files, pattern
            for file in files:
                shutil.copy(file, tmp_path / file.name)
    subprocess.run([sys.executable, "-c", "import day_api"], cwd=tmp_path, check=True, env={})


# --- other kinds of human -----------------------------------------------------------------------

def test_a_neanderthal_day_says_so_and_drops_our_head_counts_and_analogs():
    f = request(44.5, 4.8, -50000, kindOfHuman="neanderthals", groupPeople=15)
    facts = facts_of(f)
    assert "Neanderthals" in facts["kind_of_human"] and "not Homo sapiens" in facts["kind_of_human"]
    assert facts["person"].startswith("a Neanderthal woman aged 20 to 49")
    assert facts["group"] == "a band of about 15 Neanderthals"
    assert "guessed" in facts["head_counts"]
    assert not any(k.startswith("people_in_") for k in facts) and "density_class" not in facts
    assert "nearest_recorded_societies" not in facts
    sapiens = request(44.5, 4.8, -50000, groupPeople=15)
    assert day_prompt.cache_key(page_requests.parse_day(f)) != day_prompt.cache_key(page_requests.parse_day(sapiens))


def test_latin_named_kinds_read_naturally_and_unknown_kinds_are_ignored():
    facts = facts_of(request(-8.5, 120.5, -70000, kindOfHuman="floresiensis", female=False, groupPeople=15))
    assert facts["person"].startswith("a man of Homo floresiensis aged 20 to 49")
    plain = facts_of(request(44.5, 4.8, -50000, kindOfHuman="martians"))
    assert "kind_of_human" not in plain
