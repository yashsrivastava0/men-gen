"""A feature that comes in needs its card and its screens."""

from __future__ import annotations

from mde_compass.calls.package_change.schema import ChangeInput, ChangeOutput


def structural(inp: ChangeInput, out: ChangeOutput) -> list[str]:
    wanted = {f.id for f in inp.write.features} | {s.id for s in inp.write.screens}
    there = {f.id for f in out.features} | {s.id for s in out.screens}
    missing = sorted(wanted - there)
    return [f"not written: {', '.join(missing)}"] if missing else []
