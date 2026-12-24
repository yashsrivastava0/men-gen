"""What spec.book.screen_layouts is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class ScreenLayoutsIn(BookIn):
    order: str = ""


class ScreenLayoutsOut(BookOut):
    notes: list[str] = []
