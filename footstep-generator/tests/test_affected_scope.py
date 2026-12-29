"""scripts/test-affected.sh: which changes skip the slow Python tests before a landing."""

import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "test-affected.sh"


def scope(*paths: str) -> str:
    done = subprocess.run([SCRIPT, "--python"], input="\n".join(paths) + "\n", capture_output=True, text=True, check=True)
    return done.stdout.strip()


@pytest.mark.parametrize(
    "path",
    [
        "footstep-generator/world_corrections.py",
        "deploy/budgie/api/day_api.py",
        "deploy/budgie/docker-compose.yml",
        "scripts/smoke.sh",
        "pyproject.toml",
        "poetry.lock",
        "footsteps-web/public/settlements.json",
        "footsteps-web/lib/worldCorrections.json",
        ".github/workflows/ci.yml",
        "a-new-folder/x.ts",
    ],
)
def test_one_file_that_python_can_see_runs_everything(path: str) -> None:
    assert scope("footsteps-web/lib/close3d.ts", path, "docs/log.d/job.md") == "all"


def test_web_code_and_docs_run_only_their_readers() -> None:
    assert scope("footsteps-web/lib/close3d.ts", "footsteps-web/components/a/B.tsx", "docs/log.d/job.md") == "readers"


def test_the_readers_are_every_test_that_opens_web_code_or_a_doc() -> None:
    done = subprocess.run([SCRIPT, "--readers"], capture_output=True, text=True, check=True)
    found = {Path(line).name for line in done.stdout.split()}
    assert {
        "test_docs_links.py",
        "test_ethnography.py",  # docs/philosophy/human-constants.md
        "test_day_api_requests.py",  # peopleGen.ts, provenance.ts
        "test_habitat_lookup.py",
        "test_terrain_image.py",
        "test_time_use_sources.py",  # routineFacts.ts
    } <= found


def test_only_tests_open_web_code() -> None:
    """If a generator module read a .ts file, its tests would need it too and the search above would miss them."""
    generator = SCRIPT.parents[1] / "footstep-generator"
    for path in generator.rglob("*.py"):
        if "tests" not in path.parts and ".venv" not in path.parts:
            for line in path.read_text(encoding="utf-8").splitlines():
                assert not (".ts" in line and ("read_text" in line or "open(" in line)), f"{path.name}: {line.strip()}"
