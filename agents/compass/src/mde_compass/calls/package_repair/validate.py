"""Refuses a repair that says nothing about any of its findings."""

from __future__ import annotations

from mde_compass.calls.package_repair.schema import RepairInput, RepairOutput


def structural(inp: RepairInput, out: RepairOutput) -> list[str]:
    asked = any(row.strip() for block in inp.findings for row in block.splitlines())
    return ["no finding is answered in outcome"] if asked and not out.outcome else []
