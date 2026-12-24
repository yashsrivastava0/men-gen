"""A reading may find nothing. It is refused when it answers without saying anything about what it found."""

from __future__ import annotations

from mde_compass.calls.package_read.schema import ReadInput, ReadOutput


def structural(inp: ReadInput, out: ReadOutput) -> list[str]:
    empty = [str(i) for i, f in enumerate(out.findings, 1) if not f.text.strip()]
    return [f"findings without a text: {', '.join(empty)}"] if empty else []
