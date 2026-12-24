"""The deterministic answer of ``cmp.package_slice`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_slice.schema import SliceInput, SliceOutput
from mde_compass.engine.package_floor import floor_slice


def wire_fallback(inp: SliceInput) -> SliceOutput:
    return floor_slice(inp)
