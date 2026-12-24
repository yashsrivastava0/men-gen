"""``FeaturesAdapter``: the engine's ``feature_proposer`` port over the ``cmp.propose_features`` call."""

from __future__ import annotations

from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.calls.propose_features.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class FeaturesAdapter(WireAdapter[FeaturesInput, FeaturesOutput]):
    spec = SPEC


__all__ = ["FeaturesAdapter"]
