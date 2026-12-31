"""spec.book.character: what kind of app this is, from its own package."""

from __future__ import annotations

from mde_spec_agent.lanes.book.character.mock import handle
from mde_spec_agent.lanes.book.character.schema import QUESTIONS, CharacterIn, CharacterOut
from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.origins import sources_hold


def every_question(given: CharacterIn, out: CharacterOut) -> list[str]:
    asked = [a.question for a in out.answers]
    errors = [f"answers: the question {q} has no answer" for q in QUESTIONS if q not in asked]
    return errors + [f"answers: {q} is answered twice" for q in QUESTIONS if asked.count(q) > 1]


CALL = make(
    "character",
    version=1,
    given=CharacterIn,
    answer=CharacterOut,
    route="standard",
    effort="medium",
    untrusted=(
        "look",
        "look_words",
        "about",
        "screens",
        "things",
        "words",
        "rules",
        "points",
        "refused",
        "questions",
        "research",
    ),
    fallback=handle,
    validators=(sources_hold, every_question),
)
