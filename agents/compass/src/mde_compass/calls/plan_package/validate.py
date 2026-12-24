"""Structural check on a plan. Everything else (a missing group, a feature without a screen, a word without a place) is
completed or repaired by code; only a plan that names nothing at all is refused, and the floor takes over."""

from __future__ import annotations

from mde_compass.calls.plan_package.schema import PackagePlanInput, PackagePlanOutput


def structural(inp: PackagePlanInput, out: PackagePlanOutput) -> list[str]:
    del inp
    problems: list[str] = []
    if not any(f.name.strip() for f in out.features):
        problems.append("the plan names no feature")
    if not any(s.name.strip() for s in out.screens):
        problems.append("the plan names no screen")
    return problems
