"""All questions of a run in one file (``questions.json``), so that every step can look one up by its number."""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book_work import Question

FILE = "questions.json"


def known_questions(ctx: BookContext) -> dict[str, Question]:
    """Every question asked so far, by its number."""
    raw = ctx.folder.read_json(FILE)
    out = {}
    for row in raw if isinstance(raw, list) else ():
        try:
            q = Question.model_validate(row)
        except ValueError:
            continue
        out[q.id] = q
    return out


def remember(ctx: BookContext, questions: Iterable[Question]) -> None:
    known = known_questions(ctx)
    known |= {q.id: q for q in questions}
    ctx.folder.write_json([q.model_dump(mode="json") for q in known.values()], FILE)
