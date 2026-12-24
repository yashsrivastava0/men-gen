"""Steps 2 and 3a (section 4): loosen and settle, then things, ways, server calls."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.lanes.book import backbone_brief as brief
from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_loosen")
async def loosen_step(run: BookRun) -> None:
    """Split every line of the screens into fact and form; settle what is open; every line of a feature gets a place."""
    await brief.both(run)


@book_step("book_backbone")
async def backbone_step(run: BookRun) -> None:
    """Things, ways, server calls, rules with an example; their names."""


REPAIRS: dict[str, Any] = {"loosen": brief.repair_loosen, "settle": brief.repair_settle}
