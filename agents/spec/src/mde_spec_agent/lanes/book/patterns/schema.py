"""What spec.book.patterns is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Topic = Literal["bar", "list_row", "detail_page", "form", "sheet", "empty_state", "feedback", "motion"]  # fmt: skip
DrawnAs = Literal[
    "", "main_button", "second_button", "row", "card", "picture", "field", "choice", "bar", "message", "empty_state", "number"
]  # fmt: skip


class PatternsIn(BookIn):
    looks: str = ""  # the three looks in a few lines each
    look_numbers: list[int] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)  # SCR ids
    character: str = ""
    facts: str = ""  # what every screen must show and do
    places: str = ""  # the main places of each kind of person
    everywhere: str = ""  # behaviour that is settled for the whole app
    research: str = ""
    questions: str = ""


class OptionRow(BookOut):
    topic: Topic
    name: str = Field(description="two to five words that say what one sees")
    how: str = Field(
        description="complete in itself: what stands where, what stays, how one opens, uses and leaves it, on iPhone and on Android"
    )
    good_when: str
    weak_when: str
    for_looks: list[int] = Field(description="the numbers of the looks that recommend it; may be empty")  # fmt: skip


class ComponentRow(BookOut):
    name: str = Field(description="as code writes it, PascalCase, after what it does here: PriceLine, not Card2")  # fmt: skip
    job: str = Field(description="what it does for the person, in one sentence")
    holds: str = Field(description="what stands in it, in order, with an example from this app")
    states: list[str]
    used_on: list[str] = Field(description="the SCR numbers of the screens that need it")
    reader: str = Field(description="what a screen reader says for one of them, word for word")
    drawn_as: DrawnAs = Field(description="the part of the looks it is made like; empty when none fits")  # fmt: skip


class PatternsOut(BookOut):
    options: list[OptionRow] = Field(description="2 or 3 for each of the eight topics")
    components: list[ComponentRow] = Field(
        description="8 to 20; up to 30 when the app has more than 15 screens"
    )
