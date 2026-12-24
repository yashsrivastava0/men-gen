"""Mock handler of ``cmp.propose_look``: the deterministic floor. For offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.schema import LookInput, LookOutput


def handle(inp: LookInput) -> LookOutput:
    out = wire_fallback(inp)
    return out.model_copy(update={"palettes": out.palettes[: max(inp.options, 1) * 2]})
