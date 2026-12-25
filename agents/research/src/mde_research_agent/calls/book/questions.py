"""``rsch.book.questions`` (route ``standard``): the questions of a few related orders, each with its searches.

One call takes up to six orders with their cards, the cast, the must-have table and what the pool already holds for them. In
a gap round the same call gets what is missing instead (``missing``). Code passes every search through the gate
(``book/wording.QueryGate``) before it is made. Without a model the questions come from the patterns of
``data/book/families.yaml`` (:func:`from_patterns`): the names of the cast and the words of the order, put into the shape that
finds help pages, rules and complaints. A run that only searches lives from them.
"""

from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import Field, model_validator

from mde_research_agent.book.steering import load
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.asking import W, block, make_spec

CALL_ID = "rsch.book.questions"
View = Literal["user", "other_side", "goes_wrong", "designer", "developer"]
Why = Literal["builder", "no_finds", "no_layout", "look_up", "not_answered"]


class OrderIn(W):
    id: str
    kind: str
    name: str
    card: str
    main: bool = False
    must: bool = False
    short: bool = False
    most: int = 3  # questions this order may have
    guesses: list[str] = Field(default_factory=list)  # "R04: text"
    guess_words: list[str] = Field(default_factory=list)  # search words for each of them
    place: str = ""  # the place when it decides the answer
    words: str = ""  # search words cut out by code
    things: list[str] = Field(default_factory=list)  # content: what the app keeps
    parts: list[str] = Field(default_factory=list)  # hints: "part | technical words"

    def lines(self) -> str:
        weight = "main" if self.main else "must-have" if self.must else "useful"
        depth = ", short sheet" if self.short else ""
        out = [f"{self.id} ({weight}{depth}; at most {self.most} questions)", self.card]
        if self.guesses:
            out.append("Figures that are only guessed:")
            out += [f"- {g}" for g in self.guesses]
        if self.things:
            out.append("What it keeps: " + "; ".join(self.things))
        if self.parts:
            out.append("Special parts: " + "; ".join(p.split(" | ")[0] for p in self.parts))
        out.append(
            f"The place decides the answer: {self.place}"
            if self.place
            else "The place does not matter"
        )
        return "\n".join(out)


class AppIn(W):
    id: str
    name: str
    kind: str
    help: bool = False
    uses: list[str] = Field(default_factory=list)  # names of its screens, buttons and features

    def line(self) -> str:
        known = ", help centre known" if self.help else ""
        words = f"; its words: {', '.join(self.uses)}" if self.uses else ""
        return f"{self.id} {self.name} ({self.kind}{known}){words}"


class MissingIn(W):
    order: str
    text: str
    why: Why = "builder"
    searches: list[str] = Field(default_factory=list)

    def line(self) -> str:
        ideas = f" (search ideas: {'; '.join(self.searches)})" if self.searches else ""
        return f"{self.order}: {self.text}{ideas}"


class QuestionsIn(W):
    app: str
    orders: list[OrderIn]
    apps: list[AppIn] = Field(default_factory=list)
    must_haves: list[str] = Field(default_factory=list)
    known: list[str] = Field(default_factory=list)  # finds in short: "F02: fact"
    missing: list[MissingIn] = Field(default_factory=list)  # a gap round
    tried: list[str] = Field(default_factory=list)  # searches that brought nothing
    refused: list[str] = Field(default_factory=list)
    left_out: list[str] = Field(default_factory=list)
    languages: list[str] = Field(default_factory=list)
    families: list[str] = Field(
        default_factory=list
    )  # "help: what for; its shape", from our data file
    searches: int = 3
    turn: int = 0  # which group of the run this is: code turns through the apps with it
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build(self) -> QuestionsIn:
        self.text = [
            *block("OUR APP", [self.app]),
            *block("PIECES OF WORK", [f"{o.lines()}\n" for o in self.orders]),
            *block("APPS WE LEARN FROM", [a.line() for a in self.apps]),
            *block("WHAT MOST OF THEM HAVE", self.must_haves),
            *block("WHAT WE KNOW ALREADY", self.known),
            *block("WHAT IS STILL MISSING", [m.line() for m in self.missing]),
            *block("SEARCHES THAT BROUGHT NOTHING", self.tried),
            *block("NEVER IN A QUESTION OR A SEARCH", self.refused),
        ]
        return self


class SearchOut(W):
    query: str
    family: str
    only_in: str = ""  # an X number: search only the help centre of this app


class QuestionOut(W):
    orders: list[str]
    view: View
    text: str
    settles: list[str]  # numbers of guessed figures and look-ups it settles
    searches: list[SearchOut]


