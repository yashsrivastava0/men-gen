"""Questions and searches for a group of orders, from five points of view.

A question says what a developer must know; its searches are written the way a page would say it: first wide to find names,
then the name of an app and one exact action. The model sees what the pool knows already (names of apps, their words), so
it does not ask for that again. Code checks every search before it is sent. Fallback and mock: the patterns of
``data/book/search_families.yaml``, filled by code before the call (``plain``).
"""

from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.domain.book import FindKind
from mde_research_agent.domain.book_work import View

TEMPLATES = Path(__file__).parent / "templates"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Named(W):
    """A name with what it means, for the lists in the request."""

    name: str
    means: str
    pages: str = ""


class OrderToAsk(W):
    id: str
    kind: str
    name: str
    main: bool
    says: str  # what the package says about it
    questions: int  # how many are wanted
    place: str = ""  # only when the answer depends on it
    gaps: list[str] = Field(default_factory=list)  # what the builder still has to make up


class WrittenSearch(W):
    query: str = Field(
        description="3 to 9 words, as the page itself would say it. No quotation marks, no operators."
    )
    family: str = Field(description="The name of one family from the list.")
    language: str = Field(
        description="Two letters when the search is written in a language other than English, else an empty string."
    )


class WrittenQuestion(W):
    orders: list[str] = Field(description="The ids of the orders it helps, the main one first.")
    text: str = Field(description="One exact question a page can answer.")
    view: View = Field(
        description="person, other_side, goes_wrong, designer or developer. Never 'code'."
    )
    wants: FindKind = Field(description="What kind of fact answers it.")
    searches: list[WrittenSearch] = Field(
        description="One is normal, two for a main order when the limit allows it. A third is only used when the first two bring nothing."
    )


class QuestionsIn(W):
    app: str
    kind_words: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    languages: list[str] = Field(default_factory=list)
    refused: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    views: list[Named]
    families: list[Named]
    round: int = 1
    searches: int = 0  # how many searches all these orders may use together
    orders: list[OrderToAsk]
    text: str = ""  # apps, their words and facts found so far: words of web pages, untrusted
    plain: list[WrittenQuestion] = Field(default_factory=list)  # what the patterns give


class QuestionsOut(W):
    questions: list[WrittenQuestion]


def from_patterns(inp: QuestionsIn) -> QuestionsOut:
    """Without a model the patterns of the data file ask."""
    return QuestionsOut(questions=inp.plain)


def validate(inp: QuestionsIn, out: QuestionsOut) -> list[str]:
    known = {o.id for o in inp.orders}
    if not any(set(q.orders) & known and q.searches for q in out.questions):
        return ["no question for any of the orders"]
    return []


SPEC: ResearchCallSpec[QuestionsIn, QuestionsOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.questions",
        version=1,
        input_model=QuestionsIn,
        output_model=QuestionsOut,
        system_template="questions.system.jinja",
        user_template="questions.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=7000,
        mock_handler="mde_research_agent.calls.book.questions:from_patterns",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.questions",
    ),
    timeout_s=120.0,
    fallback=from_patterns,
    validators=(validate,),
)
SPECS = [SPEC]
