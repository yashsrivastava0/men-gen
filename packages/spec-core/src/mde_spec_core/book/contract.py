"""``routes.json`` and ``contract.yaml`` (OpenAPI 3.1), printed from the records."""

from __future__ import annotations

import json

from .book import Book


def routes_json(book: Book) -> str:
    return json.dumps([r.model_dump(mode="json") for r in book.routes], ensure_ascii=False, indent=1) + "\n"  # fmt: skip


def openapi_yaml(book: Book) -> str:
    return f"openapi: 3.1.0\ninfo: {{title: {json.dumps(book.meta.name)}, version: '1'}}\npaths: {{}}\n"
