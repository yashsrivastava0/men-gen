"""The order of the twelve steps, and going on after a stop."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import ResearchBook


async def run_book(
    ctx: BookContext, *, search_only: bool = False, previous: ResearchBook | None = None
) -> ResearchBook:
    """The whole run. ``search_only``: steps 1 to 6 without a model (searching and reading for real, a book without
    sheets). ``previous``: a finished book of an older package; only orders that changed run again."""
    raise NotImplementedError
