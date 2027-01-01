"""What goes into the first release: the "everything is a must" cue and where each feature was placed.

The cue is stored as the slot ``scope.priority`` = ``must`` (the user said it). The closing question
(``engine/closing.py``) asks what has to work on day one and places the features. Pure functions: no turn, no store.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from mde_compass.engine.flows import data

SLOT = "scope.priority"
FEATURES_SLOT = "scope.features"
MUST = "must"
NICE = "nice"
SIGNAL_VALUE = MUST


def everything_is_must(text: str) -> str | None:
    """The cue phrase when ``text`` says every feature is essential (and does not negate it), else None."""
    if data.find_phrase(text, data.phrases("priorities", "not_everything")) is not None:
        return None
    return data.find_phrase(text, data.phrases("priorities", "everything_must"))


def _name(item: Any) -> str:
    if isinstance(item, Mapping):
        raw = item.get("name")
        return raw.strip() if isinstance(raw, str) else ""
    return item.strip() if isinstance(item, str) else ""


@dataclass(frozen=True)
class Placement:
    """Where each feature went: ``priorities`` maps a feature name to must or nice."""

    priorities: dict[str, str]
