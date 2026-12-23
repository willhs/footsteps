#!/usr/bin/env python3
"""Is the data on prod older than the code on main that makes it?

Data (grids, terrain, food, ...) is not in git: Will builds it on his Mac and publishes it by hand with
`GRID_ONLY=1 scripts/deploy-budgie.sh`. Code ships itself, so a merged data fix can sit unpublished
(the Philippines fix #178 waited 8 days). This compares, for each published dataset:

  - when its generator inputs last changed on main (the commit date of the last commit touching them), and
  - when prod's copy was made (the Last-Modified of one of its files; rsync -a keeps the file's own time).

A dataset is BEHIND when its inputs changed after prod's copy was made. Regenerating and publishing it clears it.

  scripts/check_data_drift.py [--base URL] [--markdown]

Exit 0 when every dataset is current, 1 when any is behind, 2 when anything could not be read or the check crashed
(2 wins over 1: a table with unreadable rows is not a trustworthy report).
Runs daily in .github/workflows/data-drift.yml, which keeps one GitHub issue open while anything is behind.

Limits: inputs are listed by hand below (each generator's own module imports, checked by test_inputs_cover_generator_imports), and a file regenerated on a
branch before its PR merged reads as older than the merge, so it shows BEHIND until republished (or until its
dataset's known_current names that commit).
"""
from __future__ import annotations

import argparse
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "footstep-generator"))
import data_files  # noqa: E402  where each file lives: the app's own table

PROD = "https://footsteps.willhs.me"
GEN = "footstep-generator"
REQUEST_TIMEOUT_S = 20
# A query string Cloudflare has not seen makes it ask budgie instead of answering from its edge cache. It must be new
# on every run: the edge caches a fixed one too (a fixed "?drift-check" read a week-old copy on 2026-12-06).
CACHE_BUST_KEY = "drift-check"


@dataclass(frozen=True)
class Dataset:
    name: str
    probe: str  # one file of the dataset on prod (data_files.path); every file of a set is written in the same run
    inputs: tuple[str, ...]  # repo paths whose changes mean the dataset needs regenerating
    publish: str  # how to rebuild it (the generator; deploy-budgie.sh then publishes)
    # A commit prod's copy is known to include although the file looks older: it was generated on a branch or
    # before committing. Changes up to and including it are not counted. Say how it was judged in a comment.
    known_current: str = ""


# Paths are git pathspecs from the repo root. Keep in step with scripts/deploy-budgie.sh sync_grid().
DATASETS: tuple[Dataset, ...] = (
    Dataset(
        "Modelled people before 10,000 BCE",
        data_files.path("modelledGrids", "people", year=-50000),
        (f"{GEN}/prehistory_population.py", f"{GEN}/prehistory/", f"{GEN}/grid_image.py",
         f"{GEN}/terrain_image.py", f"{GEN}/climate_series.py"),
        f"{GEN}/prehistory_population.py",
        # b72d37f (#205) only updated a comment in grid_image.py (gridData.ts -> peopleLevels.ts).
        known_current="b72d37f",
    ),
    Dataset(
        "HYDE people grids",
        data_files.path("hydeGrids", "people", year=1500),
        (f"{GEN}/grid_image.py",),
        f"{GEN}/grid_image.py",
        # b72d37f (#205) only updated a comment in grid_image.py (gridData.ts -> peopleLevels.ts).
        known_current="b72d37f",
    ),
    Dataset(
        "People 1950-2025",
        data_files.path("hydeGrids", "people", year=2000),
        (f"{GEN}/modern_population.py", f"{GEN}/grid_image.py"),
        f"{GEN}/modern_population.py",
        # 713b9fb (GHS-POP from 1980) was committed by Will 8 h after generating; the 1950/2000/2025 images
        # on prod were checked against it on 2026-12-06. b72d37f (#205) only updated a comment in grid_image.py.
        known_current="b72d37f",
    ),
    Dataset(
        "Climate-adjusted spread (?spread=1)",
        data_files.path("adjustedSpread", "people", year=-8000),
        (f"{GEN}/hyde_climate_spread.py", f"{GEN}/prehistory_population.py", f"{GEN}/prehistory/",
         f"{GEN}/terrain_image.py", f"{GEN}/grid_image.py", f"{GEN}/climate_series.py"),
        f"{GEN}/hyde_climate_spread.py",
        # c4b9b1d ("v3 images") was committed 5 h after the v3 images were made; prod serves them for ?v=3.
        # b72d37f (#205) only updated a comment in grid_image.py.
        known_current="b72d37f",
    ),
    Dataset(
        "Terrain images",
        data_files.path("terrain", "earth", year=-10000),
        (f"{GEN}/terrain_image.py", f"{GEN}/climate_series.py"),
        f"{GEN}/terrain_image.py",
        # Prod's images were made the minute 30ccfd6 (coasts at Spratt sea level) landed; every later change to these
        # files, up to 675a6b3, only adds --pastwater or moves code, so the ordinary images are unchanged.
        known_current="675a6b3",
    ),
    Dataset(
        "Past-water terrain images",
        data_files.path("terrain", "pastWater", year=-6000),
        (f"{GEN}/terrain_image.py", f"{GEN}/climate_series.py", f"{GEN}/past_water*.py",
         "footsteps-web/public/pastwater/"),
        f"{GEN}/terrain_image.py --pastwater",
    ),
    Dataset(
        "Habitat lookups",
        data_files.path("habitat", "biome", ka=0),
        (f"{GEN}/habitat_lookup.py",),
        f"{GEN}/habitat_lookup.py",
        # d0d245f added habitat_lookup.py 11 minutes after the published files were made.
        known_current="d0d245f",
    ),
    Dataset(
        "Animals (fauna)",
        data_files.path("fauna", "species"),
        (f"{GEN}/fauna/", f"{GEN}/habitat_lookup.py"),
        f"{GEN}/fauna/export_web.py",
    ),
    Dataset(
        "Food",
        data_files.path("food", "table"),
        (f"{GEN}/food/", f"{GEN}/habitat_lookup.py"),
        f"{GEN}/food/build.py, then food/export_web.py",
    ),
    Dataset(
        "Dated sites (?evidence=1)",
        data_files.path("evidence", "sites"),  # fetched by EvidenceNearby (footsteps-web/lib/evidence.ts)
        (f"{GEN}/evidence/p3k14c.py", f"{GEN}/evidence/regions.py", f"{GEN}/evidence/calibrate.py",
         f"{GEN}/prehistory/arrivals.yaml"),
        f"{GEN}/evidence/p3k14c.py",
        # Not pinned: prod's copy is from 13 Nov and 380b469 changed these inputs after it, so this reads BEHIND
        # until the sites are rebuilt and published.
    ),
)


