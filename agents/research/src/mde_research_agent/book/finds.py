"""Step 7: is the quote on the page, are the numbers in it, is it refused, is it about this app and this question?"""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book_work import DroppedFind, FindNote


async def check_finds(
    ctx: BookContext, ev: Evidence, drafts: list[FindNote]
) -> tuple[list[FindNote], list[DroppedFind]]:
    """Code first, then one model call for the rest: the good ones, and the others with the reason."""
    raise NotImplementedError
