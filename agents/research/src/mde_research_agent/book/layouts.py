"""Layout references from pictures and from text. Wave 0 holds only the entrance."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import LayoutRef
from mde_research_agent.domain.book_run import BookState


async def read_layouts(ctx: BookContext, state: BookState) -> list[LayoutRef]:
    """``state.layouts`` and new ones from the pages and store pictures that were not looked at yet."""
    raise NotImplementedError("wave 1")
