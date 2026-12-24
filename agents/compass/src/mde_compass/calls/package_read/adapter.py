"""``cmp.package_read`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_read.schema import ReadInput, ReadOutput
from mde_compass.calls.package_read.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageReadAdapter(WireAdapter[ReadInput, ReadOutput]):
    spec = SPEC


__all__ = ["PackageReadAdapter"]
