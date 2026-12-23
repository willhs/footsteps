#!/usr/bin/env python3
"""Where each data file lives on the server: the app's own table, footsteps-web/lib/dataFiles.json.

Read by anthropology/build.py, scripts/check_data_drift.py and scripts/smoke.sh, so they ask for what the app asks for.
Standard library only: the drift check and the smoke test run without the Poetry environment.

    data_files.py <dataset> <file>   # prints the address with its ?v=, {placeholders} left to fill
"""
import json
import sys
from pathlib import Path

TABLE = Path(__file__).resolve().parents[1] / "footsteps-web" / "lib" / "dataFiles.json"


def datasets() -> dict:
    return json.loads(TABLE.read_text(encoding="utf-8"))


def template(dataset: str, file: str) -> str:
    """The address with its dataset's ?v=, {placeholders} unfilled."""
    entry = datasets()[dataset]
    path_pattern = entry["files"][file]
    return f"{path_pattern}?v={entry['version']}" if "version" in entry else path_pattern


def url(dataset: str, file: str, **values) -> str:
    """The address the app asks for."""
    return template(dataset, file).format(**values)


def path(dataset: str, file: str, **values) -> str:
    """The address without its ?v=, for a caller with its own cache buster."""
    return url(dataset, file, **values).split("?")[0]


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    print(template(*sys.argv[1:]))
