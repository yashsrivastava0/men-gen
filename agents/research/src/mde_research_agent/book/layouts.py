"""Layout references: read from pictures (seen), from text (described), or a basic structure."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book import LayoutReference


async def read_pictures(ctx: BookContext, ev: Evidence) -> list[LayoutReference]:
    """One reference for each picture in ``ev.pictures`` that shows a screen; adverts are skipped. Sets their state."""
    raise NotImplementedError


async def fill_layouts(ctx: BookContext, ev: Evidence) -> list[LayoutReference]:
    """More references for main screens that have fewer than two apps: from the words of help pages, else basic."""
    raise NotImplementedError
