"""``rsch.book.check_finds`` (route ``standard``): a second reader looks at finds that code already found word for word on their
pages. It says whether the quote carries the fact, what kind of app it is about, whether it answers its question, and
whether it speaks against something the user decided. What is dropped for that is decided by code (``book/finds.py``)."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, model_validator

from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.asking import W, block, make_spec
from mde_research_agent.core.numbers import figures
from mde_research_agent.core.text import stem_set

CALL_ID = "rsch.book.check_finds"
About = Literal["same", "neighbour", "general", "other"]


class ItemIn(W):
    n: int
    fact: str
    quote: str
    around: str = ""  # the words of the page around the quote
    page: str = ""  # title and site
    page_kind: str = "other"
    app: str = ""  # the app as the page names it
    app_kind: str = ""  # rival, leader, neighbour; "" when it is not in the cast
    question: str = ""  # "" for the first reading of an app
    orders: list[str] = Field(default_factory=list)

    def lines(self) -> str:
        app = (
            f"{self.app or 'no app named'}{f' ({self.app_kind} of ours)' if self.app_kind else ''}"
        )
        out = [f"{self.n}. FACT: {self.fact}", f'   QUOTE: "{self.quote}"']
        if self.around and self.around != self.quote:
            out.append(f"   AROUND IT: {self.around}")
        out.append(f"   PAGE: {self.page} (kind: {self.page_kind}); app: {app}")
        out.append(f"   QUESTION: {self.question or '(none: the app is being taken apart)'}")
        out.append(f"   FOR: {', '.join(self.orders)}")
        return "\n".join(out)


class CheckFindsIn(W):
    app: str  # our app in short
    orders: list[str] = Field(default_factory=list)  # "F01 Name: in short"
    decided: list[str] = Field(default_factory=list)  # "R04: text", what the user said
    items: list[ItemIn]
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> CheckFindsIn:
        self.text = [
            *block("OUR APP", [self.app]),
            *block("OUR PIECES OF WORK", self.orders),
            *block("WHAT THE USER DECIDED", self.decided),
            *block("FINDS TO CHECK", [i.lines() for i in self.items]),
        ]
        return self


class VerdictOut(W):
    n: int
    stated: Literal["yes", "no"]  # the quote alone says the whole fact
    about: About
    answers: Literal["yes", "partly", "no"]
    orders: list[str]
    against: list[str]


class CheckFindsOut(W):
    verdicts: list[VerdictOut]


def _against(item: ItemIn, decided: list[str]) -> list[str]:
    """The same thing with another figure than the user named."""
    words, found = stem_set(item.fact), {f.key for f in figures(item.fact)}
    out: list[str] = []
    for line in decided:
        number, _, text = line.partition(": ")
        ours = {f.key for f in figures(text)}
        if found and ours and not found & ours and len(words & stem_set(text)) >= 3:
            out.append(number)
    return out


def judge_by_words(inp: CheckFindsIn) -> CheckFindsOut:
    """The mock: shared words decide."""
    pieces = {line.split(" ", 1)[0]: stem_set(line) for line in inp.orders}
    ours = stem_set(inp.app).union(*pieces.values()) if pieces else stem_set(inp.app)
    out: list[VerdictOut] = []
    for i in inp.items:
        words = stem_set(f"{i.fact} {i.quote}")
        near = len(words & ours)
        about: About = (
            "same"
            if i.app_kind in ("rival", "leader")
            else "neighbour"
            if i.app_kind == "neighbour"
            else "other"
            if i.page_kind == "agency" or not near
            else "general"
        )
        asked = stem_set(i.question)
        answers = "yes" if not asked or len(words & asked) >= 2 else "partly" if near else "no"
        orders = [o for o in i.orders if words & pieces.get(o, frozenset())] or i.orders
        out.append(
            VerdictOut(n=i.n, stated="yes", about=about, answers=answers, orders=orders,
                       against=_against(i, inp.decided))
        )  # fmt: skip
    return CheckFindsOut(verdicts=out)


def no_opinion(inp: CheckFindsIn) -> CheckFindsOut:
    """The fallback judges nothing; code keeps the finds and says that no second reader saw them."""
    return CheckFindsOut(verdicts=[])


def check_verdicts(inp: CheckFindsIn, out: CheckFindsOut) -> list[str]:
    known, got = {i.n for i in inp.items}, [v.n for v in out.verdicts]
    problems = []
    if set(got) - known:
        problems.append(f"verdicts for finds that do not exist: {sorted(set(got) - known)}")
    if known - set(got):
        problems.append(f"no verdict for: {sorted(known - set(got))}")
    if len(got) != len(set(got)):
        problems.append("give exactly one verdict for each find")
    return problems


SPEC = make_spec(
    CALL_ID,
    version=1,
    template="check_finds",
    takes=CheckFindsIn,
    gives=CheckFindsOut,
    route="standard",
    effort="high",
    tokens=16000,
    timeout_s=1200,
    handler="check_finds:judge_by_words",
    fallback=no_opinion,
    validators=(check_verdicts,),
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
