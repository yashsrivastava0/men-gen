"""``cmp.package_shared`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_shared.schema import SharedInput, SharedOutput
from mde_compass.calls.package_shared.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageSharedAdapter(WireAdapter[SharedInput, SharedOutput]):
    spec = SPEC


__all__ = ["PackageSharedAdapter"]
