"""Mock handler of ``cmp.propose_features``: the deterministic floor with the question labelled ``[mock]``. For offline
tests and demos only."""

from __future__ import annotations

from mde_compass.calls.propose_features.fallback import floor
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput

TAG = "[mock]"


def handle(inp: FeaturesInput) -> FeaturesOutput:
    out = floor(inp)
    return out.model_copy(update={"question": f"{TAG} {out.question}"})
