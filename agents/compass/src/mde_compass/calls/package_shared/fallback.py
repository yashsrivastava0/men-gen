"""The deterministic answer of ``cmp.package_shared`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_shared.schema import SharedInput, SharedOutput
from mde_compass.engine.package_floor import floor_shared


def wire_fallback(inp: SharedInput) -> SharedOutput:
    return floor_shared(inp)
