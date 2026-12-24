"""Step 12: the final checks by code, and one repair."""

from __future__ import annotations

from dataclasses import dataclass

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book import ResearchBook


@dataclass(frozen=True)
class Problem:
    address: str  # where in the book (domain/book_lines.py)
    rule: str
    note: str


def check_book(ctx: BookContext, ev: Evidence, book: ResearchBook) -> list[Problem]:
    """Every rule the book must keep. Pure code; an empty list means it may be printed."""
    raise NotImplementedError


async def repair_book(
    ctx: BookContext, ev: Evidence, book: ResearchBook, problems: list[Problem]
) -> ResearchBook:
    """One repair: sheets with problems are written again once; what is still wrong is taken out by code, line by line."""
    raise NotImplementedError
