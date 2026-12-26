"""Fast CI checks for docs/index.md coverage, living-doc relative links, and docs/log.d fragments."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"

_FENCED_CODE_RE = re.compile(r"```.*?```|~~~.*?~~~", re.DOTALL)
_INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
_MARKDOWN_LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)\n]+)\)")
_URL_SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")


def _strip_code(text: str) -> str:
    text = _FENCED_CODE_RE.sub("", text)
    return _INLINE_CODE_RE.sub("", text)


def _relative_link_targets(text: str) -> list[str]:
    targets: list[str] = []
    for match in _MARKDOWN_LINK_RE.finditer(_strip_code(text)):
        raw = match.group(1).strip()
        if raw.startswith("<") and ">" in raw:
            target = raw[1 : raw.index(">")].strip()
        else:
            target = raw.split()[0] if " " in raw else raw
        target = target.split("#", 1)[0].split("?", 1)[0]
        if not target or _URL_SCHEME_RE.match(target):
            continue
        targets.append(target)
    return targets


def _sent_to_work_machine(spec: Path) -> bool:
    """`manager offload send` pushes a spec with an `offload:` header straight to main, with no index line."""
    header = spec.read_text(encoding="utf-8").split("\n---", 1)[0]
    return header.startswith("---") and "\noffload:" in header


def check_index_coverage(docs_dir: Path) -> list[str]:
    errors: list[str] = []
    index_path = docs_dir / "index.md"
    indexed: set[Path] = set()

    for target in _relative_link_targets(index_path.read_text(encoding="utf-8")):
        resolved = (docs_dir / target).resolve()
        if not resolved.exists():
            errors.append(f"broken link in docs/index.md: {target}")
        else:
            indexed.add(resolved)

    # A job adds its index lines as docs/index.d/<job-id>.md (docs/log.d/README.md); the land step stitches them into
    # index.md, so until then they count as indexed. Their links are relative to docs/, as index.md's are.
    index_d = docs_dir / "index.d"
    for fragment in sorted(index_d.glob("*.md")) if index_d.exists() else []:
        for target in _relative_link_targets(fragment.read_text(encoding="utf-8")):
            resolved = (docs_dir / target).resolve()
            if not resolved.exists():
                errors.append(f"broken link in docs/index.d/{fragment.name}: {target}")
            else:
                indexed.add(resolved)

    for md_path in sorted(docs_dir.rglob("*.md")):
        rel = md_path.relative_to(docs_dir)
        if rel == Path("index.md") or rel.parts[0] in ("log.d", "index.d"):
            continue
        if md_path.name == "task.md" and _sent_to_work_machine(md_path):
            continue
        if md_path.resolve() not in indexed:
            errors.append(f"missing from docs/index.md: {rel.as_posix()}")

    return errors


def check_living_docs_links(repo_root: Path) -> list[str]:
    living: list[Path] = []
    ops_dir = repo_root / "docs" / "ops"
    if ops_dir.exists():
        living.extend(sorted(ops_dir.rglob("*.md")))
    for rel in ("docs/log.md", "README.md", "AGENTS.md", "footsteps-web/AGENTS.md"):
        candidate = repo_root / rel
        if candidate.exists():
            living.append(candidate)

    errors: list[str] = []
    for doc_path in living:
        rel_doc = doc_path.relative_to(repo_root).as_posix()
        for target in _relative_link_targets(doc_path.read_text(encoding="utf-8")):
            if not (doc_path.parent / target).resolve().exists():
                errors.append(f"broken link in {rel_doc}: {target}")
    return errors


def check_log_fragments(docs_dir: Path) -> list[str]:
    log_d = docs_dir / "log.d"
    if not log_d.exists():
        return []

    errors: list[str] = []
    for fragment in sorted(log_d.glob("*.md")):
        if fragment.name == "README.md":
            continue
        for target in _relative_link_targets(fragment.read_text(encoding="utf-8")):
            if target == ".." or target.startswith("../"):
                errors.append(
                    f"log.d fragment must link relative to docs/ (no ../): {fragment.name} -> {target}"
                )
            elif not (docs_dir / target).resolve().exists():
                errors.append(
                    f"broken link in log.d fragment (relative to docs/): {fragment.name} -> {target}"
                )
    return errors


# Every agent session loads AGENTS.md whole, and Manager's daemon warns above this size (Steady task f19f0a66).
AGENTS_MD_BUDGET_BYTES = 8192


def test_agents_md_within_budget() -> None:
    size = (ROOT / "AGENTS.md").stat().st_size
    assert size <= AGENTS_MD_BUDGET_BYTES, "move subsystem detail from AGENTS.md to docs/architecture.md"


def test_docs_index_coverage() -> None:
    assert check_index_coverage(DOCS) == []


def test_living_docs_links_resolve() -> None:
    assert check_living_docs_links(ROOT) == []


def test_log_fragments_links() -> None:
    assert check_log_fragments(DOCS) == []


def test_check_index_coverage_flags_missing_and_broken(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    (docs / "ops").mkdir(parents=True)
    (docs / "log.d").mkdir(parents=True)
    (docs / "ops" / "covered.md").write_text("# covered\n", encoding="utf-8")
    (docs / "ops" / "uncovered.md").write_text("# uncovered\n", encoding="utf-8")
    (docs / "log.d" / "README.md").write_text("# readme\n", encoding="utf-8")
    (docs / "log.d" / "job-123.md").write_text("## entry\n", encoding="utf-8")
    (docs / "index.md").write_text(
        "- [covered](ops/covered.md)\n- [missing](ops/does-not-exist.md)\n",
        encoding="utf-8",
    )

    errors = check_index_coverage(docs)
    assert errors == [
        "broken link in docs/index.md: ops/does-not-exist.md",
        "missing from docs/index.md: ops/uncovered.md",
    ]


def test_check_index_coverage_leaves_out_only_sent_specs(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    for name, text in {
        "0001-sent": "---\ntype: spec\noffload: work\n---\n# x\n",
        "0002-landed": "---\ntype: spec\noffload: done\n---\n# x\n",
        "0003-ours": "---\ntype: spec\n---\noffload: work\n",
    }.items():
        (docs / "tasks" / name).mkdir(parents=True)
        (docs / "tasks" / name / "task.md").write_text(text, encoding="utf-8")
    (docs / "index.md").write_text("# index\n", encoding="utf-8")

    assert check_index_coverage(docs) == ["missing from docs/index.md: tasks/0003-ours/task.md"]


def test_check_index_coverage_counts_index_fragments(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    (docs / "tasks" / "0001-x").mkdir(parents=True)
    (docs / "index.d").mkdir(parents=True)
    (docs / "tasks" / "0001-x" / "task.md").write_text("# x\n", encoding="utf-8")
    (docs / "tasks" / "0001-x" / "plan.md").write_text("# plan\n", encoding="utf-8")
    (docs / "index.md").write_text("# index\n", encoding="utf-8")
    (docs / "index.d" / "job-1.md").write_text(
        "## Tasks\n\n- [x](tasks/0001-x/task.md) ([gone](tasks/0001-x/gone.md))\n",
        encoding="utf-8",
    )

    assert check_index_coverage(docs) == [
        "broken link in docs/index.d/job-1.md: tasks/0001-x/gone.md",
        "missing from docs/index.md: tasks/0001-x/plan.md",
    ]


def test_check_living_docs_links_flags_broken_and_ignores_urls_and_code(tmp_path: Path) -> None:
    (tmp_path / "docs" / "ops").mkdir(parents=True)
    (tmp_path / "docs" / "ops" / "a.md").write_text(
        (
            "[ok](../../README.md#top)\n"
            "[web](https://example.com/nope)\n"
            "`[inline](nope.md)`\n"
            "```\n[fenced](nope.md)\n```\n"
            "[broken](missing.md)\n"
        ),
        encoding="utf-8",
    )
    (tmp_path / "README.md").write_text("# readme\n", encoding="utf-8")

    errors = check_living_docs_links(tmp_path)
    assert errors == ["broken link in docs/ops/a.md: missing.md"]


def test_check_log_fragments_flags_parent_relative_and_broken_links(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    (docs / "ops").mkdir(parents=True)
    (docs / "log.d").mkdir(parents=True)
    (docs / "ops" / "names.md").write_text("# names\n", encoding="utf-8")
    (docs / "log.d" / "README.md").write_text("[example](../ops/names.md)\n", encoding="utf-8")
    (docs / "log.d" / "job-1.md").write_text(
        "[good](ops/names.md)\n[bad-rel](../ops/names.md)\n[bad-target](ops/missing.md)\n",
        encoding="utf-8",
    )

    errors = check_log_fragments(docs)
    assert errors == [
        "log.d fragment must link relative to docs/ (no ../): job-1.md -> ../ops/names.md",
        "broken link in log.d fragment (relative to docs/): job-1.md -> ops/missing.md",
    ]
