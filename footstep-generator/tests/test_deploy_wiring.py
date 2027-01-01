"""A published dataset is wired up all the way to the server (docs/guides/common-mistakes.md). test_data_files.py covers publishing
and the drift check; this covers the server's mounts and the smoke test.

Past mistakes: the food folder was published but not mounted, so ?food=1 gave 404s (6da19a4), then two commits both mounted it
(68feb4b); food, animals and dated sites were not smoke-tested (architecture review 2026-12, bug F).
"""
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "footstep-generator"))
import data_files  # noqa: E402

DEPLOY = (ROOT / "scripts/deploy-budgie.sh").read_text()


def published_folders() -> set[str]:
    """The data folders deploy-budgie.sh rsyncs to the server's ./app/."""
    folders = set(re.findall(r'"\$REMOTE:\$DEST/app/(\w+)/', DEPLOY))
    assert len(folders) >= 6, "deploy-budgie.sh's rsync lines were not read: has their form changed?"
    return folders


def test_every_published_folder_is_mounted_in_the_container_exactly_once():
    compose = (ROOT / "deploy/budgie/docker-compose.yml").read_text()
    mounts = Counter(re.findall(r"^\s*- \./app/(\w+):/srv/app/\1:ro$", compose, re.MULTILINE))
    wrong = {folder: mounts[folder] for folder in published_folders() if mounts[folder] != 1}
    assert wrong == {}, "times each published folder is mounted in deploy/budgie/docker-compose.yml; each needs one line"


def test_the_smoke_test_asks_for_every_dataset_at_the_apps_address():
    smoke = (ROOT / "scripts/smoke.sh").read_text()
    # `NAME=$(address <dataset> <file>)`, and NAME used again: an address nobody requests checks nothing.
    asked = {dataset for name, dataset in re.findall(r"^(\w+)=\$\(address (\w+) \w+\)$", smoke, re.MULTILINE)
             if re.search(rf"\$\{{?{name}\b", smoke)}
    assert not set(data_files.datasets()) - asked, "add it to scripts/smoke.sh with `address <dataset> <file>`"
