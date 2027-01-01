"""A research book is read sheet by sheet: the sheets of the need's numbers, else the summary and the sheet list, whole
lines within the research share, nothing to cite. A run without a book is read as before."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import read_research
from mde_spec_agent.lanes.product.kit import research as kr

BOOK = (
    Path(__file__).resolve().parents[4]
    / "research"
    / "tests"
    / "fixtures"
    / "book"
    / "example-book.json"
)


@pytest.fixture(scope="module")
def book() -> dict[str, Any]:
    return json.loads(BOOK.read_text(encoding="utf-8"))


def test_the_sheets_of_the_need_are_read(env, book) -> None:
    ctx = env.ctx("standard")
    view = read_research(book)
    for research in (book, view):
        read = kr.read_for(research, ["S02", "F02", "nothing"], lane="blueprint", profile=ctx.writer, config=ctx.config)  # fmt: skip
        text = "\n".join(read.lines)
        assert "SHEET F02 Borrow a tool" in text and "SHEET S02 One tool" in text
        assert "LAYOUT Y01" in text and "SHEET S03" not in text
        assert read.ids == [] and read.labels == [] and not read.thin
        assert read.note == kr.NOTE_BOOK


def test_ids_the_book_does_not_know_get_the_summary_and_the_sheet_list(env, book) -> None:
    ctx = env.ctx("standard")
    read = kr.read_for(book, ["FTR-002"], lane="blueprint", profile=ctx.writer, config=ctx.config)
    assert read.lines[0].startswith("RESEARCH SUMMARY: ")
    assert any(x.startswith("SHEET S04 Settings") for x in read.lines)
    assert not any(x.startswith("finds:") for x in read.lines)


def test_the_share_of_a_call_is_kept(env, book) -> None:
    ctx = env.ctx("standard")
    read = kr.read_for(book, [s["number"] for s in book["screens"]], lane="blueprint", profile=ctx.writer, config=ctx.config)  # fmt: skip
    budget = kr.research_chars(ctx.writer, ctx.config)
    assert sum(len(x) + 1 for x in read.lines) <= budget
    short = kr.digest(book, max_items=5, budget_chars=600)
    assert sum(len(x) + 1 for x in short.lines) <= 600 and short.dropped > 0


def test_the_digest_is_the_summary_and_one_line_per_sheet(book) -> None:
    read = kr.digest(read_research(book), max_items=40)
    assert len(read.lines) == len(book["summary"]) + 10 and read.ids == []
    assert read.note == kr.NOTE_BOOK
    assert not kr.is_thin(read_research(book))


def test_no_book_is_read_as_before(book) -> None:
    old = {"schema": "research.v5", "status": "complete", "items": []}
    assert kr.book_of(old) is None and kr.book_of(read_research(old)) is None
    assert kr.book_of(None) is None
    assert kr.digest(None, max_items=3).note.startswith("no research was available")


def test_a_run_folder_with_a_book_is_found_by_the_service(tmp_path: Path) -> None:
    from mde_spec_agent.service import SpecService

    (tmp_path / "research_book.json").write_text(BOOK.read_text(encoding="utf-8"), encoding="utf-8")
    _, path = SpecService._resolve_research(None, None, tmp_path)  # type: ignore[arg-type]
    assert path == tmp_path / "research_book.json"
    (tmp_path / "research.json").write_text("{}", encoding="utf-8")
    _, path = SpecService._resolve_research(None, None, tmp_path)  # type: ignore[arg-type]
    assert path == tmp_path / "research.json"


def test_a_run_folder_with_a_book_is_found_by_the_command(tmp_path: Path) -> None:
    from argparse import Namespace

    from mde_spec_agent.__main__ import _resolve_research

    asked = Namespace(research=str(tmp_path), no_research=False)
    assert _resolve_research(asked, None, []) == 2
    (tmp_path / "research_book.json").write_text("{}", encoding="utf-8")
    got = _resolve_research(asked, None, [])
    assert not isinstance(got, int) and got[0] == tmp_path / "research_book.json"
