"""Step 4: which features the apps share, counted by code, against our package."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book import MustHaveRow


async def must_have_table(ctx: BookContext, ev: Evidence) -> list[MustHaveRow]:
    """Uses ``ev.apps`` and ``ev.finds``. A feature nobody saw in an app is "not seen", never "not there"."""
    raise NotImplementedError
