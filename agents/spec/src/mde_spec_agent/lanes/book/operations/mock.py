"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.operations.schema import OperationsIn, OperationsOut


def handle(given: OperationsIn) -> OperationsOut:
    return OperationsOut()
