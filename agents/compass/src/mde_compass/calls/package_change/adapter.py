"""``cmp.package_change`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_change.schema import ChangeInput, ChangeOutput
from mde_compass.calls.package_change.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageChangeAdapter(WireAdapter[ChangeInput, ChangeOutput]):
    spec = SPEC


__all__ = ["PackageChangeAdapter"]
