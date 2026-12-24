"""What spec.book.judge is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class JudgeIn(BookIn):
    order: str = ""


class JudgeOut(BookOut):
    notes: list[str] = []
