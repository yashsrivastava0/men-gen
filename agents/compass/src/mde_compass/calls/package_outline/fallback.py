"""The deterministic answer of ``cmp.package_outline`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_outline.schema import OutlineInput, OutlineOutput
from mde_compass.engine.package_floor import floor_outline


def wire_fallback(inp: OutlineInput) -> OutlineOutput:
    return floor_outline(inp)
