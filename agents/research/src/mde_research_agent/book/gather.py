"""Step 6 (and 10): look into the pool of pages first, then search, read, and collect finds."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book_work import Question


async def search_and_read(ctx: BookContext, ev: Evidence, questions: list[Question]) -> int:
    """Adds pages, pictures and good finds (step 7 included) to ``ev``; returns how many NEW good finds came in."""
    raise NotImplementedError
