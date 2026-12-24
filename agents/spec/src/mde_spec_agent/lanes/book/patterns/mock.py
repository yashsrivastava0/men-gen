"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.patterns.schema import PatternsIn, PatternsOut


def handle(given: PatternsIn) -> PatternsOut:
    return PatternsOut()
