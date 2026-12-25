"""The answer without a model: no questions. What code can see is asked by the checks; a second look finds nothing closed."""

from __future__ import annotations

from mde_spec_agent.lanes.book.builder_check.schema import (
    BuilderCheckIn,
    BuilderCheckOut,
    StillRow,
)


def handle(given: BuilderCheckIn) -> BuilderCheckOut:
    left = {line.split(" ", 1)[0]: line.partition(" ")[2] for line in given.before.splitlines()}
    return BuilderCheckOut(still=[StillRow(question=q, answered=False, left=left.get(q, "")) for q in given.asked])  # fmt: skip
