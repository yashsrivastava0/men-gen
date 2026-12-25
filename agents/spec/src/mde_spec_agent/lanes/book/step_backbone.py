"""Steps 2 and 3a (section 4): loosen and settle, then things, ways, server calls."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.lanes.book import backbone_brief as brief
from mde_spec_agent.lanes.book import backbone_operations as operations
from mde_spec_agent.lanes.book import backbone_things as things
from mde_spec_agent.lanes.book import backbone_ways as ways
from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_loosen")
async def loosen_step(run: BookRun) -> None:
    """Split every line of the screens into fact and form; settle what is open; every line of a feature gets a place."""
    await brief.both(run)


@book_step("book_backbone")
async def backbone_step(run: BookRun) -> None:
    """Things, then ways, then server calls, one after the other: the ways use the words of the things, the calls use both.
    Side by side they would name the same value twice, and joining two words for one thing is not work for code."""
    await things.write_things(run)
    await ways.write_ways(run)
    await operations.write_operations(run)


REPAIRS: dict[str, Any] = {
    "loosen": brief.repair_loosen,
    "settle": brief.repair_settle,
    "things": things.repair_things,
    "ways": ways.repair_ways,
    "operations": operations.repair_operations,
}
