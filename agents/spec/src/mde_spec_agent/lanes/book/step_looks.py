"""Step 3b (section 4): character, ideas, looks, patterns, components."""

from __future__ import annotations

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_looks")
async def looks_step(run: BookRun) -> None:
    """Character, six ideas, the judge, three looks, patterns and components."""
