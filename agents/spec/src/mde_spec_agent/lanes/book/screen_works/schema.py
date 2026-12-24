"""What spec.book.screen_works is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class ScreenWorksIn(BookIn):
    order: str = ""


class ScreenWorksOut(BookOut):
    notes: list[str] = []
