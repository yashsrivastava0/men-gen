"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.settle.schema import SettleIn, SettleOut


def handle(given: SettleIn) -> SettleOut:
    return SettleOut()
