"""The deterministic answer of ``cmp.package_read`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_read.schema import ReadInput, ReadOutput
from mde_compass.engine.package_floor import floor_read


def wire_fallback(inp: ReadInput) -> ReadOutput:
    return floor_read(inp)
