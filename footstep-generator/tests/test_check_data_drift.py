"""scripts/check_data_drift.py: every dataset's inputs exist, and known_current commits are real."""
import importlib.util
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("check_data_drift", ROOT / "scripts/check_data_drift.py")
drift = importlib.util.module_from_spec(spec)
sys.modules["check_data_drift"] = drift  # dataclasses look their module up here
spec.loader.exec_module(drift)


def git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def test_every_input_is_tracked():
    # A renamed generator would otherwise read as "never changed" and the check would go quiet.
    for ds in drift.DATASETS:
        for path in ds.inputs:
            assert git("ls-files", "--", path).stdout.strip(), f"{ds.name}: {path} matches no tracked file"


def test_known_current_commits_exist():
    if git("rev-parse", "--is-shallow-repository").stdout.strip() == "true":
        pytest.skip("shallow clone (CI checks out one commit); the data-drift workflow fetches full history")
    for ds in drift.DATASETS:
        if ds.known_current:
            assert git("cat-file", "-e", f"{ds.known_current}^{{commit}}").returncode == 0, ds.name


def test_behind_only_when_inputs_changed_after_prod_copy():
    ds = drift.DATASETS[0]
    made = datetime(2026, 11, 28, 8, 46, tzinfo=timezone.utc)
    later = datetime(2026, 11, 28, 10, 44, tzinfo=timezone.utc)
    assert drift.Result(ds, made, later, "x").behind
    assert not drift.Result(ds, later, made, "x").behind
    assert not drift.Result(ds, made, None, "").behind
    assert not drift.Result(ds, None, later, "x", error="404").behind


def _fake_prod(monkeypatch):
    monkeypatch.setattr(drift, "prod_made", lambda base, probe: datetime(2026, 11, 28, tzinfo=timezone.utc))


def test_git_error_on_one_dataset_is_unreadable_not_behind(monkeypatch):
    _fake_prod(monkeypatch)
    ds = drift.Dataset("bad", "x", ("footstep-generator/grid_image.py",), "g", known_current="deadbeefnotasha")
    monkeypatch.setattr(drift, "DATASETS", (ds,))
    (r,) = drift.check("http://x")
    assert r.error and not r.behind


def test_main_exits_2_on_git_error_and_on_a_crash(monkeypatch, capsys):
    _fake_prod(monkeypatch)
    monkeypatch.setattr(sys, "argv", ["check_data_drift"])
    bad = drift.Dataset("bad", "x", ("footstep-generator/grid_image.py",), "g", known_current="deadbeefnotasha")
    monkeypatch.setattr(drift, "DATASETS", (bad,))
    assert drift.main() == 2

    def boom(base):
        raise RuntimeError("boom")
    monkeypatch.setattr(drift, "check", boom)
    assert drift.main() == 2
    assert "boom" in capsys.readouterr().err


def test_inputs_cover_generator_imports():
    # A generator's own imports (modules and prehistory/) must be among its dataset's inputs.
    gen = ROOT / "footstep-generator"
    watched = {
        "prehistory_population.py": ("grid_image", "terrain_image", "climate_series"),
        "hyde_climate_spread.py": ("grid_image", "terrain_image", "prehistory_population", "climate_series"),
        "modern_population.py": ("grid_image",),
        "food/build.py": ("habitat_lookup",),
        "fauna/phylacine.py": ("habitat_lookup",),
    }
    by_publish = {ds.publish.split(",")[0].split(" ")[0]: ds for ds in drift.DATASETS}
    for src, mods in watched.items():
        ds = by_publish.get(f"footstep-generator/{src.replace('build.py', 'build.py')}") or next(
            d for d in drift.DATASETS if any(i.endswith(src) or src.split("/")[0] + "/" == i.split("footstep-generator/")[-1] for i in d.inputs))
        for m in mods:
            assert f"footstep-generator/{m}.py" in ds.inputs, f"{ds.name}: {src} imports {m}"
    assert any("p3k14c_sites" in d.probe for d in drift.DATASETS)
