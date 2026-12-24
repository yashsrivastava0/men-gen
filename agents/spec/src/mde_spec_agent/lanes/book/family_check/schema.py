"""What spec.book.family_check is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class FamilyCheckIn(BookIn):
    order: str = ""


class FamilyCheckOut(BookOut):
    notes: list[str] = []
