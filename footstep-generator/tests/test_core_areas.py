"""core_areas.py's table, and the port of coreAreas.ts (test_world_corrections.py compares the two cell for cell)."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import core_areas  # noqa: E402
import world_corrections as wc  # noqa: E402

TABLE = json.loads(core_areas.OUT.read_text())


def test_encoding_round_trips():
    weights = np.array([[0, 0, 1 / 15, 1], [0.5, 0.5, 0, 0]])
    assert core_areas.decode(core_areas.encode(weights)) == pytest.approx(weights, abs=0.5 / core_areas.LEVELS)


def test_the_committed_table_has_the_scripts_periods_and_grid():
    assert [(p["id"], p["bp"], p["hold"]) for p in TABLE["periods"]] == [(p["id"], p["bp"], p["hold"]) for p in core_areas.PERIODS]
    for rows in [TABLE["region"], *(p["areas"] for p in TABLE["periods"])]:
        assert core_areas.decode(rows).shape == (TABLE["grid"]["height"], TABLE["grid"]["width"])


def test_periods_run_in_order_and_hold_inside_their_dates():
    holds = [year for p in TABLE["periods"] for year in p["hold"]]
    assert holds == sorted(holds, reverse=True)
    for p in TABLE["periods"]:
        assert p["bp"][0] >= p["hold"][0] > p["hold"][1] >= p["bp"][1]


def test_a_whole_block_image_keeps_its_total_and_gathers():
    """The atlas reads the forager model's 0.5 degree blocks whole."""
    people = np.zeros((360, 720))
    people[60:108, 340:430] = 100  # 36-60 N, 10 W-35 E
    before = wc.World(year=-20_000, source=people)
    wc.spread(before)
    after = wc.World(year=-20_000, source=people)
    wc.spread(after)
    wc.gather_into_core_areas(after)
    assert after.people.sum() == pytest.approx(before.people.sum(), rel=1e-12)
    dordogne = (90 - 45) * 2, (180 + 1) * 2
    rennes = int((90 - 48.1) * 2), int((180 - 1.7) * 2)
    assert after.dense()[dordogne] > 3 * before.dense()[dordogne]
    assert after.dense()[rennes] < before.dense()[rennes] / 3
