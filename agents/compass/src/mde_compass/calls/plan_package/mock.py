"""Mock handler of ``cmp.plan_package``: the deterministic floor, so whole talks run offline. It calls no model."""

from __future__ import annotations

from mde_compass.calls.plan_package.fallback import wire_fallback
from mde_compass.calls.plan_package.schema import PackagePlanInput, PackagePlanOutput


def handle(inp: PackagePlanInput) -> PackagePlanOutput:
    return wire_fallback(inp)
