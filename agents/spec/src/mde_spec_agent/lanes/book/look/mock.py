"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.look.schema import LookIn, LookOut


def handle(given: LookIn) -> LookOut:
    return LookOut()
