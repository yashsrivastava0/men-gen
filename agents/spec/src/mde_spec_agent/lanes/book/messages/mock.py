"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.messages.schema import MessagesIn, MessagesOut


def handle(given: MessagesIn) -> MessagesOut:
    return MessagesOut()
