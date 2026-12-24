"""Mock handler of ``cmp.package_shared``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_shared.schema import SharedInput, SharedOutput
from mde_compass.engine.package_floor import floor_shared


def handle(inp: SharedInput) -> SharedOutput:
    return floor_shared(inp)
