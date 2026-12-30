"""The parts of claims_check.py: what a claim is (model), how the fact files become claims (read), and one module per
kind of check. The table of checks, with what each is for, is in claims_check.py.

A check module has one `find(facts)`, which yields a `Fault` for each thing wrong; the table says which rule it counts
under. A fault names the file and claim, says what is missing and what a valid fix looks like: enough for an agent to
act on without reading the check.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]  # footstep-generator/
ROOT = HERE.parent
for folder in (HERE, HERE / "anthropology", ROOT / "deploy" / "budgie" / "api"):  # input_errors, deep, what deep imports
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))
