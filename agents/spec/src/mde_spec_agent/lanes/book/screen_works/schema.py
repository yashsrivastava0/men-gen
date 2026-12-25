"""What spec.book.screen_works is given and what it answers: flat tables, joined by ``screen`` and ``key``. Code builds the
sheets (``screen_build.py``)."""

from __future__ import annotations

from typing import Annotated

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_core.book.works import FieldType, NameKind

Key = Annotated[str, Field(description="short name in snake_case, once per screen: item_photo")]
From = Annotated[list[str], Field(description="numbers of the lines it rests on")]
Orig = Annotated[
    str,
    Field(
        description="empty when it only rests on package lines; else found, usual, decided, open"
    ),
]
Why = Annotated[str, Field(description="needed for decided: one sentence")]
Safe = Annotated[str, Field(description="needed for open: what is built until somebody knows")]


class ScreenWorksIn(BookIn):
    order: str = ""  # which screens, main or ordinary, their kind; the app's language
    most: int = 0  # for code only: characters of text the whole answer may have
    screens: list[str] = []  # for code only: the ids
    buttons: list[str] = []  # the questions of a button
    asks: list[str] = []  # the questions of these screens and of their kinds
    everywhere: str = ""  # behaviour everywhere, said once for all screens
    facts: str = ""  # the loosened brief
    lines: str = ""  # package lines, rules in full, open points, the user's words
    features: str = ""  # what the features of these screens promise
    decisions: str = ""
    refused: str = ""
    research: str = ""
    names: str = ""  # the part of the name book
    other_calls: str = ""  # calls of other screens, one line each; not part of the key
    neighbours: str = ""
    sheet: str = ""  # second writing: the sheets as they stand
    arrives: str = (
        ""  # second writing: what the sheets of other screens say about these; not part of the key
    )
    questions: str = ""  # second writing: what is still open, one line each: "Q1 SCR-003 ..."
    asked: list[str] = []  # their numbers: Q1, Q2 ...
    examples: str = ""  # finished sheets of this app; not part of the key


class ScreenRow(BookOut):
    screen: str = Field(description="SCR-###")
    job: str = Field(description="what one can do here, in one sentence")
    first_question: str = Field(description="what the person asks themself when it opens")
    reader_order: list[str] = Field(
        description="keys or words, in the order a screen reader speaks them"
    )


class ModeRow(BookOut):
    screen: str
    name: str = Field(description="snake_case: new, change")
    when: str


class PartRow(BookOut):
    """Something one must be able to see or find; the most important first."""

    screen: str
    key: Key
    what: str = Field(description="what must be there, complete, without a place or a form")
    says: str = Field(default="", description="its fixed words, placeholders as {name}")
    sources: list[str] = Field(description="listItems.name, basket.day, route.item_id, typed.note, phone.clock or fixed")  # fmt: skip
    format: str = Field(description="how it is written, with one example")
    missing: str = Field(description="what stands there when the value is not there; empty when its words are fixed")  # fmt: skip
    longest: str = Field(description="the longest typed text or the fullest list, and what happens then; empty for fixed words, numbers, days and states")  # fmt: skip
    modes: list[str] = Field(default=[], description="empty = always")
    in_place_of: str = Field(default="", description="key of another part here, when only one of the two is there at a time and this one takes its place: the same text in another state. what then says when")  # fmt: skip
    rules: list[str] = Field(default=[], description="RUL numbers it obeys")
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class InputRow(BookOut):
    screen: str
    key: Key
    label: str = Field(default="", description="its words on the screen, in the app's language: My name; empty only when a part asks the question")  # fmt: skip
    what: str = Field(description="what one gives here")
    type: FieldType = "text"
    required: bool = True
    limits: str = Field(description="1 to 200 characters")
    starts_as: str = Field(description="what stands in it at the start")
    when_wrong: str = Field(description="when it is checked, by whom, and what is said, in “…”")
    kept: str = Field(description="what happens to it when one leaves")
    writes: str = Field(default="", description="shared state it writes at once: me.name")
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class ActionRow(BookOut):
    """A button, or whatever one touches to do it."""

    screen: str
    key: Key
    label: str = Field(description="its words in the app's language")
    does: str
    stands: str = Field(default="", description="when it is there at all; empty = always")
    operation: str = Field(default="", description="the server call; empty when it calls none")
    never: list[str] = Field(default=[], description="what is never sent, and why")
    second_press: str = ""
    locked: str = Field(default="", description="what is locked while waiting")
    danger: str = Field(default="", description="how nothing is lost by accident")
    changes: str = Field(default="", description="success: what is different now")
    says: str = Field(default="", description="success: what is said")
    leads_to: str = Field(
        default="",
        description="SCR-###, the usual case; other cases stand in other_ways; empty = one stays here",
    )
    hands_over: list[str] = Field(default=[], description="route or shared value = source: item_id=listItems.id; empty when one stays here")  # fmt: skip
    back_from_there: str = ""
    reloads: list[str] = Field(default=[], description="server calls whose data is old now")
    empties: list[str] = Field(default=[], description="shared state that is emptied")
    no_internet: str = ""
    answer_lost: str = Field(default="", description="how the app finds out whether it worked, and what it says in each case")  # fmt: skip
    others_see: str = ""
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class OtherWayRow(BookOut):
    """A button that leads somewhere else when something else holds: one row for each other screen."""

    screen: str
    action: str = Field(description="key of the button")
    leads_to: str = Field(description="SCR-###")
    when: str
    hands_over: list[str] = Field(default=[], description="route or shared value = source")


