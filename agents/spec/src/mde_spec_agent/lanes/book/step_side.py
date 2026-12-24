"""The sheets beside the screens: paths, messages, pretend data; later all texts and the page of the second yes."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_side")
async def side_step(run: BookRun) -> None:
    """Paths, messages and permissions, pretend data."""


@book_step("book_words")
async def words_step(run: BookRun) -> None:
    """Every text in every language."""


@book_step("book_page")
async def page_step(run: BookRun) -> None:
    """What the user reads before the second yes, and the offers."""


REPAIRS: dict[
    str, Any
] = {}  # call -> async def repair(run, findings): writes those parts once more
