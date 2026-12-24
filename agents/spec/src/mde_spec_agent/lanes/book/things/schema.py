"""What spec.book.things is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class ThingsIn(BookIn):
    order: str = ""


class ThingsOut(BookOut):
    notes: list[str] = []
