"""Mock handler of ``cmp.propose_look``: the fallback look with a ``[mock]`` tag on the style lines. For offline tests
and demos only."""

from __future__ import annotations

from mde_compass.calls.propose_look.fallback import wire_fallback
from mde_compass.calls.propose_look.schema import LookInput, LookOutput

TAG = "[mock]"


def handle(inp: LookInput) -> LookOutput:
    out = wire_fallback(inp)
    return out.model_copy(
        update={
            "styles": [s.model_copy(update={"line": f"{TAG} {s.line}"}) for s in out.styles],
            "recommended_style": 1,
            "style_reason": f"{TAG} it reads well",
        }
    )
