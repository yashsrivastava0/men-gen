"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.screen_works.schema import ScreenWorksIn, ScreenWorksOut


def handle(given: ScreenWorksIn) -> ScreenWorksOut:
    return ScreenWorksOut()
