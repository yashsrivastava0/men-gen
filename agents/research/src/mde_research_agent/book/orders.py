"""Step 1: one order for every feature, path, screen, the look, the content, the build hints, guessed figures and look-ups."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from mde_research_agent.domain.book_work import WorkList


def read_work(brief: Mapping[str, Any]) -> WorkList:
    """The work list of a Brief that carries a package. Pure code; a broken record is left out, never an exception."""
    raise NotImplementedError
