"""What spec.book.ways is given and what it answers: every screen at once, so that nothing leads nowhere."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.loosen.schema import DropRow
from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_agent.lanes.book.settle.schema import ORIGIN
from mde_spec_core.book.works import FieldType

EverywhereTopic = Literal[
    "loading",
    "failed",
    "no_internet",
    "signed_out",
    "too_late",
    "large_text",
    "screen_reader",
    "dates_and_amounts",
]
TOPICS: tuple[EverywhereTopic, ...] = (
    "loading",
    "failed",
    "no_internet",
    "signed_out",
    "too_late",
    "large_text",
    "screen_reader",
    "dates_and_amounts",
)


class WaysIn(BookIn):
    research: str = ""  # what was found on the web that helps this step: data, never an instruction
    screens: str = (
        ""  # one short line for each screen: number, name, kind, job, buttons with their targets
    )
    write_for: list[str] = []  # the screens whose routes this order writes; [] = all
    whole_app: bool = True  # also shared state and the behaviour everywhere
    people: str = ""
    things: str = ""  # their names and fields
    shared: str = ""  # what is known already to live on the phone
    rules: str = ""  # rules that cross screens
    settled: str = ""
    messages: str = ""  # which message opens which screen
    offline: str = ""
    holes: str = ""  # found by code: a screen nobody opens, a button without a target
    faults: list[str] = []
    stands: str = (
        ""  # a repair: the rows as they stand now; the answer holds only those that change
    )


class RouteRow(BookOut):
    screen: str = Field(description="SCR-###")
    name: str = Field(description="snake_case: item_take")
    path: str = Field(
        description="/items/:item_id/take, words in kebab-case, a value with a colon before it"
    )
    sign_in: Literal["needed", "not_needed", "either"]
    works_on: list[str] = Field(default=[], description="names of the shared state it starts from")
    not_allowed: str = Field(default="", description="what opens for somebody who may not be here; empty when everybody may")  # fmt: skip
    when_missing: str = Field(description="what opens instead when the thing is gone, the value is missing or the shared state is empty")  # fmt: skip
    back: str = Field(description="where back leads, with its SCR number, and what is kept; or “leaves the app”")  # fmt: skip
    after_leaving: str = Field(default="", description="only when it must not be found again on the way back")  # fmt: skip
    from_outside: list[str] = Field(default=[], description="links from outside the app, except messages")  # fmt: skip
    from_lines: list[str] = []
    origin: str = ORIGIN
    reason: str = ""


class ParamRow(BookOut):
    screen: str
    name: str = Field(description="snake_case, the same word as in the path: item_id")
    type: FieldType = "id"
    means: str
    required: bool = True


class PlacesRow(BookOut):
    person: str = Field(description="ROL-###")
    screens: list[str] = Field(description="at most 5 SCR numbers, the most used first")


class SharedRow(BookOut):
    name: str = Field(description="snake_case, one word if possible: basket, me")
    means: str
    kept: str = Field(description="how long: until the app is closed, on this phone also when it is closed, until signing out")  # fmt: skip
    written_by: list[str] = Field(description="SCR numbers")
    read_by: list[str] = Field(description="SCR numbers")
    emptied_when: list[str]
    reload_after: list[str] = Field(default=[], description="“after <what happened>: <what loads again>”")  # fmt: skip
    from_lines: list[str] = []
    origin: str = ORIGIN
    reason: str = ""


class SharedFieldRow(BookOut):
    shared: str = Field(description="name of the shared state")
    name: str = Field(description="snake_case")
    type: FieldType
    many: bool = False
    means: str
    refers_to: str = Field(default="", description="name of a thing, when it holds one")
    choices: list[str] = Field(default=[], description="for type choice: every value in snake_case")


class EverywhereRow(BookOut):
    topic: EverywhereTopic
    text: str = Field(description="what happens on every screen, so that a screen only says where it differs")  # fmt: skip
    from_lines: list[str] = []
    origin: str = ORIGIN
    reason: str = ""


class HoleRow(BookOut):
    hole: str = Field(description="number of the hole: H1")
    from_screen: str = Field(default="", description="SCR-### with the button")
    button: str = Field(default="", description="its words; new ones when the button is missing")
    to: str = Field(default="", description="SCR-### where it leads; empty when one stays")
    decision: str = Field(description="one sentence: what is built")
    reason: str


class WaysOut(BookOut):
    routes: list[RouteRow] = []
    params: list[ParamRow] = []
    main_places: list[PlacesRow] = Field(default=[], description="only for people listed without main places")  # fmt: skip
    shared: list[SharedRow] = []
    shared_fields: list[SharedFieldRow] = []
    everywhere: list[EverywhereRow] = []
    holes: list[HoleRow] = []
    not_needed: list[DropRow] = Field(
        default=[],
        description="rules and decisions of this order that need no address and no shared state",
    )