class QuestionsOut(W):
    questions: list[QuestionOut]


# --- without a model ------------------------------------------------------------------------------------------------
_GAP = re.compile(r"\s{2,}")
_EDGE = re.compile(r"\s+([?.,:])")


class _Patterns:
    def __init__(self, inp: QuestionsIn) -> None:
        self.inp = inp
        self.data = load("families")
        self.names = [a.name for a in inp.apps]
        self.turn = inp.turn

    def fill(self, pattern: str, order: OrderIn, **more: str) -> str:
        names = self.names or [""]
        words = order.words or order.name
        values = {
            "app": names[self.turn % len(names)],
            "app2": names[(self.turn + 1) % len(names)],
            "name": order.name,
            "words": words,
            "place": order.place,
            "thing": "",
            "part": "",
            "topic": "",
            "guess": "",
            "guess_words": words,
            **more,
        }
        text = pattern
        for key, value in values.items():
            text = text.replace(f"{{{key}}}", value)
        return _EDGE.sub(r"\1", _GAP.sub(" ", text)).strip()

    def question(
        self, plan: dict[str, Any], order: OrderIn, settles: list[str], **more: str
    ) -> QuestionOut:
        searches = [
            SearchOut(query=self.fill(p, order, **more), family=plan["family"])
            for p in plan["search"][: self.inp.searches]
        ]
        return QuestionOut(
            orders=[order.id],
            view=plan["view"],
            text=self.fill(plan["ask"], order, **more),
            settles=settles,
            searches=searches,
        )

    def of(self, order: OrderIn) -> list[QuestionOut]:
        plans = self.data["plans"]
        out: list[QuestionOut] = []
        for i, g in enumerate(order.guesses):
            number, _, text = g.partition(": ")
            words = order.guess_words[i] if i < len(order.guess_words) else order.words
            out += [
                self.question(p, order, [number], guess=text.rstrip("."), guess_words=words)
                for p in plans["guess"]
            ]
        rows = plans.get(order.kind, [])
        settles = [order.id] if order.kind == "look_up" else []
        if order.kind == "content":
            items = [{"thing": t} for t in order.things]
        elif order.kind == "hints":
            items = [{"part": p.split(" | ")[0], "topic": p.split(" | ")[-1]} for p in order.parts]
        else:
            items = [{}]
        for row in rows:
            for item in items:
                if len(out) >= max(order.most, len(order.guesses)):
                    return out
                out.append(self.question(row, order, settles, **item))
                self.turn += 1
        return out

    def missing(self, order: OrderIn, m: MissingIn) -> QuestionOut:
        kind = "layout" if m.why == "no_layout" else order.kind
        rows = self.data["plans"].get(kind) or self.data["plans"]["feature"]
        self.turn += 1
        row = rows[self.turn % len(rows)]
        item = {"thing": order.things[0]} if order.things else {}
        if order.parts:
            item = {
                "part": order.parts[0].split(" | ")[0],
                "topic": order.parts[0].split(" | ")[-1],
            }
        q = self.question(row, order, [order.id] if order.kind == "look_up" else [], **item)
        ideas = [SearchOut(query=s, family=row["family"]) for s in m.searches]
        q.searches = [*ideas, *q.searches][: self.inp.searches]
        if m.why in ("builder", "not_answered"):
            q.text = m.text
        return q


def from_patterns(inp: QuestionsIn) -> QuestionsOut:
    p = _Patterns(inp)
    if inp.missing:
        orders = {o.id: o for o in inp.orders}
        return QuestionsOut(
            questions=[p.missing(orders[m.order], m) for m in inp.missing if m.order in orders]
        )
    return QuestionsOut(questions=[q for o in inp.orders for q in p.of(o)])


def check_questions(inp: QuestionsIn, out: QuestionsOut) -> list[str]:
    known = {o.id for o in inp.orders}
    problems = []
    if inp.orders and not out.questions:
        problems.append("write at least one question")
    stray = sorted({n for q in out.questions for n in q.orders} - known)
    if len(stray) > len(out.questions) // 2:
        problems.append(f"these numbers are not pieces of work of this list: {stray}")
    return problems


SPEC = make_spec(
    CALL_ID,
    version=1,
    template="questions",
    takes=QuestionsIn,
    gives=QuestionsOut,
    route="standard",
    effort="medium",
    tokens=12000,
    timeout_s=180,
    handler="questions:from_patterns",
    fallback=from_patterns,
    validators=(check_questions,),
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
