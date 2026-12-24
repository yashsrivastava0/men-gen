"""Mock handler of ``cmp.package_text``: the thin deterministic answer, for offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.package_text.schema import TextInput, TextOutput
from mde_compass.engine.package_typed import floor_text


def handle(inp: TextInput) -> TextOutput:
    return floor_text(inp)
