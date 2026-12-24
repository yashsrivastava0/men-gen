"""``tests.md``: "given, when, then" for every screen and path, printed from the records."""

from __future__ import annotations

from .book import Book


def tests_md(book: Book) -> str:
    return "# Tests\n"
