"""The answer without a model: from the lines that were given, nothing invented."""

from __future__ import annotations

from mde_spec_agent.lanes.book.builder_check.schema import BuilderCheckIn, BuilderCheckOut


def handle(given: BuilderCheckIn) -> BuilderCheckOut:
    return BuilderCheckOut()
