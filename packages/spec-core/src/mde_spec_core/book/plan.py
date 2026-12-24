"""``build/plan.json``: who builds what, in which order, and exactly which files and parts each worker reads."""

from __future__ import annotations

from typing import Any

from .book import Book


def build_plan(book: Book, files: dict[str, str]) -> dict[str, Any]:
    return {"workers": []}


def portion(plan: dict[str, Any], files: dict[str, str], worker: str) -> str:
    """The exact text one worker reads, in order: what the 28,000 tokens are counted on."""
    return ""
