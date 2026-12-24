"""Only an answer that is no list of features at all is refused here. Everything finer (unknown group, repeats, a refused
thing, a missing own feature, the number) is checked by ``engine/feature_card``, which has the person's words and asks for
one repair with the reasons."""

from __future__ import annotations

from mde_compass.calls.propose_features.schema import FeaturesInput, FeaturesOutput


def structural(inp: FeaturesInput, out: FeaturesOutput) -> list[str]:
    errors: list[str] = []
    if not out.question.strip():
        errors.append("the card has no question")
    if not any(f.name.strip() for f in out.features):
        errors.append("no feature with a name")
    return errors
