"""Structural check on a slice. A line that is missing is written by code or asked for in the repair; only a first writing
that says nothing at all is refused. A repair or an edit may say nothing: then there was nothing to change."""

from __future__ import annotations

from mde_compass.calls.write_package.schema import PackageSliceInput, PackageSliceOutput


def structural(inp: PackageSliceInput, out: PackageSliceOutput) -> list[str]:
    first = not (inp.current or inp.request or inp.issues)
    asked = inp.features or inp.screens or inp.people or inp.paths or inp.things
    if first and asked and not (out.lines or out.things or out.rules):
        return ["the slice is empty"]
    return []
