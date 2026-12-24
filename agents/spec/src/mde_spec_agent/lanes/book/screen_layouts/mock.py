"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.screen_layouts.schema import ScreenLayoutsIn, ScreenLayoutsOut


def handle(given: ScreenLayoutsIn) -> ScreenLayoutsOut:
    return ScreenLayoutsOut()
