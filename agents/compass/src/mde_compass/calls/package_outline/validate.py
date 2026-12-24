"""Refuses only an outline nothing can be built on; everything finer is settled by ``engine/package_plan``."""

from __future__ import annotations

from mde_compass.calls.package_outline.schema import OutlineInput, OutlineOutput


def structural(inp: OutlineInput, out: OutlineOutput) -> list[str]:
    problems: list[str] = []
    if not any(p.name.strip() for p in out.people):
        problems.append("no kind of person is named")
    wanted = {f.id for c in inp.chosen for f in c.features}
    shown = {f for s in out.screens for f in s.features}
    missing = sorted(wanted - shown)
    if len(missing) * 2 > len(wanted):
        problems.append(f"no screen serves these features: {', '.join(missing)}")
    numbers = [s.id for s in out.screens]
    if len(set(numbers)) != len(numbers):
        problems.append("two screens have the same number")
    return problems
