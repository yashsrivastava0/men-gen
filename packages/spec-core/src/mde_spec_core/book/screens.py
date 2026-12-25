"""The sheets of the screens: the brief (what the package fixes, what it only suggests), the works, the layouts."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from .base import Line, NotNeeded, Rec, Sourced


# --------------------------------------------------------------------------------------------------- the loosened brief
class Fact(Line):
    """Something the app must do or show here. ``topic``: job, shows, action, moment, rule."""


class Form(Line):
    """How the package describes it: a place, a size, an arrangement. One offer among others, never a rule."""


class ScreenBrief(Rec):
    """Steps 1 and 2: what every later writer of this screen starts from."""

    id: str  # SCR-###
    name: str
    main: bool = False  # decided by code (prompt 16, section 8.3)
    main_because: str = ""
    kind: str = ""  # a key of vocab/screen_types.yaml, chosen from the content
    kind_because: str = ""
    family: str = ""  # screens that behave alike: the kind, unless code splits it
    wave: int = 0  # 0 = anchor
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    main_place: int = 0
    main_for: list[str] = Field(default_factory=list)
    start: str = ""
    lines: list[str] = Field(default_factory=list)  # every package line this screen has to serve
    rules: list[str] = Field(default_factory=list)  # RUL ids
    words: list[str] = Field(default_factory=list)  # WRD ids: the user's sentences about it
    facts: list[Fact] = Field(default_factory=list)
    forms: list[Form] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------------------ works
class Mode(Rec):
    name: str
    when: str


class Part(Sourced):
    """Something one must be able to see or find here. The order of the list is the order of importance.

    ``sources`` say where each value comes from: ``checkOrder.total`` (server call and value), ``basket.morning`` (shared
    state), ``route.morning``, ``typed.name`` (an input of this screen), ``phone.clock`` or ``fixed`` (a text)."""

    id: str  # SCR-003.total
    what: str
    says: str = ""  # its fixed words in the app's first language, placeholders as {name}
    sources: list[str] = Field(default_factory=list)
    format: str = ""
    missing: str = ""  # what stands there when the value is not there
    longest: str = ""  # the longest or largest case and what happens then
    modes: list[str] = Field(default_factory=list)  # [] = always
    in_place_of: str = (
        ""  # SCR-007.state_now: only one of the two is there at a time, in the same place
    )
    rules: list[str] = Field(default_factory=list)


class Input(Sourced):
    id: str  # SCR-006.name
    label: str = ""  # its words on the screen: "My name"
    what: str
    type: str = "text"
    required: bool = True
    limits: str = ""
    starts_as: str = ""
    when_wrong: str = ""  # what is said, and when it is checked
    kept: str = ""  # what happens to it when one leaves
    writes: str = ""  # me.name


class Check(Rec):
    condition: str
    says_otherwise: str = ""


class Send(Rec):
    name: str
    comes_from: str


class Failure(Sourced):
    """One way a button can fail. ``code`` is an error of its server call, or ``no_internet`` / ``answer_lost``."""

    id: str  # SCR-003.send_order.price_changed
    code: str
    mode: str = ""
    kept: str
    says: str
    next: str
    leads_to: str = ""  # SCR-###


class OtherWay(Rec):
    """Where a button leads instead of ``Action.leads_to`` when something else holds."""

    leads_to: str  # SCR-###
    when: str
    hands_over: list[str] = Field(default_factory=list)


class Action(Sourced):
    """A button (or whatever the engine makes of it): every answer of prompt 16, section 7, or why it is not needed."""

    id: str  # SCR-003.send_order
    label: str  # its words in the app's first language
    does: str
    stands: str = ""  # when it is there at all
    works_when: list[Check] = Field(default_factory=list)
    operation: str = ""  # name of the server call; "" when it calls none
    sends: list[Send] = Field(default_factory=list)
    never: list[str] = Field(default_factory=list)
    second_press: str = ""
    locked: str = ""  # what is locked while waiting
    danger: str = ""  # how nothing is lost by accident
    changes: str = ""  # success: what is different now
    says: str = ""  # success: what is said
    leads_to: str = ""  # SCR-###; "" = it stays
    hands_over: list[str] = Field(default_factory=list)  # "morning=basket.morning"
    back_from_there: str = ""
    reloads: list[str] = Field(default_factory=list)
    empties: list[str] = Field(default_factory=list)
    failures: list[Failure] = Field(default_factory=list)
    no_internet: str = ""
    answer_lost: str = ""  # the app does not know whether it worked
    others_see: str = ""
    not_needed: list[NotNeeded] = Field(default_factory=list)  # keys of the button questions
    other_ways: list[OtherWay] = Field(default_factory=list)

    @property
    def targets(self) -> list[str]:
        """Every screen one can come to by this button, also when it fails."""
        rows = (
            self.leads_to,
            *(x.leads_to for x in self.other_ways),
            *(f.leads_to for f in self.failures),
        )
        return list(dict.fromkeys(x for x in rows if x))

    @property
    def handed_over(self) -> list[str]:
        return [*self.hands_over, *(h for x in self.other_ways for h in x.hands_over)]


class Moment(Sourced):
    """A state or special case. ``question`` is the key of the question of ``book-questions.yaml`` it answers."""

    id: str  # SCR-003.m.opening
    moment: str
    happens: str
    says: str = ""  # the words on the screen at this moment, placeholders as {name}
    can_do: str = ""
    question: str = ""
    leads_to: str = ""  # SCR-### when it takes the person to another screen


class Answered(Rec):
    """One question of the kind: the ids of the records that answer it, a sentence, or why it is not needed."""

    question: str
    answer: str = ""
    where: list[str] = Field(default_factory=list)
    not_needed: str = ""


class Test(Rec):
    """Given, when, then."""

    id: str  # SCR-003.t1
    given: str
    when: str
    then: str
    rules: list[str] = Field(default_factory=list)


class ScreenWorks(Rec):
    id: str  # SCR-###
    job: str
    first_question: str
    kind: str = ""
    main: bool = False
    modes: list[Mode] = Field(default_factory=list)
    parts: list[Part] = Field(default_factory=list)
    inputs: list[Input] = Field(default_factory=list)
    actions: list[Action] = Field(default_factory=list)
    moments: list[Moment] = Field(default_factory=list)
    rules: list[str] = Field(default_factory=list)  # RUL ids that count here; printed in full
    handover: list[Line] = Field(default_factory=list)
    reader_order: list[str] = Field(
        default_factory=list
    )  # ids or words, in the order they are read aloud
    for_everybody: list[Line] = Field(
        default_factory=list
    )  # large text, touch size, left and right handed
    tests: list[Test] = Field(default_factory=list)
    answered: list[Answered] = Field(default_factory=list)
    still_open: list[str] = Field(
        default_factory=list
    )  # questions of the critic nobody could close
    written: int = 1  # 2 after the deepening


# ------------------------------------------------------------------------------------------------- layouts and touches
DrawnAs = Literal[
    "", "text", "sentence", "rows", "picture", "button", "icon", "field", "choice", "switch", "counter", "message", "tag", "progress", "bar"
]  # fmt: skip


class Placed(Rec):
    """One component in a zone. ``part`` is the id of a part, input or action of the works, "" for something that only
    looks. Colours and letters are roles, so a layout works in all three looks. Percent of the screen's width; points for
    the height of what is touched."""

    part: str = ""
    component: str
    place: str
    width_percent: int = Field(default=0, ge=0, le=100)
    height_points: int = 0
    text_role: str = ""
    colour_role: str = ""
    content: str = ""  # with real content
    touch: str = ""  # what happens under the finger
    drawn_as: DrawnAs = (
        ""  # what it looks like in one word, for the drawing; empty: code guesses from the name
    )
    only_when: str = ""  # when it stands there at all; empty = always. The drawing shows the usual case without it


class Zone(Rec):
    name: str
    from_percent: int = Field(ge=0, le=100)
    to_percent: int = Field(ge=0, le=100)
    stays: bool = False  # stays in place while the rest scrolls
    parts: list[Placed] = Field(default_factory=list)

    @property
    def below(self) -> bool:
        """100 to 100: it lies below the first view, and one scrolls to it."""
        return self.from_percent == 100


class Motion(Rec):
    what: str
    why: str
    without_motion: str


class LayoutMoment(Rec):
    moment: str  # empty, loading, very full, failed, not possible now, a mode ...
    looks: str


class Layout(Rec):
    id: str  # SCR-003.layout.A
    name: str
    idea: str
    recommended: bool = False
    takes_from: list[str] = Field(default_factory=list)  # Y numbers of research
    not_taken: str = ""
    # the four ways in which the layouts of one screen must differ (check 11): two of them at least
    leads: str = ""  # what the eye meets first
    grouping: str = ""  # how it is grouped
    action_place: str = ""  # where the main action stands
    open_or_folded: str = ""  # what is open at once, what opens on a touch
    zones: list[Zone] = Field(default_factory=list)
    bar: str = ""
    thumb: str = ""
    opens: str = ""
    moves: list[Motion] = Field(default_factory=list)
    moments: list[LayoutMoment] = Field(default_factory=list)
    small_phone: str = ""
    large_text: str = ""
    good_when: str = ""
    weak_when: str = ""
    remembered_for: str = ""
    only_a_phone: str = (
        ""  # what only a phone app can do here; "" when the character does not pull that way
    )
    mend: str = ""  # small faults the judge found in a layout that stays; for whoever builds it
    drawing: str = ""  # the svg beside it: looks/screens/SCR-003.A.svg


class Touch(Rec):
    """A special idea, free to ignore."""

    id: str  # SCR-003.touch.1
    idea: str
    without: str = ""  # what stands there when it is switched off or not possible
    needs: str = ""  # an Expo part, "nothing special"


SameEverywhere = Literal["all_layouts"]


class ScreenLooks(Rec):
    id: str  # SCR-###
    came_for: str = ""  # what the person came for, what the eye must find first
    layouts: list[Layout] = Field(default_factory=list)
    same_in_all: list[str] = Field(default_factory=list)
    touches: list[Touch] = Field(default_factory=list)
    rejected: list[str] = Field(default_factory=list)  # what the judge sent back, with the reason
