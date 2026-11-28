"""Modern people images: GHS-POP summed to HYDE cells, the 1950-1970 blend, and UN scaling."""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import modern_population as mp  # noqa: E402


def test_fine_pixels_sum_into_the_cell_holding_their_centre_and_keep_the_total():
    out = np.zeros(mp.GRID_SHAPE)
    step = 1 / 120  # 30 arc-seconds: 10 x 10 pixels per 5' cell
    tile = np.ones((20, 20))
    tile[0, 0] = -200  # no-data
    # A block starting at 180 W, 90 N spans the first 2 x 2 cells.
    mp.sum_to_cells(tile, -180.0, 90.0, step, out)
    assert out[:2, :2].tolist() == [[99, 100], [100, 100]]
    assert out.sum() == 399


def test_pixels_off_the_grid_are_dropped():
    out = np.zeros(mp.GRID_SHAPE)
    # GHS's first column starts just west of 180 W; its centre is off the grid.
    mp.sum_to_cells(np.ones((1, 2)), -180.0079, 0.5, 1 / 120, out)
    assert out.sum() == 1


def test_blend_runs_from_1900_to_1975_and_empty_cells_stay_empty():
    hyde = np.array([0.0, 100.0, 0.0])
    ghs = np.array([0.0, 10_000.0, 500.0])
    assert np.allclose(mp.blend(hyde, ghs, 0), hyde)
    assert np.allclose(mp.blend(hyde, ghs, 1), ghs)
    mid = mp.blend(hyde, ghs, mp.Recipe(1950).weight)
    assert mid[0] == 0 and hyde[1] < mid[1] < ghs[1] and 0 < mid[2] < ghs[2]


def test_recipe_years():
    assert mp.Recipe(1950).blended and mp.Recipe(1950).weight == pytest.approx(50 / 75)
    assert not mp.Recipe(2025).blended and mp.Recipe(2025).weight == 1
    assert set(mp.YEARS) <= set(mp.UN_TOTALS)


def test_scaling_hits_each_un_region_and_keeps_the_pattern():
    regions = np.array([[mp.REGIONS.index("africa"), mp.REGIONS.index("africa"), mp.REGIONS.index("europe")]])
    people = np.array([[1.0, 3.0, 2.0]])
    scaled, _ = mp.scale_to_un(people, regions, 2025)
    assert scaled[0, 0] + scaled[0, 1] == pytest.approx(1549e6)
    assert scaled[0, 1] / scaled[0, 0] == pytest.approx(3)
    assert scaled[0, 2] == pytest.approx(744e6)


def test_un_targets_of_the_years_already_shown_are_unchanged():
    # The targets the 1900-scaled images used since the slider reached 2025.
    for year, world in ((1950, 2508), (2000, 6152), (2025, 8225)):
        assert sum(mp.UN_TOTALS[year].values()) == world
