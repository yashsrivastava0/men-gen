"""Step 9, the last part: print the book, cut the portions, write what the second yes needs."""

from __future__ import annotations

from mde_spec_agent.lanes.book.engine import BookRun, book_step


@book_step("book_print")
async def print_step(run: BookRun) -> None:
    """Print every file from the records."""
