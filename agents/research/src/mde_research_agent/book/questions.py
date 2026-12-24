"""Steps 5 and 10: questions from five points of view, each with two or three searches."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.domain.book_work import GapQuestion, Question


async def make_questions(
    ctx: BookContext, ev: Evidence, *, round: int, gaps: list[GapQuestion] | None = None
) -> list[Question]:
    """Round 1: for every order. Later rounds: only for ``gaps`` that research can answer, with the names and words
    learned so far. Without a model: the patterns of ``data/book/search_families.yaml``."""
    raise NotImplementedError
