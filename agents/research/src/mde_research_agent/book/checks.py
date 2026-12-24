"""Step 12: assemble the book, check it with code, repair it once. Wave 0 holds only the entrances."""

from __future__ import annotations

from dataclasses import dataclass

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book import Book
from mde_research_agent.domain.book_run import BookState


@dataclass(frozen=True)
class Problem:
    code: str  # see data/book/checks.yaml
    where: str  # the number of the sheet or record and the address of the line: "S02 states[1]"
    text: str  # in plain words, as the repairing call reads it


def assemble(ctx: BookContext, state: BookState) -> Book:
    """The book from the state: sources, counts and stamps filled by code. No judgement here."""
    raise NotImplementedError("wave 1")


def check_book(ctx: BookContext, book: Book) -> list[Problem]:
    raise NotImplementedError("wave 1")


async def finish(ctx: BookContext, state: BookState) -> Book:
    """Assemble, check, one repair of the sheets with problems, check again; a line that is still wrong is taken out."""
    raise NotImplementedError("wave 1")


def loose_figures(book: Book, package_text: str) -> list[Problem]:
    """Every number in running text of a sheet that stands in none of its finds and not in the package."""
    raise NotImplementedError("wave 1")


def loose_names(book: Book, package_text: str) -> list[Problem]:
    """Every app name in a sheet that is in none of its finds, not in the cast and not in the package."""
    raise NotImplementedError("wave 1")
