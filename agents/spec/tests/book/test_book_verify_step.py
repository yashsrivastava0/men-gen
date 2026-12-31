"""Agent 4 in a book run (D-494 to D-496): it runs between the family check and the words, and alone on a copy."""

from __future__ import annotations

import json
from pathlib import Path

from mde_spec_agent.lanes.book import STEPS
from mde_spec_agent.lanes.book.step_verify import BEFORE, REPORT, VERIFIED
from mde_spec_agent.run.pipeline import BOOK_LAYOUT
from mde_spec_core.book.trace import read_trace

VERIFY_CALLS = {"ver.book.same", "ver.book.clash", "ver.book.thin", "ver.book.enrich"}


def test_the_step_stands_before_the_words_the_checks_and_the_printing() -> None:
    names = [n for stage in BOOK_LAYOUT for n in stage]
    at = names.index("book_verify")
    assert names[at - 1] == "book_family" and names[at + 1 :] == ["book_words", "book_check", "book_page", "book_print"]  # fmt: skip
    assert "book_verify" in STEPS


def test_a_run_asks_verify_and_writes_what_is_left_open(small, whole_run) -> None:
    folder: Path = whole_run(small)
    asked = {x.name for x in read_trace(folder) if x.kind == "call"}
    assert asked >= VERIFY_CALLS
    report = json.loads((folder / REPORT).read_text(encoding="utf-8"))
    assert report["schema"] == "spec.verify.v1" and "verify" in report["checked_by"]
    assert not [f for f in report["findings"] if f["severity"] == "blocker"]
    assert (folder / VERIFIED).is_file() and (folder / BEFORE).is_file()
