"""All questions of a run in one file (``questions.json``), so that every step can look one up by its number.

The questions of a finished asking are also kept as a whole. A round that stops while it searches has fewer searches left
than before, and that number stands in the request: asked again, a model would write other questions, and the searches
already made would be lost."""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.book.context import BookContext
from mde_research_agent.domain.book_work import Question

FILE = "questions.json"
FOLDER = "questions"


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


def asked_in(ctx: BookContext, round: int) -> list[Question] | None:
    """The questions of a round, when it was asked before this run stopped."""
    raw = ctx.folder.read_json(FOLDER, f"round-{round}.json")
    if not isinstance(raw, list):
        return None
    try:
        return [Question.model_validate(row) for row in raw]
    except ValueError:
        return None


def keep_round(ctx: BookContext, round: int, questions: Iterable[Question]) -> None:
    ctx.folder.write_json(
        [q.model_dump(mode="json") for q in questions], FOLDER, f"round-{round}.json"
    )
