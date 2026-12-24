"""What spec.book.character is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class CharacterIn(BookIn):
    order: str = ""


class CharacterOut(BookOut):
    notes: list[str] = []
