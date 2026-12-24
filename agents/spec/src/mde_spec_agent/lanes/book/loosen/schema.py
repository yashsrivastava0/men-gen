"""What spec.book.loosen is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class LoosenIn(BookIn):
    order: str = ""


class LoosenOut(BookOut):
    notes: list[str] = []
