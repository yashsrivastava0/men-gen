"""``scripts/docs_check.py`` keeps what every session reads short (the owner: files "updated on and on and on" cost money)."""

from __future__ import annotations

from pathlib import Path

import pytest

from scripts import docs_check

HEAD = "# Decision log\n\nHow to log.\n\n## Decisions\n\n### A heading (D-001 to D-002)\n\n"
GOOD = "- D-001 One thing is so (owner), 2027-01-01\n- D-002 Another (replaces D-001), 2027-01-02\n"


def test_the_repository_is_within_its_limits() -> None:
    assert docs_check.size_problems(docs_check.ROOT) == []
    log = docs_check.ROOT / docs_check.DECISIONS
    assert docs_check.decision_problems(log.read_text(encoding="utf-8")) == []


@pytest.mark.parametrize("name", sorted(docs_check.LIMITS))
def test_a_file_over_its_limit_is_named_with_what_to_do(name: str, tmp_path: Path) -> None:
    limit, advice = docs_check.LIMITS[name]
    path = tmp_path / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x" * limit * 1024)
    assert docs_check.size_problems(tmp_path) == []
    path.write_bytes(b"x" * (limit * 1024 + 1))
    (problem,) = docs_check.size_problems(tmp_path)
    assert problem.startswith(name) and advice in problem


def test_the_archive_has_no_limit() -> None:
    assert not [name for name in docs_check.LIMITS if name.startswith(docs_check.ARCHIVE)]


def test_a_decision_is_one_line() -> None:
    assert docs_check.decision_problems(HEAD + GOOD) == []
    long = f"- D-003 {'so ' * 70}and so, 2027-01-02\n"
    (problem,) = docs_check.decision_problems(HEAD + GOOD + long)
    assert problem.startswith(f"{docs_check.DECISIONS}:11: ") and "at most 200" in problem


@pytest.mark.parametrize(
    "line",
    [
        "- D-003 No date at the end\n",
        "- D-003 The old form (2027-01-02, lead). Reason: it was long.\n",
        "- D-003 One line, 2027-01-02\n  and its reasons on the next\n",
        "> **2027-01-02: a banner**\n",
    ],
)
def test_reasons_and_banners_are_refused(line: str) -> None:
    (problem,) = docs_check.decision_problems(HEAD + GOOD + line)
    assert "commit message" in problem


def test_a_number_is_used_once() -> None:
    (problem,) = docs_check.decision_problems(HEAD + GOOD + "- D-002 Again, 2027-01-02\n")
    assert "D-002 is used twice" in problem
