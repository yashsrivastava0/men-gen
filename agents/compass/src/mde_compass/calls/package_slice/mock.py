"""Mock handler of ``cmp.package_slice``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_slice.schema import SliceInput, SliceOutput
from mde_compass.engine.package_floor import floor_slice


def handle(inp: SliceInput) -> SliceOutput:
    return floor_slice(inp)
