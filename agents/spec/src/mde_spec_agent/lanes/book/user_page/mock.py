"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.user_page.schema import UserPageIn, UserPageOut


def handle(given: UserPageIn) -> UserPageOut:
    return UserPageOut()
