"""Step 9: play the builder. What would I still have to make up?"""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.domain.book_work import GapQuestion


async def builder_check(
    ctx: BookContext, ev: Evidence, sheets: Sheets, *, round: int
) -> list[GapQuestion]:
    """At most ``ctx.limits.builder_questions`` for each sheet; each says who can answer it."""
    raise NotImplementedError