class CheckRow(BookOut):
    """One condition under which a button works."""

    screen: str
    action: str = Field(description="key of the button")
    condition: str
    says_otherwise: str = Field(description="what is said when it is touched and this is not so")


class SendRow(BookOut):
    screen: str
    action: str
    name: str = Field(description="a value that goes in at the server call")
    comes_from: str = Field(description="its source, written like the sources of a part")


class FailureRow(BookOut):
    """One way a button fails: a row for every error of its server call, and for every mode where it differs."""

    screen: str
    action: str
    code: str = Field(description="error code of the server call")
    mode: str = Field(
        default="",
        description="the mode in which the button was touched; only when it ends differently there",
    )
    kept: str
    says: str = Field(description="the words on the screen, placeholders as {name}")
    next: str = Field(description="what one can do then")
    leads_to: str = Field(
        default="", description="SCR-### when it leads away by itself; no row in other_ways for it"
    )
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class MomentRow(BookOut):
    """A state or a special case of the screen."""

    screen: str
    key: Key
    question: str = Field(description="key of the question it answers; empty if none")
    moment: str
    happens: str
    says: str = ""
    can_do: str = ""
    leads_to: str = Field(default="", description="SCR-### when the app itself opens another screen at this moment; empty = one stays")  # fmt: skip
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class LineRow(BookOut):
    screen: str
    topic: str = Field(description="handover: what goes to the next screens. everybody: large text, touch, voice")  # fmt: skip
    text: str
    from_lines: From
    origin: Orig = ""
    reason: Why = ""
    stand_in: Safe = ""


class TestRow(BookOut):
    screen: str
    given: str
    when: str
    then: str
    rules: list[str] = []


class AnswerRow(BookOut):
    """A question of the screen that no moment answers."""

    screen: str
    question: str = Field(description="its key")
    answer: str = Field(description="one sentence; empty when `where` says it all")
    where: list[str] = Field(default=[], description="keys of rows that hold the answer, or route, everywhere")  # fmt: skip


class NotNeededRow(BookOut):
    screen: str
    what: str = Field(description="a question's key, <button key>.<question>, or the number of a package line")  # fmt: skip
    because: str


class NameRow(BookOut):
    """A name you need and the name book does not have."""

    screen: str
    placeholder: str = Field(description="NEW-1, NEW-2 ...; write it wherever the name belongs")
    kind: NameKind
    needs: str = Field(description="what it must hold or do")
    why: str


class DecisionRow(BookOut):
    """Something approved cannot work as written, or the package forgot a case that matters."""

    screen: str
    question: str
    decision: str
    reason: str
    was: str = Field(default="", description="what the package says, if it cannot work like that")
    show: bool = Field(default=False, description="true when something approved is built differently")  # fmt: skip
    also: list[str] = Field(default=[], description="other screens whose sheets must say the same or act on it, SCR-###; empty when it stays on this screen")  # fmt: skip
    instead_of: str = Field(default="", description="only when an earlier decision is wrong: its number, DEC-###. This row takes its place and its number, for every sheet that names it")  # fmt: skip
    from_lines: From


class ClosedRow(BookOut):
    question: str = Field(description="Q1, Q2 ...")
    where: list[str] = Field(description="keys of the rows that answer it now")
    because: str = Field(default="", description="only when no row is needed: why")
    still_open: bool = Field(default=False, description="true only when nobody but the user can know it")  # fmt: skip


class ScreenWorksOut(BookOut):
    screens: list[ScreenRow] = []
    modes: list[ModeRow] = Field(default=[], description="only if the screen behaves in two or more ways")  # fmt: skip
    parts: list[PartRow] = []
    inputs: list[InputRow] = []
    actions: list[ActionRow] = []
    checks: list[CheckRow] = []
    sends: list[SendRow] = []
    failures: list[FailureRow] = []
    other_ways: list[OtherWayRow] = []
    moments: list[MomentRow] = []
    lines: list[LineRow] = []
    tests: list[TestRow] = []
    answers: list[AnswerRow] = []
    not_needed: list[NotNeededRow] = []
    needs_names: list[NameRow] = []
    decisions: list[DecisionRow] = []
    closed: list[ClosedRow] = Field(default=[], description="only when questions were given")
    drop: list[str] = Field(default=[], description="only when questions were given: SCR-003.key of rows to remove")  # fmt: skip
