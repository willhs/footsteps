"""The app's data table (footsteps-web/lib/dataFiles.json) against what deploy-budgie.sh publishes and the drift check watches."""
import importlib.util
import re
import sys
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "footstep-generator"))
import data_files  # noqa: E402

spec = importlib.util.spec_from_file_location("check_data_drift_for_table", ROOT / "scripts/check_data_drift.py")
drift = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = drift  # dataclasses look their module up here
spec.loader.exec_module(drift)


def published_folders() -> set[str]:
    """The server folders deploy-budgie.sh rsyncs data into."""
    script = (ROOT / "scripts/deploy-budgie.sh").read_text()
    folders = {f"/{m}" for m in re.findall(r'"\$REMOTE:\$DEST/app/([\w/]+)/"', script)}
    assert len(folders) >= 8, "deploy-budgie.sh's rsync lines were not read: has their form changed?"
    return folders


def table_files(published: bool) -> list[str]:
    return [f for d in data_files.datasets().values() if d["published"] is published for f in d["files"].values()]


def folder(file: str) -> str:
    return str(PurePosixPath(file).parent)


def under(file: str, folders: set[str]) -> bool:
    return any(file.startswith(f"{f}/") for f in folders)


def test_the_table_and_the_deploy_script_publish_the_same_folders():
    published = published_folders()
    files = table_files(published=True)
    assert not [f for f in files if not under(f, published)], "published in the table, but deploy-budgie.sh sends nothing there"
    assert not published - {folder(f) for f in files}, "deploy-budgie.sh publishes a folder with no dataset in the table"


def test_data_that_ships_with_the_code_is_committed():
    for file in table_files(published=False):
        # A name with a placeholder ({row}_{col}) stands for a set of files: at least one of it must be there.
        pattern = re.sub(r"\{\w+\}", "*", file.lstrip("/"))
        assert any(path.is_file() for path in (ROOT / "footsteps-web/public").glob(pattern)), file


def test_every_published_folder_has_a_drift_probe():
    probed = {folder(d.probe) for d in drift.DATASETS}
    assert not published_folders() - probed


def test_addresses_are_built_as_the_app_builds_them():
    version = data_files.datasets()["hydeGrids"]["version"]
    assert data_files.url("hydeGrids", "people", year=-10000) == f"/grid/humans_-10000.webp?v={version}"
    assert data_files.path("hydeGrids", "people", year=-10000) == "/grid/humans_-10000.webp"
    assert data_files.url("water", "rivers") == "/water/rivers.json"
