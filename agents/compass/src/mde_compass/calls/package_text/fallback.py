"""The deterministic answer of ``cmp.package_text`` (hard rule 4): ``engine/package_typed`` says what it is and is not."""

from __future__ import annotations

from mde_compass.calls.package_text.schema import TextInput, TextOutput
from mde_compass.engine.package_typed import floor_text


def wire_fallback(inp: TextInput) -> TextOutput:
    return floor_text(inp)
