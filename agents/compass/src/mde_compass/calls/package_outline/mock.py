"""Mock handler of ``cmp.package_outline``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_outline.schema import OutlineInput, OutlineOutput
from mde_compass.engine.package_floor import floor_outline


def handle(inp: OutlineInput) -> OutlineOutput:
    return floor_outline(inp)
