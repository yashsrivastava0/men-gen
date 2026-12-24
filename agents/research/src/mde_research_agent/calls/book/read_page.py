"""One page, several open questions: finds with quotes.

A page is read once for everything it may help. The model returns flat finds: one fact, one quote copied from the page, the
numbers of the questions it answers. Code checks afterwards that the quote stands on the page (``book/finds.py``). The call
has no tools and the page is untrusted text. Mock: real sentences of the page, matched by words. Fallback: no finds.
"""

from __future__ import annotations

import re
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_research_agent.book.data_files import meaning, shared
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.core.markdown import plain
from mde_research_agent.domain.book import FindKind

TEMPLATES = Path(__file__).parent / "templates"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AskedOfPage(W):
    id: str
    text: str
    wants: str = ""


class ReadPageIn(W):
    app: str  # the app we build, in one sentence
    page_kind: str
    page_app: str = ""  # the app that speaks on this page
    apps: list[str] = Field(default_factory=list)  # names of the apps we look at
    questions: list[AskedOfPage]
    refused: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    most: int = 14
    text: str  # title, date and passages of the page: untrusted


class PageFind(W):
    fact: str = Field(
        description="One fact in your own words, exact: numbers with their unit, the words on buttons, the order of steps."
    )
    quote: str = Field(
        description="The words of the page that prove the fact, copied character for character, at most 45 words. It holds "
        "every number and every name the fact states."
    )
    questions: list[str] = Field(description="The ids of the questions this fact helps to answer.")
    kind: FindKind = Field(
        description="steps, rule (a limit or figure), state, problem, praise, layout (where something stands), look, "
        "words, content, build, feature or other."
    )
    app: str = Field(
        description="The name of the app the fact is about, as in the list of apps; an empty string when it is about none."
    )


class ReadPageOut(W):
    finds: list[PageFind]


def nothing(_inp: ReadPageIn) -> ReadPageOut:
    """Without a model nothing is taken from a page: a fact nobody read would be made up."""
    return ReadPageOut(finds=[])


# ------------------------------------------------------------------------------------------------------------- mock

_SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9*_\"'(\[])|\n+")
_SIGNS: tuple[tuple[FindKind, re.Pattern[str]], ...] = (
    (
        "state",
        re.compile(r"\b(if|without|when|nothing|nobody|no |until|late|fails?|offline)\b", re.I),
    ),
    ("rule", re.compile(r"\b\d+\b|\b(longest|at most|up to|only)\b", re.I)),
    ("layout", re.compile(r"\b(top|bottom|left|right|above|below|width|tab|row|card)\b", re.I)),
    ("look", re.compile(r"\b(colou?r|ground|letters?|bold|green|red|white|dark)\b", re.I)),
    ("steps", re.compile(r"\b(touch|open|choose|type|scan|hold|tap)\b", re.I)),
)


def _kind(sentence: str) -> FindKind:
    for kind, rx in _SIGNS:
        if rx.search(sentence):
            return kind
    return "other"


def handle(inp: ReadPageIn) -> ReadPageOut:
    """Every sentence of the page that shares words with a question becomes a find; the quote is the sentence itself."""
    asked = [(q.id, meaning(q.text)) for q in inp.questions]
    finds: list[PageFind] = []
    body = inp.text.split("\n\n", 1)[-1]
    for sentence in (x.strip(" -*#>") for x in _SENTENCE.split(body)):
        words = meaning(plain(sentence))
        if len(sentence) < 25 or len(words) < 3:
            continue
        scores = {q: shared(words, m) for q, m in asked}
        best = max(scores.values(), default=0)
        fits = [q for q, n in scores.items() if n and n >= max(1, best - 1)]
        if not fits:
            continue
        app = inp.page_app or next((a for a in inp.apps if a in sentence), "")
        finds.append(
            PageFind(
                fact=plain(sentence, numbers=True),
                quote=sentence,
                questions=fits[:6],
                kind=_kind(sentence),
                app=app,
            )
        )
    return ReadPageOut(finds=finds[: inp.most])


def validate(inp: ReadPageIn, out: ReadPageOut) -> list[str]:
    known = {q.id for q in inp.questions}
    if out.finds and not any(set(f.questions) & known for f in out.finds):
        return ["no find names a question that was asked"]
    return []


SPEC: ResearchCallSpec[ReadPageIn, ReadPageOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.read_page",
        version=1,
        input_model=ReadPageIn,
        output_model=ReadPageOut,
        system_template="read_page.system.jinja",
        user_template="read_page.user.jinja",
        template_root=TEMPLATES,
        route="fast",
        reasoning_effort="low",
        max_output_tokens=7000,
        mock_handler="mde_research_agent.calls.book.read_page:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.read_page",
    ),
    timeout_s=90.0,
    fallback=nothing,
    validators=(validate,),
)
SPECS = [SPEC]
