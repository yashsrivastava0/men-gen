"""Steps 2 and 3a (section 4): loosen and settle, then things, ways, server calls."""

from __future__ import annotations

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_loosen")
async def loosen_step(run: BookRun) -> None:
    """Loosen every screen, then settle what is open."""


@book_step("book_backbone")
async def backbone_step(run: BookRun) -> None:
    """Things, ways, server calls, rules with an example; their names."""
