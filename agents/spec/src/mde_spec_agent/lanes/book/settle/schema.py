"""What spec.book.settle is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class SettleIn(BookIn):
    order: str = ""


class SettleOut(BookOut):
    notes: list[str] = []
