"""The one shape of an error about an input: which file, which entry, what is wrong and what to do about it.

Agents edit the files these name, so a message must be enough to act on without reading the code.
"""


def message(file: str, entry: str, problem: str, fix: str) -> str:
    return f"{file}: {entry}: {problem}. Fix: {fix}."


class InputError(ValueError):
    def __init__(self, file: str, entry: str, problem: str, fix: str):
        super().__init__(message(file, entry, problem, fix))
