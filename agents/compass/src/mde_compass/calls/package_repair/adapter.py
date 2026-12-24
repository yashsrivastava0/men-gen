"""``cmp.package_repair`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_repair.schema import RepairInput, RepairOutput
from mde_compass.calls.package_repair.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageRepairAdapter(WireAdapter[RepairInput, RepairOutput]):
    spec = SPEC


__all__ = ["PackageRepairAdapter"]
