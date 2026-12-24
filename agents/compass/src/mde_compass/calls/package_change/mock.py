"""Mock handler of ``cmp.package_change``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_change.schema import ChangeInput, ChangeOutput
from mde_compass.engine.package_floor import floor_change


def handle(inp: ChangeInput) -> ChangeOutput:
    return floor_change(inp)
