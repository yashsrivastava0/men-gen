"""Print ``research_book.md`` from the numbered records. Nothing is written twice."""

from __future__ import annotations

from mde_research_agent.domain.book import ResearchBook


def print_book(book: ResearchBook) -> str:
    """The whole book as Markdown: same book, same text."""
    raise NotImplementedError
