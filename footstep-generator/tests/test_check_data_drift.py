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
