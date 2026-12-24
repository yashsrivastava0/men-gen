"""Refuses an answer that leaves out more than half of what was asked for."""

from __future__ import annotations

from mde_compass.calls.package_shared.schema import SharedInput, SharedOutput


def structural(inp: SharedInput, out: SharedOutput) -> list[str]:
    wanted = {p.id for p in inp.todo.paths} | {x.id for x in inp.todo.things}
    there = {p.id for p in out.paths if p.steps} | {x.id for x in out.things}
    missing = sorted(wanted - there)
    return [f"not written: {', '.join(missing)}"] if len(missing) * 2 > len(wanted) else []
