"""For the claim checks' tests: the real fact files with one thing broken, and one check run over them alone."""

import sys
from functools import lru_cache
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import claims_check as cc  # noqa: E402
from claim_checks.place import Land  # noqa: E402
from claim_checks.read import read_facts, real_files  # noqa: E402

REAL = real_files()


@lru_cache(maxsize=None)
def land() -> Land:
    return Land()


def edited(file: str, change, texts: dict = REAL) -> dict:
    """The files with one of them changed as `change` says."""
    data = yaml.safe_load(texts[file])
    change(data)
    return {**texts, file: yaml.safe_dump(data, allow_unicode=True, sort_keys=False)}


def by_id(rows: list, entry: str) -> dict:
    return next(row for row in rows if row["id"] == entry)


def second_copy(data: dict, list_key: str, entry: str, **changes) -> None:
    data[list_key].append({**by_id(data[list_key], entry), **changes})


def found(check: str, texts: dict) -> list:
    """What this one check finds in the files."""
    one = [c for c in cc.CHECKS if c.name == check]
    return cc.run(one, read_facts(texts, land()))


def said(check: str, texts: dict, file: str, entry: str) -> str:
    """The one message this check gives about `entry`: it starts with the file and claim, and says how to fix it."""
    hits = [f for f in found(check, texts) if (f.file, f.entry) == (file, entry)]
    assert len(hits) == 1, f"expected one {check} finding for {file}: {entry}, got:\n" + "\n".join(map(str, hits))
    text = str(hits[0])
    assert text.startswith(f"{file}: {entry}: ") and ". Fix: " in text, text
    return text


def entries_found(check: str, texts: dict) -> set[str]:
    return {f.entry for f in found(check, texts)}
