"""Step 3, the writing half: one profile for each app."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book import AppProfile
from mde_research_agent.domain.book_work import FindNote


async def write_profiles(ctx: BookContext, ev: Evidence) -> tuple[list[AppProfile], list[FindNote]]:
    """The profiles for ``ev.cast``, and the new finds taken from reviews. Praise and hate are counted by code."""
    raise NotImplementedError
