"""The first page and the offers."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.domain.book import Line, Offer


async def write_summary(
    ctx: BookContext, ev: Evidence, sheets: Sheets
) -> tuple[list[Line], list[Offer]]:
    """The five things that matter most, and at most ``ctx.limits.offers`` features plus the warnings."""
    raise NotImplementedError
