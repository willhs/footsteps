"""The past-water places as data entries: every one names its sources and how sure we are, and a new lake needs only an entry."""
import dataclasses
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import past_water as pw
import past_water_build
import water_distance as wd
from past_water_places import MEGA_CHAD, PLACES, Epoch, Flood, Place, Stage
from tests.past_water_fakes import no_distance, serve_tiles

# Places whose sources name no publication for their dates. Listed for Will in docs/ops/past-water.md "Sources still missing":
# the fix is a real citation in the entry, never an invented one. A new place does not join this list.
NO_PUBLISHED_DATES = ["texcoco"]


@pytest.mark.parametrize("name", [p.id for p in PLACES])
def test_every_built_place_names_its_sources_and_how_sure_we_are(name):
    manifest = pw.load_manifest(name)
    assert manifest["evidence"].strip()
    assert manifest["sources"] and all(str(v).strip() for v in manifest["sources"].values())
    assert manifest["uncertainty"] and all(u.strip() for u in manifest["uncertainty"])


def test_only_the_listed_places_lack_a_publication_for_their_dates():
    assert [p.id for p in PLACES if not p.dates_from] == NO_PUBLISHED_DATES


@pytest.mark.parametrize("change,said", [
    ({"sources": {}}, "names its sources"),
    ({"sources": {"level": "  "}, "dates_from": ()}, "blank"),
    ({"uncertainty": ()}, "names its uncertainty"),
    ({"uncertainty": ("",)}, "blank"),
    ({"evidence": ""}, "names its evidence"),
    ({"dates_from": ("Someone 1999",)}, "not in its sources"),
    ({"stages": MEGA_CHAD.stages * 2}, "takes 1 stage"),
])
def test_an_entry_missing_its_sources_or_uncertainty_is_refused(change, said):
    with pytest.raises(ValueError, match=said):
        dataclasses.replace(MEGA_CHAD, **change)


# --- a made-up lake, from its entry alone ---------------------------------------------------------------------------------------

LAKE_NOWHERE = Place(
    id="lake_nowhere", label="Lake Nowhere (made up)", short="Lake Nowhere", summary="A lake made up for a test.", evidence="made up",
    datum="metres above the geoid",
    shape=Flood(level_m=500.0, seed=(24.0, 10.0), window=(20.0, 28.0, 6.0, 14.0)),
    stages=(Stage(Epoch(99, "wet spell", 9_000, 7_000), "full to 500 m", "fresh (assumed)"),),
    sources={"chronology": "Nobody 2000, made up for this test"},
    uncertainty=("Invented.",),
    dates_from=("Nobody 2000",),
)


def nowhere(lat, lon):
    """An oval bowl that holds water below 500 m out to 1 degree north and south of (24 N, 10 E) and 1.5 degrees east and west."""
    return np.minimum(400 + 100 * ((lat - 24.0) ** 2 + ((lon - 10.0) / 1.5) ** 2), 2000.0)


def test_a_new_lake_needs_only_its_entry(tmp_path, monkeypatch):
    serve_tiles(monkeypatch, nowhere)
    monkeypatch.setattr(wd, "distance_metres", no_distance)  # the real transform takes over a minute: test_water_distance.py covers it
    past_water_build.build(LAKE_NOWHERE, tmp_path, tiles=tmp_path / "tiles")
    manifest = pw.load_manifest("lake_nowhere", tmp_path)
    (epoch,) = manifest["epochs"]
    assert (epoch["from_year"], epoch["to_year"]) == (-7050, -5050)
    assert epoch["level"] == {"kind": "plane", "m": 500.0, "clip_to_dem": True}
    assert manifest["terrain"]["years"] == [-7000, -6000]
    assert manifest["uncertainty"] == ["Invented."]
    assert manifest["sources"]["chronology"] == "Nobody 2000, made up for this test"
    # an oval of semi-axes 111 km and 1.5 x 111 x cos 24 = 152 km: pi x 111 x 152 = 53,100 km2
    assert manifest["area_km2"] == pytest.approx(53_100, rel=0.02)

    patch, wet, _ = pw.load_mask(epoch, tmp_path)
    world = pw.place_on_world(patch, wet.astype(np.uint8))  # the patch is cropped to the lake: beyond it is dry
    at = lambda lat, lon: bool(world[int((90 - lat) / pw.PIXEL_DEG), int((lon + 180) / pw.PIXEL_DEG)])  # noqa: E731
    assert at(24.0, 10.0) and at(24.0, 11.3) and not at(24.0, 11.7)

    where, codes = pw.load_distance(epoch, tmp_path)
    cell = (int((90 - 24.0) / wd.CELL_DEG) - where.y0, int((10.0 + 180) / wd.CELL_DEG) - where.x0)
    assert codes[cell] == 0  # in the middle of a fresh lake, deep in the Sahara
    assert pw.read_gray(wd.OUT / "water_distance.webp")[cell[0] + where.y0, cell[1] + where.x0] > 0
