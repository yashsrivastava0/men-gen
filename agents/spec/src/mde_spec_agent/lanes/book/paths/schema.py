"""What spec.book.paths is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class PathsIn(BookIn):
    order: str = ""


class PathsOut(BookOut):
    notes: list[str] = []
