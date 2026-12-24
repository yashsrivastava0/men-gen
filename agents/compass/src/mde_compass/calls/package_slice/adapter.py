"""``cmp.package_slice`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_slice.schema import SliceInput, SliceOutput
from mde_compass.calls.package_slice.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageSliceAdapter(WireAdapter[SliceInput, SliceOutput]):
    spec = SPEC


__all__ = ["PackageSliceAdapter"]
