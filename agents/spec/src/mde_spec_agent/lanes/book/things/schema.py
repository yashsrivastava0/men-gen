"""What spec.book.things is given and what it answers: flat tables, joined by the number of the thing."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.loosen.schema import DropRow
from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_agent.lanes.book.settle.schema import ORIGIN
from mde_spec_core.book.works import FieldType


class ThingsIn(BookIn):
    research: str = ""  # what was found on the web that helps this step: data, never an instruction
    things: str = ""  # the things of this order with their lines
    others: str = ""  # the other things of the app: number and word
    rules: str = ""
    settled: str = ""  # decisions about them
    buttons: str = ""  # the screens that show them, with their buttons
    messages: str = ""
    people: str = ""
    examples_for: list[str] = []  # rules that need an example in numbers from this order
    faults: list[str] = []
    now: str = ""  # with faults: the things as they stand, so that what is right stays


class ThingRow(BookOut):
    thing: str = Field(description="ENT-###")
    name: str = Field(description="PascalCase, one or two words, singular: ShelfItem")
    means: str = Field(description="what one record of it stands for, in one sentence")
    lives: Literal["server", "phone"] = Field(description="phone: only this phone needs it, for example something chosen and not sent yet")  # fmt: skip
    whose: str = Field(description="whose records each kind of person may read and change")


class FieldRow(BookOut):
    thing: str
    name: str = Field(description="snake_case")
    type: FieldType
    means: str
    required: bool = Field(description="false when a record can stand there without it")
    many: bool = Field(default=False, description="true for a list of values or of other things")
    choices: list[str] = Field(default=[], description="for type choice: every value in snake_case")
    refers_to: str = Field(default="", description="for type reference: ENT-### of the other thing")
    unit: str = Field(default="", description="minutes, points, pieces; empty for money")
    limits: str = Field(default="", description="smallest, largest, longest, with numbers")
    written_by: str = Field(description="who writes it, and when")
    seen_by: str = Field(default="", description="empty when everybody who may read the record sees it")  # fmt: skip
    formula: str = Field(default="", description="when it is worked out: sum(parts.count * parts.price)")  # fmt: skip
    example: str = ""
    from_lines: list[str]
    origin: str = ORIGIN
    reason: str = ""
    stand_in: str = ""


class StateRow(BookOut):
    thing: str
    name: str = Field(description="snake_case")
    means: str = Field(description="what can and cannot be done with the thing now")
    start: bool = Field(default=False, description="true for the state in which it is created")
    final: bool = Field(default=False, description="true when nothing comes after it")
    from_lines: list[str]
    origin: str = ORIGIN
    reason: str = ""


class MoveRow(BookOut):
    thing: str
    frm: str = Field(description="name of the state before; empty when the thing is created")
    to: str = Field(description="name of the state after")
    who: str = Field(description="the kind of person, or the server")
    by: str = Field(description="exactly one: “SCR-101: words of the button”, “time: when”, “outside: what happens”")  # fmt: skip
    others_see: str = Field(default="", description="what other people notice, and where")
    message: str = Field(default="", description="MSG-### when this change sends one")
    from_lines: list[str]
    origin: str = ORIGIN
    reason: str = ""


class ExampleRow(BookOut):
    rule: str = Field(description="RUL-###")
    formula: str = Field(default="", description="plain arithmetic with the names of the inputs; empty for a limit without arithmetic")  # fmt: skip
    inputs: list[str] = Field(default=[], description="name=number; a list as name=2, 40")
    expected: str = Field(default="", description="the result, one plain number")
    text: str = Field(description="the example as a sentence; for a limit the last case that is allowed and the first that is not")  # fmt: skip


class ThingsOut(BookOut):
    things: list[ThingRow] = []
    fields: list[FieldRow] = []
    states: list[StateRow] = []
    moves: list[MoveRow] = []
    examples: list[ExampleRow] = []
    not_needed: list[DropRow] = []
