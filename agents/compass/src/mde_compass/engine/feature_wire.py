"""Wire models of ``cmp.propose_features`` (prompt 14, 3.2): the feature card, from the user's idea alone. Flat lists."""

from __future__ import annotations

from pydantic import Field

from mde_compass.domain.common import Strict
from mde_compass.domain.package import Decision


class FeaturesInput(Strict):
    language: str = "en"
    idea: str  # everything the user said so far, verbatim
    project_card: str = ""
    documents: str = ""  # what a document says about features, when there is one
    refused: list[str] = Field(default_factory=list)  # never offered again, under no other name
    groups: list[str] = Field(default_factory=list)  # "id: what to ask yourself", the ten groups
    feature_questions: list[str] = Field(default_factory=list)
    hints: list[str] = Field(
        default_factory=list
    )  # families the catalog knows; help, never a limit
    issues: list[str] = Field(default_factory=list)  # what was wrong with the first answer (repair)


class FeatureRow(Strict):
    group: str  # one of the ten group ids
    name: str  # at most six words, a thing a person can do or see
    sentence: str = ""  # one short line under it
    from_user: bool = False
    quote: str = ""  # the user's own words that name it, verbatim, when from_user
    decision: Decision = "first"  # what it is set to before the user touches it
    why: str = ""  # half a line, only when it is not usual


class FeaturesOutput(Strict):
    question: str
    why: str = ""
    features: list[FeatureRow] = Field(default_factory=list)
