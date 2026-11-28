"""Modern city figures (GHS-UCDB) merged into the Reba catalogue."""
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "footstep-generator/anthropology"))
import modern_cities as mc  # noqa: E402


def reba(name, lon, lat, obs=((1900, 50_000),)):
    return {"id": f"reba:{lat:.2f},{lon:.2f}", "name": name, "lon": lon, "lat": lat,
            "observations": [list(o) for o in obs], "source": "chandler"}


def centre(uid, name, lon, lat, people=1e6):
    return {"uid": uid, "name": name, "lon": lon, "lat": lat, "observations": [[1975, people / 2], [2025, people]]}


def test_mollweide_centroids_come_back_as_lon_lat():
    # Lagos' UCDB centroid in ESRI:54009 metres (from GHS_UCDB_GLOBE_R2024A.gpkg).
    lon, lat = mc.mollweide_to_lonlat(330_391.2608, 811_703.9642)
    assert lon == pytest.approx(3.31, abs=0.05) and lat == pytest.approx(6.57, abs=0.05)


def test_a_nearby_centre_extends_the_reba_city_and_a_far_one_is_new():
    cities = mc.merge([reba("Lagos", 3.38, 6.52)],
                      [centre(1, "Lagos", 3.31, 6.57), centre(2, "Phoenix", -112.14, 33.55)])
    lagos, phoenix = cities
    assert lagos["id"].startswith("reba:") and lagos["observations"][0] == [1900, 50_000]
    assert lagos["observations"][-1] == [2025, 1e6] and lagos["source"] == "chandler+ucdb"
    assert phoenix["id"] == "ucdb:2" and phoenix["observations"][0][0] == 1975


def test_same_name_matches_further_out_and_beats_a_nearer_other_city():
    cities = mc.merge([reba("Foshan", 113.3, 22.95), reba("Guangzhou", 113.25, 23.12)],
                      [centre(10933, "Guangzhou", 113.61, 22.88)])
    assert len(cities) == 2
    by_name = {c["name"]: c for c in cities}
    assert by_name["Guangzhou"]["observations"][-1][0] == 2025
    assert by_name["Foshan"]["observations"][-1][0] == 1900


def test_each_reba_city_takes_one_centre_and_merging_twice_changes_nothing():
    cities = [reba("Tokyo", 139.69, 35.69)]
    centres = [centre(1, "Tokyo", 139.7, 35.7, 3e7), centre(2, "Kawasaki", 139.72, 35.6, 1e6)]
    once = mc.merge(cities, centres)
    assert [c["id"] for c in once] == ["reba:35.69,139.69", "ucdb:2"]
    assert json.dumps(mc.merge(once, centres)) == json.dumps(once)


def test_committed_catalogue_names_lagos_and_phoenix_at_2025():
    catalog = json.loads((ROOT / "footsteps-web/public/settlements.json").read_text())
    names = {c["name"]: c for c in catalog["cities"]}
    for name in ("Lagos", "Phoenix", "Guangzhou", "Brasilia"):
        assert names[name]["observations"][-1][0] == 2025, name
    assert names["Lagos"]["observations"][-1][1] > 10e6
    assert catalog["sources"]["ucdb"]["licence"] == "CC BY 4.0"
