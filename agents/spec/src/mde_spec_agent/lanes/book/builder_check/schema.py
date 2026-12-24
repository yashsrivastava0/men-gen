"""What spec.book.builder_check is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class BuilderCheckIn(BookIn):
    order: str = ""


class BuilderCheckOut(BookOut):
    notes: list[str] = []
