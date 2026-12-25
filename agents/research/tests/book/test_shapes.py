"""The shapes of the book and the hand-written example that shows them. The example is checked like a real book: every
quote stands on its page, every number that is named exists."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from support.book_example import example_book, example_run
from support.book_world import FIXTURES

from mde_research_agent.core.quotes import verify_quote
from mde_research_agent.domain.book import Book, LayoutRef, lines_of, walk

FILE = FIXTURES / "example-book.json"


def test_the_example_file_is_the_example() -> None:
    want = json.dumps(example_book().to_json_dict(), ensure_ascii=False, indent=1) + "\n"
    if not FILE.is_file():
        FILE.write_text(want, encoding="utf-8")
    assert FILE.read_text(encoding="utf-8") == want, (
        "delete the file and run this test again to write it new"
    )


def test_a_book_survives_the_way_to_json_and_back() -> None:
    book = example_book()
    again = Book.model_validate_json(json.dumps(book.to_json_dict()))
    assert again == book
    assert book.to_json_dict()["schema"] == "research.book.v1"


def test_every_number_the_example_names_exists() -> None:
    book = example_book()
    known = {rec.id for _, rec in walk(book) if hasattr(rec, "id")}  # type: ignore[attr-defined]
    named: set[str] = set()
    for _, rec in walk(book):
        for field in ("finds", "borrows", "references", "not_found", "seen_in"):
            value = getattr(rec, field, None)
            if isinstance(value, list) and value and isinstance(value[0], str):
                named |= set(value)
    assert named <= known, sorted(named - known)


def test_a_found_line_names_its_finds_and_a_usual_line_none() -> None:
    for where, line in lines_of(example_book()):
        assert bool(line.finds) or line.mark == "usual", where
        assert not (line.mark == "usual" and line.finds), where


def test_a_layout_reference_is_exact() -> None:
    book = example_book()
    seen = [y for y in book.layouts if y.mark == "seen"]
    assert len(seen) == 3
    for y in seen:
        assert isinstance(y, LayoutRef)
        assert all(z.top < z.bottom for z in y.zones)
        assert all(p.what and (p.width or p.place) for z in y.zones for p in z.parts), y.id


@pytest.mark.asyncio
async def test_every_quote_of_the_example_stands_on_its_page(tmp_path: Path) -> None:
    ctx, state = await example_run(tmp_path)
    for f in state.finds:
        page = ctx.pool.text(f.page)
        clean = re.sub(
            r"\*\*|\[([^\]]+)\]\([^)]+\)", lambda m: m[1] or "", page
        )  # what the reader's markdown adds
        assert verify_quote(f.quote, clean) or f.quote in clean, f.id
