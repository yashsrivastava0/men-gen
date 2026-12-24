"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.things.schema import ThingsIn, ThingsOut


def handle(given: ThingsIn) -> ThingsOut:
    return ThingsOut()
