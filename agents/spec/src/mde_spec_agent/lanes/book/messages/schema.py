"""What spec.book.messages is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class MessagesIn(BookIn):
    order: str = ""


class MessagesOut(BookOut):
    notes: list[str] = []
