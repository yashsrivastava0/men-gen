"""What spec.book.look is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class LookIn(BookIn):
    order: str = ""


class LookOut(BookOut):
    notes: list[str] = []
