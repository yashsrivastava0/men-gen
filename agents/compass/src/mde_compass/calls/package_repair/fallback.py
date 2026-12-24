"""The deterministic answer of ``cmp.package_repair`` (hard rule 4): ``engine/package_floor`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_repair.schema import RepairInput, RepairOutput
from mde_compass.engine.package_floor import floor_repair


def wire_fallback(inp: RepairInput) -> RepairOutput:
    return floor_repair(inp)
