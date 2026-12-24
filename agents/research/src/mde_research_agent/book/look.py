"""The look: what all do, what nobody does, three or four complete directions."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book import LookSheet


async def write_look(ctx: BookContext, ev: Evidence) -> LookSheet:
    """Inside the frame the user chose; contrasts are worked out by code (at least 4.5 to 1 for text)."""
    raise NotImplementedError
