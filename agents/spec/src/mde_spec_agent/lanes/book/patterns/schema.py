"""What spec.book.patterns is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class PatternsIn(BookIn):
    order: str = ""


class PatternsOut(BookOut):
    notes: list[str] = []
