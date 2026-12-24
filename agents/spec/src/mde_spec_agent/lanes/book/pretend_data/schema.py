"""What spec.book.pretend_data is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class PretendDataIn(BookIn):
    order: str = ""


class PretendDataOut(BookOut):
    notes: list[str] = []
