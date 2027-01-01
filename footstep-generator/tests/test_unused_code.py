"""Nothing is left in the Python that nothing uses (docs/guides/common-mistakes.md). Past mistake: refactors left functions and a
whole helper file (tests/test_utils.py) behind their last caller, and agents read and copied them.

Three things are looked for in footstep-generator, deploy/budgie/api and scripts:
- a function, class or variable that nothing names (vulture), or that only tests name (vulture again, without the tests);
- an import its file does not use (flake8);
- a module nothing imports, that no script, workflow, Dockerfile or doc says to run, and that holds no tests.
What stays anyway is listed with its reason in scripts/unused_exceptions.json."""
import ast
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest
from vulture import Vulture

ROOT = Path(__file__).resolve().parents[2]
CHECKED = ("footstep-generator", "deploy/budgie/api", "scripts")
LIST = "scripts/unused_exceptions.json"
MIN_CONFIDENCE = 60  # vulture's lowest: what it gives a function, class or variable that nothing names
# Where a person or a machine is told to run a Python file by name. Research and task records are history, so they are not here.
RUNNERS = ("README.md", ".gent/rules.md", "setup.sh", "footstep-generator/**/README.md", "docs/architecture.md", "docs/ops/*.md",
           "docs/guides/*.md", "scripts/*.sh", ".github/workflows/*.yml", "deploy/budgie/*.yml", "deploy/budgie/**/Dockerfile",
           "footsteps-web/package.json", "footsteps-web/scripts/**/*.mjs", "footstep-generator/**/*.mjs")


def is_test(path: str) -> bool:
    return "tests" in Path(path).parts


def modules() -> list[str]:
    return sorted(p.relative_to(ROOT).as_posix() for folder in CHECKED for p in (ROOT / folder).rglob("*.py"))


def unnamed(paths: list[str]) -> set[str]:
    vulture = Vulture()
    vulture.scavenge([str(ROOT / p) for p in paths])
    return {f"{Path(item.filename).resolve().relative_to(ROOT).as_posix()}#{item.name}"
            for item in vulture.get_unused_code(min_confidence=MIN_CONFIDENCE)}


def unused_imports() -> set[str]:
    run = subprocess.run([sys.executable, "-m", "flake8", "--isolated", "--select=F401", "--format=%(path)s#%(text)s", *CHECKED],
                         cwd=ROOT, capture_output=True, text=True)
    assert run.returncode in (0, 1) and not run.stderr, run.stderr
    # "a/b.py#'os.path as p' imported but unused" -> "a/b.py#p"
    return {f"{path}#{re.split(r' as |[.]', said.split(chr(39))[1])[-1]}"
            for path, said in (line.split("#", 1) for line in run.stdout.splitlines())}


def imported_by(path: str) -> set[str]:
    """Every part of every name a file imports: `from fauna import timing` gives fauna and timing."""
    found: set[str] = set()
    for node in ast.walk(ast.parse((ROOT / path).read_text())):
        if isinstance(node, ast.Import):
            found.update(part for alias in node.names for part in alias.name.split("."))
        elif isinstance(node, ast.ImportFrom):
            found.update((node.module or "").split("."))
            found.update(alias.name for alias in node.names)
    return found


def orphans(paths: list[str]) -> set[str]:
    imports = {p: imported_by(p) for p in paths}
    told = "\n".join(f.read_text() for pattern in RUNNERS for f in ROOT.glob(pattern)
                     if "node_modules" not in f.parts and not f.name.endswith(".proof.mjs"))  # a proof names what it plants

    def used(path: str) -> bool:
        name = Path(path).stem
        if name in ("__init__", "conftest"):
            return True
        if is_test(path) and name.startswith("test_") and re.search(r"^\s*(def test_|class Test)", (ROOT / path).read_text(), re.M):
            return True  # pytest runs it
        # A test's import keeps test support alive, never the code under test.
        if any(name in names for other, names in imports.items() if other != path and (is_test(path) or not is_test(other))):
            return True
        return re.search(rf"(?<![\w-]){re.escape(name)}\.py\b", told) is not None

    return {p for p in paths if not used(p)}


@pytest.fixture(scope="module")
def reported() -> dict[str, str]:
    """Each finding (`path` or `path#name`) and what is wrong with it."""
    paths = modules()
    assert len(paths) > 100, "the walk did not find the code"
    everywhere = unnamed(paths)
    found = {item: "only tests use it" for item in unnamed([p for p in paths if not is_test(p)])}
    found |= {item: "nothing uses it" for item in everywhere}
    found |= {item: "imported but unused" for item in unused_imports()}
    found |= {item: "nothing imports it or says to run it" for item in orphans(paths)}
    return found


def kept() -> list[str]:
    return [item for entry in json.loads((ROOT / LIST).read_text())["python"] for item in entry["items"]]


def test_no_python_is_left_that_nothing_uses(reported):
    found = "".join(f"\n  {item}: {why}" for item, why in sorted(reported.items()) if item not in kept())
    if found:
        pytest.fail(f"Unused code:{found}\n"
                    "Delete it (and a test that only tests it). If something does use it in a way this cannot see (called by name "
                    f"by a library, run by hand, a seam a test needs), add it to {LIST} under \"python\" with the reason.",
                    pytrace=False)


def test_every_exception_is_still_reported_and_listed_once(reported):
    items = kept()
    stale = "".join(f"\n  {item}" for i, item in enumerate(items) if item not in reported or items.index(item) != i)
    if stale:
        pytest.fail(f"Stale in {LIST} (\"python\"): no longer reported, or listed twice. Delete:{stale}", pytrace=False)
