"""``rsch.book.read_page`` (route ``fast``): the finds of one page, or of up to four short ones read together.

Two ways to read. ``app``: what do these pages show about one app of the cast, for all our orders. ``questions``: what do they
say to a list of open questions. The model names pages, questions and orders by the numbers it was shown and copies its quote
from the page; code looks for every quote on the stored page (``book/finds.py``).
"""

from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import Field, model_validator

from mde_research_agent.book.quoting import plain
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.asking import W, block, make_spec
from mde_research_agent.core.safety import forbidden_in
from mde_research_agent.core.text import stem_set

CALL_ID = "rsch.book.read_page"
Kind = Literal[
    "how", "rule", "figure", "state", "wrong", "praise", "words", "content", "design", "build"
]


class PageIn(W):
    n: int
    title: str = ""
    site: str = ""
    kind: str = "other"
    published: str = ""  # a date, "" when the page has none
    app: str = ""  # the app of the cast this page belongs to
    body: str  # the text without links and pictures; a long page as its best passages


class QuestionIn(W):
    id: str
    text: str
    orders: list[str] = Field(default_factory=list)


class ReadIn(W):
    mode: Literal["app", "questions"]
    app: str = ""  # mode "app": the name of the app the pages belong to
    ours: str = ""  # our app in one sentence
    orders: list[str] = Field(default_factory=list)  # "F01 Name: in short"
    questions: list[QuestionIn] = Field(default_factory=list)
    refused: list[str] = Field(default_factory=list)
    pages: list[PageIn]
    most: int = 12  # finds for one page
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> ReadIn:
        asked = [f"{q.id} (for {', '.join(q.orders)}): {q.text}" for q in self.questions]
        self.text = [
            *block("OUR APP", [self.ours]),
            *block("THE APP TO TAKE APART", [self.app]),
            *block("OUR PIECES OF WORK", self.orders),
            *block("OPEN QUESTIONS", asked),
            *block("LEAVE OUT, OUR USER SAID NO TO IT", self.refused),
        ]
        for p in self.pages:
            facts = [p.site, f"kind of page: {p.kind}", p.published or "no date"]
            if p.app:
                facts.append(f"belongs to {p.app}")
            head = f"PAGE {p.n}: {p.title} ({', '.join(facts)})"
            self.text += [f"[{head}]\n{p.body}"]
        return self


class FindOut(W):
    page: int
    fact: str
    quote: str
    kind: Kind
    app: str = ""  # the app the page speaks of, by the name the page uses
    orders: list[str]
    question: str = ""


class ReadOut(W):
    finds: list[FindOut]


# --- without a model ------------------------------------------------------------------------------------------------
_SENTENCE = re.compile(r"(?<=[.!?;])\s+|\n+")
_KINDS: tuple[tuple[Kind, re.Pattern[str]], ...] = (
    ("wrong", re.compile(r"\b(broken|missing|fail\w*|error|late|problem\w*|lost)\b", re.I)),
    ("state", re.compile(r"\b(without a|empty|offline|grey|no such|nothing)\b", re.I)),
    ("design", re.compile(r"#[0-9a-f]{6}|\b(we moved|redesign\w*|we chose)\b", re.I)),
    ("rule", re.compile(r"\d")),
    ("words", re.compile(r"\bbutton\b", re.I)),
)


def _kind(sentence: str) -> Kind:
    found: list[Kind] = [k for k, rx in _KINDS if rx.search(sentence)]
    return found[0] if found else "how"


def pick_sentences(inp: ReadIn) -> ReadOut:
    """The mock: sentences of the page that share words with a question or an order become finds, word for word."""
    pieces = {line.split(" ", 1)[0]: stem_set(line) for line in inp.orders}
    asked = {q.id: (stem_set(q.text), q.orders) for q in inp.questions}
    finds: list[FindOut] = []
    for page in inp.pages:
        taken = 0
        for raw in _SENTENCE.split(plain(page.body)):
            sentence = " ".join(raw.split())
            words = stem_set(sentence)
            if len(sentence) < 20 or len(words) < 3 or taken >= inp.most or forbidden_in(sentence):
                continue
            question, orders = "", []
            if inp.mode == "questions":
                fits = {q: len(words & w) for q, (w, _) in asked.items()}
                question = max(fits, key=lambda q: fits[q], default="")
                if not question or fits[question] < 1:
                    continue
                orders = list(asked[question][1])
            else:
                ranked = sorted(pieces, key=lambda o: -len(words & pieces[o]))
                orders = [o for o in ranked if words & pieces[o]][:3]
                if not orders:
                    continue
            taken += 1
            fact = sentence[:300]
            finds.append(
                FindOut(page=page.n, fact=fact, quote=fact, kind=_kind(sentence),
                        app=page.app or inp.app, orders=orders, question=question)
            )  # fmt: skip
    return ReadOut(finds=finds)


def nothing(inp: ReadIn) -> ReadOut:
    """The fallback reads nothing out of a page; the questions stay open."""
    return ReadOut(finds=[])


def check_read(inp: ReadIn, out: ReadOut) -> list[str]:
    pages = {p.n for p in inp.pages}
    stray = sorted({f.page for f in out.finds} - pages)
    return [f"these page numbers do not exist: {stray}"] if stray else []


SPEC = make_spec(
    CALL_ID,
    version=1,
    template="read_page",
    takes=ReadIn,
    gives=ReadOut,
    route="fast",
    effort="medium",
    tokens=16000,
    timeout_s=600,
    handler="read_page:pick_sentences",
    fallback=nothing,
    validators=(check_read,),
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
