"""world_corrections.py is a port of the map's corrections (footsteps-web/lib/*.ts). worldCorrections.json carries the
answers the TS gives at chosen places and years (lib/worldCorrections.test.ts writes them); the Python must give the same."""
import gzip
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import grid_image  # noqa: E402
import world_corrections as wc  # noqa: E402

CASES = wc.corrections()["cases"]
TOLERANCE = 1e-6  # the export rounds to 6 decimals


@pytest.mark.parametrize("probe", CASES["probes"], ids=lambda p: p["label"])
def test_each_probe_answers_as_the_app_does(probe):
    lon, lat, year = probe["lon"], probe["lat"], probe["year"]
    assert wc.unsettled_at(lon, lat, year) == probe["unsettled"]
    assert wc.continent_at(lon, lat) == probe["continent"]
    regions = [[r["id"], wc.region_weight_at(r, year)] for r in wc.corrections()["region_totals"] if wc.in_region(r, lon, lat)]
    assert [r[0] for r in regions] == [r[0] for r in probe["regions"]]
    for (_, mine), (_, theirs) in zip(regions, probe["regions"]):
        assert mine == pytest.approx(theirs, abs=TOLERANCE)
    assert wc.domesticates_bits(lon, lat, year) == probe["domesticates"]


@pytest.mark.parametrize("case", CASES["unsettled_cells"], ids=lambda c: f"{c['width']}@{c['year']}")
def test_whole_grid_unsettled_cells_match(case):
    width = case["width"]
    assert int(wc.unsettled_mask(case["year"], width // 2, width).sum()) == case["count"]


@pytest.mark.parametrize("case", CASES["abandonment_share_sums"], ids=lambda c: str(c["year"]))
def test_people_thin_out_toward_the_abandoned_regions_as_in_the_app(case):
    shares = wc.abandonment_shares(case["year"], case["width"] // 2, case["width"])
    if case["sum"] is None:
        assert shares is None
    else:
        assert float(shares.sum()) == pytest.approx(case["sum"], abs=TOLERANCE)


@pytest.mark.parametrize("case", CASES["share_factor_sums"], ids=lambda c: f"{c['width']}@{c['year']}")
def test_continental_share_factors_match(case):
    width = case["width"]
    factors = wc.share_factors(case["year"], width // 2, width)
    # The app sums float32 multipliers; allow that rounding over ~260,000 cells.
    assert float(factors.sum()) == pytest.approx(case["sum"], rel=1e-5)


def test_island_cells_and_people_match():
    islands = {i["name"]: i for i in wc.corrections()["missing_islands"]}
    for case in CASES["island_cells"]:
        assert wc.island_cells(islands[case["name"]], wc.HYDE_WIDTH) == case["cells"]
    for case in CASES["island_people"]:
        assert wc.island_people_at(islands[case["name"]], case["year"]) == pytest.approx(case["people"], abs=TOLERANCE)


def test_region_weights_match():
    regions = {r["id"]: r for r in wc.corrections()["region_totals"]}
    for case in CASES["region_weights"]:
        assert wc.region_weight_at(regions[case["id"]], case["year"]) == pytest.approx(case["weight"], abs=TOLERANCE)


# --- the whole image ---------------------------------------------------------------------------------------------------

HEIGHT, WIDTH = wc.HYDE_WIDTH // 2, wc.HYDE_WIDTH
DEG = 360 / WIDTH


def cell(lon: float, lat: float) -> tuple[int, int]:
    return int((90 - lat) / DEG), int((lon + 180) / DEG)


def test_iceland_is_empty_before_the_norse_and_kept_after():
    people = np.zeros((HEIGHT, WIDTH))
    people[cell(-19, 64.9)] = 50
    assert wc.corrected_people(people, 800)[cell(-19, 64.9)] == 0
    assert wc.corrected_people(people, 900)[cell(-19, 64.9)] == 50


def test_tahiti_gets_people_where_hyde_has_none():
    people = np.zeros((HEIGHT, WIDTH))
    tahiti = next(i for i in wc.corrections()["missing_islands"] if i["name"].startswith("Society"))
    out = wc.corrected_people(people, 1600)
    # Stored as the image stores people, as the map does: within half a level of the count.
    half_level = np.expm1(grid_image.STEP / 2)
    assert out.reshape(-1)[wc.island_cells(tahiti, WIDTH)].sum() == pytest.approx(wc.island_people_at(tahiti, 1600), rel=half_level)


def test_australia_moves_to_its_target_and_the_rest_stays():
    people = np.zeros((HEIGHT, WIDTH))
    people[cell(151.2, -33.9)] = 300_000  # Sydney
    people[cell(133.9, -23.7)] = 100_000  # Alice Springs
    people[cell(2.35, 48.85)] = 1_000  # Paris, outside every region
    australia = next(r for r in wc.corrections()["region_totals"] if r["id"] == "australia")
    out = wc.corrected_people(people, 1700)
    assert out[cell(151.2, -33.9)] + out[cell(133.9, -23.7)] == pytest.approx(wc.region_target_at(australia, 1700))
    assert out[cell(151.2, -33.9)] / out[cell(133.9, -23.7)] == pytest.approx(3)  # HYDE's pattern kept
    assert out[cell(2.35, 48.85)] == 1_000


def test_siberia_follows_its_dated_counts():
    """A region with several dated targets: the 1795 count at 1800, the 1719-22 count at 1700, read linearly between."""
    siberia = next(r for r in wc.corrections()["region_totals"] if r["id"] == "siberia")
    people = np.zeros((HEIGHT, WIDTH))
    people[cell(68.3, 58.2)] = 3_000_000  # Tobolsk
    people[cell(104.3, 52.3)] = 1_000_000  # Irkutsk
    for year in (1700, 1800):
        out = wc.corrected_people(people, year)
        assert out[cell(68.3, 58.2)] + out[cell(104.3, 52.3)] == pytest.approx(wc.region_target_at(siberia, year))
    assert wc.region_target_at(siberia, 1750) == pytest.approx(
        (wc.region_target_at(siberia, 1700) + wc.region_target_at(siberia, 1800)) / 2
    )


def test_continental_shares_move_people_between_continents_but_keep_the_world_total():
    """gridDataFrom scales the shares' result back to the total before them, so a continent can only gain what another loses."""
    year = -13000  # a year with a shares row, between the forager model's and HYDE's
    factors = wc.share_factors(year, HEIGHT, WIDTH)
    assert factors is not None and factors.min() != factors.max()
    people = np.zeros((HEIGHT, WIDTH))
    spots = {"africa": cell(20, 5), "americas": cell(-60, -10), "europe": cell(10, 50), "oceania": cell(135, -25)}
    for n, spot in enumerate(spots.values(), start=1):
        people[spot] = 1_000 * n
    out = wc.corrected_people(people, year)
    assert out.sum() == pytest.approx(people.sum(), rel=1e-12)
    ratio = out[cell(20, 5)] / people[cell(20, 5)]
    assert ratio != pytest.approx(1.0, abs=1e-3)  # the shares did something
    # Each cell keeps the share's own proportions: out / people = factor × one world-wide constant.
    constant = people.sum() / (people * factors).sum()
    for spot in spots.values():
        assert out[spot] == pytest.approx(people[spot] * factors[spot] * constant)


def test_only_crowded_cells_where_crops_had_arrived_count_as_settled():
    """classifyCell's rule for numbers alone: a full enough 5' cell is farmers once a crop is there, foragers before."""
    full = wc.corrections()["settled_min_cell"]
    people = np.zeros((HEIGHT, WIDTH))
    paris, outback = cell(2.35, 48.85), cell(133.9, -23.7)
    people[paris], people[outback] = full, full * 10
    people[cell(2.5, 48.85)] = full - 1
    out = wc.settled_people(wc.correct_world(people, 1700))
    assert out[paris] == full  # the emptier neighbour and pre-1788 Australia do not count
    assert out[cell(2.5, 48.85)] == 0 and out[outback] == 0


@pytest.mark.parametrize("case", CASES["farmer_settled_cells"], ids=lambda c: str(c["width"]))
def test_farmer_settled_cells_match(case):
    width = case["width"]
    assert int(wc.farmer_settled_mask(width // 2, width).sum()) == case["count"]


def test_everyone_on_an_island_first_settled_by_farmers_is_settled_however_thin():
    """Rapa Nui's crop gate opens only in 1500 and its cells hold a few hundred: its settlers brought the crops themselves."""
    people = np.zeros((HEIGHT, WIDTH))
    rapa_nui, south_island = cell(-109.35, -27.12), cell(170.5, -44.0)
    people[rapa_nui], people[south_island] = 80, 80
    out = wc.settled_people(wc.correct_world(people, 1200))
    assert out[rapa_nui] == 80 and out[south_island] == 0  # Māori in the South Island foraged: not flagged
    landuse = np.full((HEIGHT, WIDTH, 3), 0.5, dtype=np.float32)
    assert wc.gated_landuse(landuse, 1200)[rapa_nui][wc.CROPLAND] == 0.5


def test_no_crops_before_they_arrived():
    landuse = np.full((180, 360, 3), 0.5)  # a coarse grid is fine: the gate is per 1 degree cell
    paris_row, paris_col = int(90 - 48.85), int(2.35 + 180)
    early = wc.gated_landuse(landuse, -6000)[paris_row, paris_col]
    later = wc.gated_landuse(landuse, -4000)[paris_row, paris_col]
    assert list(early) == [0, 0, 0]
    assert list(later) == [0.5, 0.5, 0.5]


def test_the_committed_atlas_was_built_with_these_tables():
    """Change a correction table and the person cards' atlas must be rebuilt too:
        UPDATE_WORLD_CORRECTIONS=1 pnpm --dir footsteps-web jest lib/worldCorrections.test.ts   (TS tables only)
        poetry run python footstep-generator/anthropology/build.py people --base https://footsteps.willhs.me"""
    atlas_path = Path(__file__).resolve().parents[2] / "deploy" / "budgie" / "api" / "anthropology.json.gz"
    atlas = json.loads(gzip.decompress(atlas_path.read_bytes()))
    assert atlas.get("corrections") == wc.tables_digest()


# --- whole small worlds, cell for cell (lib/worldCorrectionsCheck.test.ts) ----------------------------------------------

CHECK = wc._table("worldCorrectionsCheck.json")
CHECK_RTOL = 1e-6  # the map draws float32 people and holds its multipliers as float32


def check_world(case: dict) -> wc.World:
    """The synthetic world's images as the TS built them, through the port's steps."""
    width = case["width"]
    levels = np.zeros(width * (width // 2), dtype=np.uint16)
    landuse = np.zeros((width * (width // 2), 2)) if width == wc.HYDE_WIDTH else None  # no land use before HYDE
    for cell_id, level, crop, grazing in case["cells"]:
        levels[cell_id] = level
        if landuse is not None:
            landuse[cell_id] = (crop / 255, grazing / 255)
    people = grid_image.dequantise(levels).reshape(width // 2, width)
    sea = np.array(case["sea_sub_cells"], dtype=np.int64)
    modelled = width < wc.HYDE_WIDTH
    return wc.correct_world(
        people,
        case["year"],
        landuse=None if landuse is None else landuse.reshape(width // 2, width, 2),
        sea_share=(lambda ids: np.isin(ids, sea).astype(float)) if modelled else None,
    )


def test_the_port_runs_the_maps_steps_in_the_maps_order():
    assert [name for name, _ in wc.CORRECTION_STEPS] == CHECK["steps"]
    assert check_world(CHECK["worlds"][0]).steps_run == CHECK["steps"]


@pytest.mark.parametrize("case", CHECK["worlds"], ids=lambda c: str(c["year"]))
def test_the_port_draws_the_maps_world_cell_for_cell(case):
    world = check_world(case)
    cells, people, ways = (np.array(column) for column in zip(*case["drawn"]))
    labels = {int(k): v for k, v in case["labels"].items()}
    assert world.width == wc.HYDE_WIDTH  # every year is drawn on HYDE's 5' cells
    assert world.cells.tolist() == cells.tolist()
    assert world.people == pytest.approx(people, rel=CHECK_RTOL)
    wrong = [(labels.get(int(c) // world.scale ** 2, int(c)), int(mine), int(theirs))
             for c, mine, theirs in zip(cells, world.ways, ways) if mine != theirs]
    assert wrong == [], "way of life differs (place, port, map)"
    assert float(world.people.sum()) == pytest.approx(case["total"], rel=CHECK_RTOL)


def test_every_mix_of_inputs_is_classed_as_the_map_classes_it():
    sweep = CHECK["sweep"]
    no_yes = [False, True]
    axes = [sweep["people"], sweep["crop"], sweep["grazing"], no_yes, no_yes, no_yes, no_yes]
    mixes = [np.array(axis).reshape(-1) for axis in np.meshgrid(*axes, indexing="ij")]
    ways = "".join(map(str, wc.classify_cells(*mixes)))
    assert len(ways) == len(sweep["ways"]) and set(ways) == set("0123")
    assert [m for m, (mine, theirs) in enumerate(zip(ways, sweep["ways"])) if mine != theirs] == []


def test_the_same_crops_and_herds_had_arrived_in_every_cell_and_year():
    digest = hashlib.sha256()
    for year in CHECK["arrivals"]["years"]:
        digest.update(wc.arrivals(year).tobytes())
    assert digest.hexdigest() == CHECK["arrivals"]["sha256"]


def test_the_way_of_life_reads_the_people_before_the_renormalisation():
    """The map classifies, then scales the world back to its total: a cell just under the settled line before that reads as
    foragers even where the renormalisation lifts it over (-8000 in the check worlds, research 0030)."""
    case = next(c for c in CHECK["worlds"] if c["year"] == -8000)
    world = check_world(case)
    line = wc.classification()["settled_min_cell"]
    crossed = (world.classified < line) & (world.people >= line)
    assert crossed.any()
    assert (world.ways[crossed] == wc.FORAGER).all()
