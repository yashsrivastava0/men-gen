"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataIn, PretendDataOut


def handle(given: PretendDataIn) -> PretendDataOut:
    return PretendDataOut()
