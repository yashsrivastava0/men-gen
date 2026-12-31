"""What spec.book.loosen is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut

Topic = Literal["job", "shows", "action", "moment", "rule"]


class LoosenIn(BookIn):
    screens: str = ""  # each screen with its numbered lines and the user's own sentences behind it
    kinds: str = ""  # the kinds of screens, from data
    faults: list[str] = []  # what a check found in the brief that stands now
    now: str = (
        ""  # the facts and forms of these screens as they stand, when something is wrong with them
    )


class FactRow(BookOut):
    screen: str = Field(description="SCR-###")
    topic: Topic = Field(
        description="job: what the screen is for. shows: something one must find here. action: something one can do. "
        "moment: a special case. rule: something that always holds here, such as how entries are sorted or what is left out."
    )
    text: str = Field(description="the whole fact in plain English, readable without the package")
    from_lines: list[str] = Field(description="the numbers of the lines it rests on")


class FormRow(BookOut):
    screen: str
    text: str = Field(
        description="the place, size, order, arrangement or control the line describes"
    )
    from_lines: list[str]


class KindRow(BookOut):
    screen: str
    kind: str = Field(description="one name from the list of kinds")
    because: str = Field(description="what the person does here that makes it this kind")


class DropRow(BookOut):
    lines: list[str] = Field(description="numbers of lines")
    because: str = Field(
        description="why the app needs nothing for them; for a sentence the person said, the number of the record that carries it"
    )


class LoosenOut(BookOut):
    kinds: list[KindRow] = Field(default=[], description="one row for every screen")
    facts: list[FactRow] = Field(
        default=[], description="for each screen what matters most first; the job is the first row"
    )
    forms: list[FormRow] = []
    not_needed: list[DropRow] = Field(default=[], description="rare: a line that holds neither")
