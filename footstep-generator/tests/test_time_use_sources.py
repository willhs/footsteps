"""time_use.yaml carries its sources: every figure has a status, a place in the source, and the hours that
come from a share of daylight are that share times the named day length (not a number typed twice)."""
import sys
from pathlib import Path

import pytest
import yaml

ANTHRO = Path(__file__).resolve().parents[1] / "anthropology"
sys.path.insert(0, str(ANTHRO))
import time_use as time_use_build  # noqa: E402

TABLE = yaml.safe_load(time_use_build.SOURCE.read_text())
STATUSES = {"read", "secondary", "recalled", "unverified", "none"}


def figures():
    for way, entry in TABLE["ways_of_life"].items():
        for name, f in entry["figures"].items():
            yield f"{way}.{name}", f
    for name, f in TABLE["human_baseline"].items():
        yield f"human_baseline.{name}", f


@pytest.mark.parametrize("name,f", list(figures()), ids=[n for n, _ in figures()])
def test_every_figure_has_a_status_a_place_and_a_reason_when_it_has_no_value(name, f):
    assert f["check"] in STATUSES
    assert f["where"], "say where in the source (page, figure, table) or why there is no place"
    if f.get("value") is not None:
        assert f["range"] and f["range"][0] <= f["value"] <= f["range"][1]
        if f["check"] in ("read", "secondary"):
            assert f["cite"], "a figure shown as read needs a citation"
    else:
        assert f["basis"], "a null figure says why"
    if f["check"] in ("recalled", "unverified"):
        assert f["basis"]


def test_hours_from_a_share_of_daylight_are_the_share_times_the_named_day_length():
    day = TABLE["daylight_hours"]
    assert day["basis"] and day["check"] == "derived"
    assert day["range"][0] <= day["value"] <= day["range"][1]
    shares = [(n, f) for n, f in figures() if f.get("share_of_daylight") is not None]
    assert shares, "no figure names its share"
    for name, f in shares:
        assert f["value"] == pytest.approx(f["share_of_daylight"] * day["value"], abs=0.05), name


def test_nothing_unverified_or_recalled_reaches_the_api_export():
    out = time_use_build.export(TABLE)
    for way, entry in out["ways_of_life"].items():
        for name, f in entry["figures"].items():
            assert f["check"] in ("read", "secondary"), f"{way}.{name}"


def test_routine_ts_uses_the_yamls_awake_hours():
    """lib/routineFacts.ts AWAKE_HOURS is typed by hand from human_baseline.awake_hours.range."""
    import re

    src = (Path(__file__).resolve().parents[2] / "footsteps-web" / "lib" / "routineFacts.ts").read_text()
    m = re.search(r"AWAKE_HOURS = \[([\d.]+), ([\d.]+)\] as const", src)
    assert m, "AWAKE_HOURS not found in routineFacts.ts"
    assert [float(m.group(1)), float(m.group(2))] == TABLE["human_baseline"]["awake_hours"]["range"]
