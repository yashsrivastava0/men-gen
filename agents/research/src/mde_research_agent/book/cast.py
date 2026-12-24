"""Step 2: search wide for apps and choose direct rivals, leaders and neighbours."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book_work import CastApp


async def choose_cast(ctx: BookContext) -> list[CastApp]:
    """The cast. Without a model: the candidates that were seen most often and fit the kind words best."""
    raise NotImplementedError
