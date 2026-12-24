"""What spec.book.words is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class WordsIn(BookIn):
    order: str = ""


class WordsOut(BookOut):
    notes: list[str] = []
