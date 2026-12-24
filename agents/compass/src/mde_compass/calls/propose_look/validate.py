"""Only an answer with nothing to show is refused. Everything finer (an unreadable or missing colour, too few palettes, an
unknown layout) is repaired or filled up in code by ``engine/look_cards``, so one weak row does not lose the rest."""

from __future__ import annotations

from mde_compass.calls.propose_look.schema import LookInput, LookOutput


def structural(inp: LookInput, out: LookOutput) -> list[str]:
    if not (out.styles or out.palettes or out.main_screens):
        return ["no style, palette or main screen at all"]
    return []
