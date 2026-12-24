"""Only an answer that cannot be used at all is refused. Everything smaller (a wrong colour, a long label, three
styles) is repaired by ``engine/look_cards``."""

from __future__ import annotations

from mde_compass.calls.propose_look.schema import LookInput, LookOutput


def structural(inp: LookInput, out: LookOutput) -> list[str]:
    if not out.palettes:
        return ["no palettes"]
    if inp.wanted == "all" and not (out.styles and out.layouts and out.sketch.items):
        return ["styles, layouts and the sketch are needed"]
    return []
