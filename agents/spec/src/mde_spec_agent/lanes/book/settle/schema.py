"""What spec.book.settle is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.loosen.schema import DropRow, Topic
from mde_spec_agent.lanes.book.maker import BookIn, BookOut

DecisionKind = Literal["cannot_work", "contradiction", "open", "find", "guess", "gap"]
ORIGIN = Field(
    default="", description="empty when it only rests on package lines; else found, usual, decided or open"
)  # fmt: skip


class SettleIn(BookIn):
    features: str = ""  # each feature with its lines
    screens: str = ""  # the lines of the screens these features show and this order settles
    rules: str = ""
    beside: str = ""  # screens and rules of these features that another order settles: only to read
    other_rules: str = ""  # every other rule of the app; not in the key of the answer
    things: str = ""
    points: str = ""  # open points and look-ups this order has to settle
    offline: str = ""  # what works without internet
    words: str = ""  # the user's own sentences behind all of it
    refused: str = ""
    research: str = ""
    faults: list[str] = []


class DecisionRow(BookOut):
    kind: DecisionKind
    question: str = Field(description="the question a builder would have to ask")
    decision: str = Field(description="the answer, so that two people build the same")
    about: list[str] = Field(description="numbers of the screens, features, rules and things it changes")  # fmt: skip
    from_lines: list[str] = Field(description="the numbers it rests on; the open point it settles")
    origin: str = ORIGIN
    reason: str = Field(default="", description="one sentence: why so and not otherwise")
    stand_in: str = Field(default="", description="what is built until the user answers; only for open")  # fmt: skip
    was: str = Field(
        default="", description="for cannot_work: what the package says, word for word"
    )
    show: bool = Field(default=False, description="the user should see it before saying yes")


class NewRuleRow(BookOut):
    text: str = Field(description="what always holds, for the server or for several screens")
    exceptions: str = ""
    screens: list[str] = Field(default=[], description="SCR numbers where it counts; empty = only the server")  # fmt: skip
    from_lines: list[str]
    origin: str = ORIGIN
    reason: str = ""
    stand_in: str = ""


class AddedFactRow(BookOut):
    screen: str = Field(description="SCR-###")
    topic: Topic
    text: str = Field(description="what this screen must show or do and its own lines do not say")
    from_lines: list[str]
    origin: str = ORIGIN
    reason: str = ""
    stand_in: str = ""


class SettleOut(BookOut):
    decisions: list[DecisionRow] = []
    rules: list[NewRuleRow] = []
    facts: list[AddedFactRow] = []
    not_needed: list[DropRow] = Field(
        default=[], description="lines that need no record of their own; name the line that says the same"
    )  # fmt: skip
