#!/usr/bin/env python3
"""Every claim in the hand-written fact files has a source, dates that make sense, a place that exists, and no other
entry saying something else about the same people and time.

    poetry run python footstep-generator/claims_check.py

Each file is read into `Claim`s (claim_checks/read.py), and each check in `CHECKS` below looks at them on its own. What
the check found on the day it was written is recorded per rule in claims_baseline.json; it fails only when a rule finds
more than that. A finding is fixed in the fact file, never by adding it to the baseline. A source is never written from
memory.

Owned elsewhere and not repeated here: how each source was verified (tests/test_anthropology_deep.py,
languages_expansions.py, tests/test_time_use_sources.py), and the basis of each model number in arrivals.yaml, including
its habitat rules (tests/test_prehistory_sources.py).
"""
from __future__ import annotations

import json
import sys
from collections.abc import Iterable
from pathlib import Path

from claim_checks import (HERE, ROOT, agreement, band_ranges, band_species, dates, demography_range, demography_refs,
                          duplicate_id, makers, place, repeated_key, same_box, source)
from claim_checks.model import Check, Claim, Facts, Finding
from claim_checks.read import FILES, read_facts, real_files
from input_errors import InputError

BASELINE = HERE / "claims_baseline.json"

# Every kind of check, in the order it reports: (name, rule it counts under, what it is for, the check).
CHECKS = (
    Check("repeated_key", "contradiction",
          "No key is written twice in one entry, where the second would silently replace the first.", repeated_key.find),
    Check("source", "no-source",
          "Every claim says where it was read.", source.find),
    Check("dates", "dates",
          "Dates run from older to newer, hold their central year and do not pass the last year on the map.", dates.find),
    Check("place", "place",
          "Every box and polygon is on the globe and has land in it.", place.find),
    Check("duplicate_id", "contradiction",
          "Each entry in a file has its own id.", duplicate_id.find),
    Check("agreement", "contradiction",
          "Two entries about the same people, ground and time say the same thing.", agreement.find),
    Check("same_box", "contradiction",
          "Two arrival regions with exactly the same box give it the same arrival dates.", same_box.find),
    Check("makers", "contradiction",
          "A toolkit does not start before its only makers arrived, or outlast them.", makers.find),
    Check("band_species", "reference",
          "Every kind of human drawn as bands is one the arrival table knows.", band_species.find),
    Check("band_ranges", "contradiction",
          "Bands are drawn at least partly inside the box the arrival table gives that kind.", band_ranges.find),
    Check("demography_refs", "reference",
          "Each source id and document a demography number points at exists.", demography_refs.find),
    Check("demography_range", "contradiction",
          "Each demography value lies inside its own range.", demography_range.find),
)


def run(checks: Iterable[Check], facts: Facts) -> list[Finding]:
    return [Finding(check.rule, fault.file, fault.entry, fault.problem, fault.fix)
            for check in checks for fault in check.find(facts)]


def findings(texts: dict[str, str], land: place.Land, root: Path = ROOT) -> tuple[list[Claim], list[Finding]]:
    """Every claim in the files (path -> text), and everything wrong with them."""
    facts = read_facts(texts, land, root)
    return facts.claims, run(CHECKS, facts)


def grown(found: list[Finding], recorded: dict[str, list[str]]) -> list[Finding]:
    """The findings to fail on: for each rule that now finds more than was recorded, those not in the record."""
    out = []
    for rule in sorted({f.rule for f in found}):
        now, before = [f for f in found if f.rule == rule], recorded.get(rule, [])
        if len(now) > len(before):
            out += [f for f in now if f.key not in before] or now  # the same entry, wrong twice over
    return out


def main() -> int:
    try:
        claims, found = findings(real_files(), place.Land())
    except InputError as error:  # a file that cannot be read into claims: nothing was checked
        print(f"FAILED: {error}", file=sys.stderr)
        return 1
    recorded = json.loads(BASELINE.read_text())
    print(f"{len(claims)} claims in {len(FILES)} files; {len(found)} findings")
    for rule in sorted({f.rule for f in found} | set(recorded)):
        now = sum(f.rule == rule for f in found)
        print(f"  {rule}: {now} (recorded {len(recorded.get(rule, []))})")
    for finding in found:
        print(f"[{finding.rule}] {finding}")
    new = grown(found, recorded)
    if new:
        print(f"\nFAILED: {len(new)} new, over what {BASELINE.name} records (fix each in the file it names, not by "
              "adding it there):", file=sys.stderr)
        for finding in new:
            print(f"  [{finding.rule}] {finding}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
