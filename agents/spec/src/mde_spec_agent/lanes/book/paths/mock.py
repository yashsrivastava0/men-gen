"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.paths.schema import PathsIn, PathsOut


def handle(given: PathsIn) -> PathsOut:
    return PathsOut()
