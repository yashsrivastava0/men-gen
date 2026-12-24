"""Refuses an answer that leaves out more than half of what was asked for. A single missing record is written by the
floor and handed to the repair (``engine/package_write``)."""

from __future__ import annotations

from mde_compass.calls.package_slice.schema import SliceInput, SliceOutput


def structural(inp: SliceInput, out: SliceOutput) -> list[str]:
    wanted = {f.id for f in inp.todo.features} | {s.id for s in inp.todo.screens}
    there = {f.id for f in out.features} | {s.id for s in out.screens}
    missing = sorted(wanted - there)
    return [f"not written: {', '.join(missing)}"] if len(missing) * 2 > len(wanted) else []
