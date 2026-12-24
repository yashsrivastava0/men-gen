"""Step 3b (section 4): character, ideas, looks, patterns, components."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_looks")
async def looks_step(run: BookRun) -> None:
    """Character, six ideas, the judge, three looks, patterns and components."""


def memory_of(run: BookRun) -> tuple[Mapping[str, Any], ...]:
    """The looks already given out, as this run copied them at its start."""
    return ()


REPAIRS: dict[
    str, Any
] = {}  # call -> async def repair(run, findings): writes those parts once more
