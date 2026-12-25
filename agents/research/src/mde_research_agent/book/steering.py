"""The data files that steer steps 1 to 7 and the gap round, each read once: ``orders``, ``words``, ``pages``, ``families``,
``steering`` (all in ``data/book/``). Lists, weights and patterns live there, never in code."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

import yaml

from mde_research_agent.book.limits import DATA


@lru_cache(maxsize=8)
def load(name: str) -> dict[str, Any]:
    """The parsed ``data/book/<name>.yaml``. Do not change what it returns."""
    return yaml.safe_load((DATA / f"{name}.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def knob(part: str, name: str) -> Any:
    """One value of ``steering.yaml``: ``knob("reading", "pool_fit")``."""
    return load("steering")[part][name]
