"""likely_places.py's table and the port of likelyPlaces.ts (test_world_corrections.py compares the two cell for cell)."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import likely_places  # noqa: E402
import world_corrections as wc  # noqa: E402


def test_the_committed_table_is_what_the_script_writes():
    assert json.loads(likely_places.OUT.read_text()) == json.loads(json.dumps(likely_places.build()))


def test_the_pattern_has_mean_0_and_variance_about_1():
    """The threshold is in standard deviations."""
    lat, _ = wc.cell_centres(wc.BLOCK_ROWS, wc.BLOCK_COLS)
    area = np.broadcast_to(np.cos(np.radians(lat))[:, None], (wc.BLOCK_ROWS, wc.BLOCK_COLS))
    for pattern in wc._place_patterns():
        assert np.average(pattern, weights=area) == pytest.approx(0, abs=0.05)
        assert np.average(pattern**2, weights=area) == pytest.approx(1, abs=0.15)


@pytest.mark.parametrize("year", [-60_000, -20_000, -12_000])
def test_a_whole_block_image_keeps_its_total_and_gathers(year):
    """The atlas reads the forager model's 0.5 degree blocks whole."""
    people = np.zeros((360, 720))
    people[160:220, 380:440] = 100  # 10 N-20 S, 10-40 E
    world = wc.World(year=year, source=people)
    wc.spread(world)
    wc.gather_into_core_areas(world)
    assert world.people.sum() == pytest.approx(people.sum(), rel=1e-12)
    assert np.sort(world.people)[::-1][: len(world.people) // 10].sum() > (0.4 if year < -14_000 else 0.2) * people.sum()
