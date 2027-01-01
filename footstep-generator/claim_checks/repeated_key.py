from collections.abc import Iterator

from claim_checks.model import Facts, Fault


def find(facts: Facts) -> Iterator[Fault]:
    for file, key, line in facts.repeated:
        yield Fault(file, f"line {line}, key {key!r}", "the key is already set in this entry",
                    f"leave one `{key}:` line in that block: delete the wrong one (the loader silently uses the last)")
