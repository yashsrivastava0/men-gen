"""The card without a model (hard rule 4): see ``engine/feature_card.floor``."""

from __future__ import annotations

from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput
from mde_compass.engine.feature_card import floor


def wire_fallback(inp: FeaturesInput) -> FeaturesOutput:
    return floor(inp)
