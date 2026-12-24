"""``cmp.package_outline`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_outline.schema import OutlineInput, OutlineOutput
from mde_compass.calls.package_outline.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageOutlineAdapter(WireAdapter[OutlineInput, OutlineOutput]):
    spec = SPEC


__all__ = ["PackageOutlineAdapter"]
