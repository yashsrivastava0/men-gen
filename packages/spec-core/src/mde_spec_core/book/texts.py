"""Every text the app shows, with a key minted by code from the record it belongs to (``order_check.send_order.price_changed``)."""

from __future__ import annotations

import json

from .book import Book
from .works import Word


def texts_of(book: Book) -> list[Word]:
    """The texts as the writers drafted them, in the app's first language."""
    return []


def words_json(book: Book, language: str) -> str:
    """``words/<language>.json``: key -> text, sorted by key."""
    data = {w.key: w.text for w in book.words if w.language == language}
    return json.dumps(dict(sorted(data.items())), ensure_ascii=False, indent=1) + "\n"
