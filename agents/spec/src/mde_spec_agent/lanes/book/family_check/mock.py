"""The answer without a model: nothing is changed."""

from __future__ import annotations

from mde_spec_agent.lanes.book.family_check.schema import FamilyCheckIn, FamilyCheckOut


def handle(given: FamilyCheckIn) -> FamilyCheckOut:
    return FamilyCheckOut()
