"""The look directions, the summary and the offers. Wave 0 holds only the entrances."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import Line, LookPart, Offer
from mde_research_agent.domain.book_run import BookState


async def write_look(ctx: BookContext, state: BookState) -> LookPart:
    """Three to four complete directions inside the user's style and colours."""
    raise NotImplementedError("wave 1")


async def write_summary(ctx: BookContext, state: BookState) -> tuple[list[Line], list[Offer]]:
    """The five things that matter most, and at most ``limits.offers`` offers."""
    raise NotImplementedError("wave 1")
