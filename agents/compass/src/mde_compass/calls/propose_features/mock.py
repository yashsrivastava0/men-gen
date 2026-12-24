"""Mock handler of ``cmp.propose_features``: the fallback card with a ``[mock]`` tag on every sentence. The names stay
clean, because they become the names of the features. For offline tests and demos only."""

from __future__ import annotations

from mde_compass.calls.propose_features.fallback import wire_fallback
from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput

TAG = "[mock]"


def handle(inp: FeaturesInput) -> FeaturesOutput:
    out = wire_fallback(inp)
    return out.model_copy(
        update={
            "groups": [
                g.model_copy(
                    update={
                        "features": [
                            f.model_copy(update={"sentence": f"{TAG} {f.sentence}".strip()})
                            for f in g.features
                        ]
                    }
                )
                for g in out.groups
            ]
        }
    )
