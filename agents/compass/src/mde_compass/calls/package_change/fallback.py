"""The deterministic answer of ``cmp.package_change`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_change.schema import ChangeInput, ChangeOutput
from mde_compass.engine.package_floor import floor_change


def wire_fallback(inp: ChangeInput) -> ChangeOutput:
    return floor_change(inp)
