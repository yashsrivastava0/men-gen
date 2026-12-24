"""Wire models of ``cmp.propose_features`` (D-285): flat, every field small. ``engine/feature_card.py`` checks them.

They live here and not in the call folder because the engine may not import a call (layering); the call re-exports them.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Wire(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AreaIn(Wire):
    """One of the ten areas every app has (``catalog/package_areas.yaml``)."""

    id: str
    label: str
    means: str


class FeaturesInput(Wire):
    language: str  # "en" | "hi" | "hi-Latn"
    idea: str  # what the person wrote, word for word
    facts: str = ""  # what is known beyond it, for example from a document
    own_words: list[str] = Field(default_factory=list)
    own_features: list[str] = Field(default_factory=list)  # named by the person: always on the card
    refused: list[str] = Field(default_factory=list)  # never offered
    areas: list[AreaIn] = Field(default_factory=list)
    few: bool = False  # hardly anything is known about the app: a short list, nothing made up


class FeatureOut(Wire):
    name: str  # 2 to 6 words: what a person can do
    sentence: str  # one short plain line
    choice: Literal["first", "later", "no"]
    basis: Literal["your_words", "typical", "suggestion"]
    words: str  # your_words: the person's own words, copied; "" for the others


class FeatureGroupOut(Wire):
    title: str  # the heading, in the person's language
    area: str  # one of the ten area ids
    features: list[FeatureOut]


class FeaturesOutput(Wire):
    question: str  # the one question above the list
    why: str
    groups: list[FeatureGroupOut]


__all__ = [
    "AreaIn",
    "FeatureGroupOut",
    "FeatureOut",
    "FeaturesInput",
    "FeaturesOutput",
]
