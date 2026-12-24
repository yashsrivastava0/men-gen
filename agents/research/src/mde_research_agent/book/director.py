"""Runs the steps of a book in order. Wave 0 holds only the entrance; wave 1 fills it."""

from __future__ import annotations

from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import Book
from mde_research_agent.domain.book_run import BookState


@dataclass
class BookOutcome:
    """``waiting`` > 0: the run stopped because so many calls have no answer yet; it goes on with the same folder."""

    state: BookState
    book: Book | None = None
    waiting: int = 0
    reason: str = ""
    notes: list[str] = field(default_factory=list)


async def run_book(ctx: BookContext, *, until: str = "") -> BookOutcome:
    """The whole run. ``until`` stops after that step (a pilot)."""
    raise NotImplementedError("the director is built in wave 1")
