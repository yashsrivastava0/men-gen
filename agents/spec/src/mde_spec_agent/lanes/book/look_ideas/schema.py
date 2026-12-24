"""What spec.book.look_ideas is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class LookIdeasIn(BookIn):
    order: str = ""


class LookIdeasOut(BookOut):
    notes: list[str] = []
