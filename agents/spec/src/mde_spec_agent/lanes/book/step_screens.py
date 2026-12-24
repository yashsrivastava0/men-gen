"""Steps 4, 5, 7 and 8 (section 4): anchors, waves, deepening, family check."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_anchors")
async def anchors_step(run: BookRun) -> None:
    """One finished, checked screen per family, the biggest families first."""


@book_step("book_screens")
async def screens_step(run: BookRun) -> None:
    """All other screens in waves, with finished ones as examples."""


@book_step("book_deepen")
async def deepen_step(run: BookRun) -> None:
    """The critic, then the second writing."""


@book_step("book_family")
async def family_step(run: BookRun) -> None:
    """The same behaviour and the same words inside a family."""


REPAIRS: dict[
    str, Any
] = {}  # call -> async def repair(run, findings): writes those parts once more
