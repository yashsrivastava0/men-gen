"""What spec.book.user_page is given and what it answers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class UserPageIn(BookIn):
    order: str = ""


class UserPageOut(BookOut):
    notes: list[str] = []
