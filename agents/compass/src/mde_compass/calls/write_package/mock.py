"""Mock handler of ``cmp.write_package``: the deterministic floor, so whole talks run offline. It calls no model."""

from __future__ import annotations

from mde_compass.calls.write_package.fallback import wire_fallback
from mde_compass.calls.write_package.schema import PackageSliceInput, PackageSliceOutput


def handle(inp: PackageSliceInput) -> PackageSliceOutput:
    return wire_fallback(inp)
