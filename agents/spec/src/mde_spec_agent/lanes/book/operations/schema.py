"""What spec.book.operations is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class OperationsIn(BookIn):
    order: str = ""


class OperationsOut(BookOut):
    notes: list[str] = []
