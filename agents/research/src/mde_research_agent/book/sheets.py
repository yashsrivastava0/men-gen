"""Steps 8 and 11: the first draft of every sheet and the enhanced one. Wave 0 holds only the entrances."""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import AppProfile
from mde_research_agent.domain.book_run import BookState, BuilderQuestion, Order, SheetSet


async def write_profiles(ctx: BookContext, state: BookState) -> list[AppProfile]:
    """One profile for each app of ``state.cast``, from its finds, its store facts and its reviews."""
    raise NotImplementedError("wave 1")


async def draft(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The first sheets of these orders, from ``state`` alone."""
    raise NotImplementedError("wave 1")


async def ask_builder(
    ctx: BookContext, state: BookState, sheets: SheetSet, orders: Sequence[Order]
) -> list[BuilderQuestion]:
    """Step 9: the reader who must write the screens asks what they would still have to make up."""
    raise NotImplementedError("wave 1")


async def enhance(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The final sheets of these orders: ``state.drafts`` written again with everything found, neighbours beside them."""
    raise NotImplementedError("wave 1")
