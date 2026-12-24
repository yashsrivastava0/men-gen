"""Step 3: take each app apart as a whole (help centre, store page, reviews, design stories, pictures)."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence


async def gather_apps(ctx: BookContext, ev: Evidence) -> None:
    """Fill ``ev.material``, ``ev.pages``, ``ev.pictures`` and the first finds (round 0) for ``ev.cast``."""
    raise NotImplementedError
