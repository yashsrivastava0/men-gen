"""The build book as files, printed from the records by code. The same records give the same bytes."""

from __future__ import annotations

from .book import RECORDS_FILE, Book, dumps


def print_book(book: Book) -> dict[str, str]:
    """``{path inside book/: text}``. When a look is chosen, only that one is printed."""
    return {RECORDS_FILE: dumps(book)}
