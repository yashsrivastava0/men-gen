"""The pretend server's data: sets for empty, typical, very full and broken (``works/global/pretend-data.json``)."""

from __future__ import annotations

import json

from .book import Book


def pretend_json(book: Book) -> str:
    return json.dumps([r.model_dump(mode="json") for r in book.pretend], ensure_ascii=False, indent=1) + "\n"  # fmt: skip
