"""Mock handler of ``cmp.package_repair``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_repair.schema import RepairInput, RepairOutput
from mde_compass.engine.package_floor import floor_repair


def handle(inp: RepairInput) -> RepairOutput:
    return floor_repair(inp)
