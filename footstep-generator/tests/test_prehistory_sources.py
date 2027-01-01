"""Every number behind the modelled population names its source or says it is our guess.

Two files hold those numbers: prehistory_population.py and prehistory/arrivals.yaml. What a basis is: provenance.py.
"""
import ast
import inspect
import sys
from pathlib import Path
from typing import get_type_hints

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import prehistory_population as pp
from provenance import Guess, Source

CODE = Path(pp.__file__).read_text()
TABLE = pp.load_table()

# Nothing and all: the ends of a share, a first index. Any other number in a function must be a named constant.
PLAIN_NUMBERS = {0, 1}
# Arguments that say how to compute or draw, not how many people.
MECHANICAL_ARGUMENTS = {"axis", "maxsize", "method", "quality", "fill", "width"}
# Functions that pack bytes or print; no number in them reaches a cell's people.
FORMAT_FUNCTIONS = {"encode_people", "run", "main"}


def numbers_in(node: ast.AST) -> list[ast.Constant]:
    return [n for n in ast.walk(node)
            if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool)]


def module_numbers(code: str) -> set[str]:
    """Names given a value with a number in it at the top of the file."""
    names = set()
    for node in ast.parse(code).body:
        if isinstance(node, (ast.Assign, ast.AnnAssign)) and node.value and numbers_in(node.value):
            for target in node.targets if isinstance(node, ast.Assign) else [node.target]:
                names |= {n.id for n in ast.walk(target) if isinstance(n, ast.Name)}
    return names


def bases(module) -> dict[str, list]:
    """The Source or Guess declared with each annotated name."""
    hints = get_type_hints(module, include_extras=True)
    return {name: [m for m in getattr(hint, "__metadata__", ()) if isinstance(m, (Source, Guess))]
            for name, hint in hints.items()}


def bare_numbers(code: str) -> list[str]:
    """Numbers written straight into a function or class, as 'function:line value'."""
    found = []
    for top in ast.parse(code).body:
        if not isinstance(top, (ast.FunctionDef, ast.ClassDef)):
            continue
        if top.name in FORMAT_FUNCTIONS:
            continue
        mechanical = {id(n) for k in ast.walk(top) if isinstance(k, ast.keyword) and k.arg in MECHANICAL_ARGUMENTS
                      for n in ast.walk(k.value)}
        found += [f"{top.name}:{n.lineno} {n.value}" for n in numbers_in(top)
                  if n.value not in PLAIN_NUMBERS and id(n) not in mechanical]
    return found


def has_number(value) -> bool:
    if isinstance(value, dict):
        return any(has_number(v) for v in value.values())
    if isinstance(value, list):
        return any(has_number(v) for v in value)
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_basis(value) -> bool:
    """{source: "..."} or {guess: "..."}, one of them, with words in it."""
    return (isinstance(value, dict) and len(value) == 1 and set(value) <= {"source", "guess"}
            and all(isinstance(v, str) and v.strip() for v in value.values()))


def table_gaps(table: dict) -> list[str]:
    """Numbers the model reads from arrivals.yaml with no basis."""
    gaps = []
    shared = table.get("field_basis", {})
    for region in table["regions"]:
        for field, value in region.items():
            if not has_number(value) or field == "alt":  # `alt` is a note about a contested date; the model never reads it
                continue
            if field == "arrival_ka_bp":
                sourced = bool(region.get("source", "").strip())
            else:
                sourced = is_basis(region.get(f"{field}_basis", shared.get(field)))
            if not sourced:
                gaps.append(f"{region['id']}.{field}")
    for name, rule in table["habitat_rules"].items():
        if has_number(rule) and not (rule.get("basis") in {"source", "guess"} and rule.get("rationale", "").strip()):
            gaps.append(f"habitat_rules.{name}")
    return gaps


# --- the check on the real files --------------------------------------------------

def test_every_constant_names_its_source_or_is_marked_a_guess():
    declared = bases(pp)
    missing = sorted(name for name in module_numbers(CODE) if len(declared.get(name, [])) != 1)
    assert not missing, f"declare each as Annotated[type, Source(...)] or Annotated[type, Guess(...)]: {missing}"


def test_no_bare_number_hides_in_a_formula():
    bare = bare_numbers(CODE)
    assert not bare, f"give each a name and a basis at the top of the file: {bare}"


def test_every_curve_figure_has_its_own_basis():
    for anchor in pp.WORLD_CURVE:
        for figure in (anchor.low, anchor.central, anchor.high):
            assert isinstance(figure.basis, (Source, Guess)), anchor.age_ka


def test_every_number_in_the_arrival_table_has_a_basis():
    assert table_gaps(TABLE) == []


def test_each_step_says_what_goes_in_what_comes_out_and_whose_work_it_is():
    for step in pp.STEPS:
        doc = inspect.getdoc(step) or ""
        assert all(part in doc for part in ("In:", "Out:", "Source:")), step.__qualname__


# --- the check catches what it should ---------------------------------------------

def test_the_check_sees_an_unsourced_constant():
    assert module_numbers("A = 3\nB: int = -4\nC, D = 5, 6\nE = {'x': 1.5}\nF = 'words'\nG = Path('x')") == set("ABCDE")


def test_the_check_sees_a_number_in_a_formula_but_not_an_axis():
    assert bare_numbers("def f(x):\n    return 1.7 * x.sum(axis=(1, 3)) + 0") == ["f:2 1.7"]
    assert bare_numbers("class M:\n    def f(self, x):\n        return x ** 2") == ["M:3 2"]


@pytest.mark.parametrize("kind", [Source, Guess])
def test_an_empty_basis_is_refused(kind):
    with pytest.raises(ValueError):
        kind("  ")


def test_the_check_sees_gaps_in_the_table():
    region = {"id": "r", "arrival_ka_bp": {"central": 5}, "source": "A 2000", "ramp_ka": 3}
    rule = {"bonus": 1.5, "basis": "guess", "rationale": "why"}

    def gaps(region_change=None, rule_change=None, shared=None):
        return table_gaps({"field_basis": {"ramp_ka": {"guess": "why"}} if shared is None else shared,
                           "regions": [{**region, **(region_change or {})}],
                           "habitat_rules": {"coast": {**rule, **(rule_change or {})}}})

    assert gaps() == []
    assert gaps(shared={}) == ["r.ramp_ka"]
    assert gaps(shared={"ramp_ka": {"guess": " "}}) == ["r.ramp_ka"]
    assert gaps({"source": ""}) == ["r.arrival_ka_bp"]
    assert gaps({"density_multiplier": [[5, 0.5]]}) == ["r.density_multiplier"]
    assert gaps({"density_multiplier": [[5, 0.5]], "density_multiplier_basis": {"source": "B 2001"}}) == []
    assert gaps(rule_change={"basis": "maybe"}) == ["habitat_rules.coast"]