@dataclass(frozen=True)
class Result:
    dataset: Dataset
    prod_made: datetime | None
    last_change: datetime | None
    last_commit: str
    error: str = ""

    @property
    def behind(self) -> bool:
        return bool(self.prod_made and self.last_change and self.last_change > self.prod_made)


def last_change(ds: Dataset) -> tuple[datetime | None, str]:
    """Commit date and subject of the last commit on HEAD touching the dataset's inputs (needs full history),
    leaving out known_current and everything before it."""
    revs = [f"{ds.known_current}..HEAD"] if ds.known_current else ["HEAD"]
    out = subprocess.run(
        ["git", "log", "-1", "--format=%cI%x09%h %s", *revs, "--", *ds.inputs],
        cwd=ROOT, check=True, capture_output=True, text=True,
    ).stdout.strip()
    if not out:
        return None, ""
    when, commit = out.split("\t", 1)
    return datetime.fromisoformat(when), commit


def prod_made(base: str, probe: str) -> datetime:
    bust = f"{CACHE_BUST_KEY}={time.time_ns()}"
    req = urllib.request.Request(f"{base}{probe}?{bust}", method="HEAD",
                                 headers={"User-Agent": "footsteps-data-drift-check"})
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_S) as resp:
        header = resp.headers.get("Last-Modified")
    if not header:
        raise ValueError("no Last-Modified header")
    return parsedate_to_datetime(header)


def check(base: str) -> list[Result]:
    results = []
    for ds in DATASETS:
        # One dataset that cannot be read (git or prod) is reported as unreadable, never as behind.
        try:
            changed, commit = last_change(ds)
        except (subprocess.CalledProcessError, ValueError, OSError) as e:
            results.append(Result(ds, None, None, "", error=f"git history of inputs: {e}"))
            continue
        try:
            made = prod_made(base, ds.probe)
        except (urllib.error.URLError, ValueError, TimeoutError) as e:
            results.append(Result(ds, None, changed, commit, error=f"{ds.probe}: {e}"))
            continue
        results.append(Result(ds, made, changed, commit))
    return results


def day(t: datetime | None) -> str:
    return t.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if t else "?"


def since(ds: Dataset) -> str:
    return f"no change since {ds.known_current}" if ds.known_current else "never changed"


def report(results: list[Result], markdown: bool) -> str:
    behind = [r for r in results if r.behind]
    failed = [r for r in results if r.error]
    lines = []
    if markdown:
        if behind:
            lines.append(f"🔴 **{len(behind)} dataset(s) on prod are older than main.** "
                         "Regenerate them, then `GRID_ONLY=1 scripts/deploy-budgie.sh`.\n")
        lines += ["| | Dataset | Prod copy made | Inputs last changed on main | Rebuild with |",
                  "|---|---|---|---|---|"]
        for r in results:
            mark = "🔴" if r.behind else ("⚠️" if r.error else "✅")
            change = f"{day(r.last_change)}<br>{r.last_commit}" if r.last_commit else since(r.dataset)
            made = r.error if r.error else day(r.prod_made)
            lines.append(f"| {mark} | {r.dataset.name} | {made} | {change} | `{r.dataset.publish}` |")
        lines.append("\n_Checked daily by `scripts/check_data_drift.py`; this issue closes itself once prod catches up._")
    else:
        for r in results:
            state = "BEHIND" if r.behind else ("ERROR " if r.error else "ok    ")
            main_side = f"{day(r.last_change)} {r.last_commit}" if r.last_commit else since(r.dataset)
            detail = r.error or f"prod {day(r.prod_made)}, main {main_side}"
            lines.append(f"{state} {r.dataset.name}: {detail}")
        lines.append(f"\n{len(behind)} behind, {len(failed)} unreadable, {len(results)} checked.")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--base", default=PROD)
    parser.add_argument("--markdown", action="store_true", help="a table for the GitHub issue")
    args = parser.parse_args()
    try:
        results = check(args.base.rstrip("/"))
        text = report(results, args.markdown)
    except Exception as e:  # noqa: BLE001 - anything unexpected must read as "could not check", never as "behind"
        print(f"data drift check crashed: {type(e).__name__}: {e}", file=sys.stderr)
        return 2
    print(text)
    if any(r.error for r in results):
        return 2
    return 1 if any(r.behind for r in results) else 0


if __name__ == "__main__":
    sys.exit(main())
