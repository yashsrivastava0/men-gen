"""Steps 8 and 11: the first draft of every sheet, and the final one."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.domain.book_work import GapQuestion


async def draft_sheets(ctx: BookContext, ev: Evidence) -> Sheets:
    """A draft for every order but the look."""
    raise NotImplementedError


async def enhance_sheets(
    ctx: BookContext, ev: Evidence, draft: Sheets, gaps: list[GapQuestion]
) -> Sheets:
    """Every sheet again with the new finds: deeper, compared, connected. Never a new fact, source or number."""
    raise NotImplementedError
