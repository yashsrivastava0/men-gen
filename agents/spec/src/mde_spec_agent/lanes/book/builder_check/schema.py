"""What spec.book.builder_check is given and what it answers: the questions of somebody who has to build the screens."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class BuilderCheckIn(BookIn):
    screens: list[str] = []
    order: str = ""
    sheets: str = ""
    names: str = ""  # routes, server calls, things, shared state
    everywhere: str = ""
    rules: str = ""
    decisions: str = ""
    already_found: str = ""  # holes code has found: they are being closed, no need to ask
    before: str = ""  # second look: the questions of the first one, "Q1 SCR-003 ..."
    asked: list[str] = []
    most: int = 6  # questions per screen


class QuestionRow(BookOut):
    screen: str
    about: str = Field(
        description="number of the row it is about: SCR-003.send_order; in a second look also DEC-###, a shared state, a server call or the name of a route, when that is what is wrong"
    )
    kind: Literal["make_up", "ties_hands"] = Field(
        description="make_up: I have to invent something. ties_hands: this forbids a better way for no reason"
    )
    question: str = Field(description="one question that one sentence or one value answers")
    breaks: str = Field(description="what goes wrong when two programmers answer it differently")


class StillRow(BookOut):
    question: str = Field(description="Q1, Q2 ...")
    answered: bool
    left: str = Field(default="", description="only if not: what is still missing, as a question")


class BuilderCheckOut(BookOut):
    questions: list[QuestionRow] = Field(default=[], description="first look: the ones that break most first; second look: only what contradicts each other")  # fmt: skip
    still: list[StillRow] = Field(default=[], description="second look: one row for every question of before")  # fmt: skip
