import pytest

from claim_checks.read import DEMOGRAPHY
from tests.claim_helpers import REAL, edited, entries_found, said

# (change, entry, what is wrong, what a fix looks like)
BROKEN = [
    (lambda d: d["profiles"]["urban"]["e0"].update(sources=["NOBODY1999"]), "urban.e0",
     "source id 'NOBODY1999' is not under `sources`", "use an id that is there (GK2007, "),
    (lambda d: d["sources"]["EDITORIAL2026"].update(url="docs/nowhere.md"), "sources.EDITORIAL2026",
     "docs/nowhere.md is not in the repository", "in `url:`, give the path"),
    (lambda d: d.update(research="docs/nowhere.md"), "research",
     "docs/nowhere.md is not in the repository", "in `research:`, give the path"),
]


@pytest.mark.parametrize("change, entry, problem, fix", BROKEN, ids=[b[1] for b in BROKEN])
def test_a_reference_to_nothing_says_what_would_exist(change, entry, problem, fix):
    text = said("demography_refs", edited(DEMOGRAPHY, change), DEMOGRAPHY, entry)
    assert problem in text and fix in text, text


def test_the_real_references_pass():
    assert entries_found("demography_refs", REAL) == set()
