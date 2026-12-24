"""Mock handler of ``cmp.package_read``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_read.schema import ReadInput, ReadOutput
from mde_compass.engine.package_floor import floor_read


def handle(inp: ReadInput) -> ReadOutput:
    return floor_read(inp)
