"""What spec.book.ways is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class WaysIn(BookIn):
    order: str = ""


class WaysOut(BookOut):
    notes: list[str] = []
