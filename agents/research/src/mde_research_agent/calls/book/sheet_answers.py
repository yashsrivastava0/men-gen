"""The answer shapes of the writing calls. Flat on purpose: a strict schema allows five levels, and a row that names its zone,
its app or its sheet is easier to write than a list in a list. ``book/answers.py`` turns them into the shapes of the book."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_research_agent.calls.book.writing import W

Mark = Literal["found", "usual", "advice"]


class Row(W):
    """One statement with its mark."""

    text: str
    mark: Mark
    finds: list[str] = Field(default_factory=list)  # K numbers that were shown


class WayRow(Row):
    """One step of how one app does it; the rows of an app stand in the order of the steps."""

    app: str  # the number of an app of the list, or the name of another app as its find has it


class WayNote(W):
    app: str
    good: str = ""
    weak: str = ""


class StateRow(Row):
    """``text`` says what the person sees."""

    state: str
    way_out: str = ""


class GuessRow(Row):
    number: str
    verdict: Literal["fits", "differs", "no_evidence"]


class OpenRow(W):
    question: str
    belongs_to: Literal["spec", "user"]
    until_then: str = ""


class ClashRow(W):
    """Two finds that say different things about the same point."""

    topic: str
    first: str
    first_find: str
    second: str
    second_find: str


class Common(W):
    """What every full sheet has."""

    in_short: Row
    advice: list[Row] = Field(default_factory=list)
    against_user: list[Row] = Field(default_factory=list)
    guesses: list[GuessRow] = Field(default_factory=list)
    open_points: list[OpenRow] = Field(default_factory=list)
    clashes: list[ClashRow] = Field(default_factory=list)


class FeatureOut(Common):
    ways: list[WayRow] = Field(default_factory=list)
    way_notes: list[WayNote] = Field(default_factory=list)
    steps: list[Row] = Field(default_factory=list)
    states: list[StateRow] = Field(default_factory=list)
    limits: list[Row] = Field(default_factory=list)
    special: list[Row] = Field(default_factory=list)
    goes_wrong: list[Row] = Field(default_factory=list)
    other_side: list[Row] = Field(default_factory=list)


class StepRow(W):
    step: int  # the number of the step in the package's list, from 1
    does: Row
    wants: Row
    fears: Row


class WhatIfRow(Row):
    """``text`` is the way out."""

    case: str


class MessageRow(Row):
    """``text`` is the wording."""

    when: str
    to: str = ""


class StoryRow(W):
    who: str
    wants: str
    so_that: str
    done_when: list[str] = Field(default_factory=list)
    finds: list[str] = Field(default_factory=list)


class JourneyOut(Common):
    ways: list[WayRow] = Field(default_factory=list)
    way_notes: list[WayNote] = Field(default_factory=list)
    steps: list[StepRow] = Field(default_factory=list)
    gives_up: list[Row] = Field(default_factory=list)
    what_if: list[WhatIfRow] = Field(default_factory=list)
    messages: list[MessageRow] = Field(default_factory=list)
    stories: list[StoryRow] = Field(default_factory=list)


class ContentRow(Row):
    part: str


class ButtonRow(Row):
    button: str
    states: list[str] = Field(default_factory=list)
    follows: str = ""


class OptionRow(Row):
    part: str
    option: str
    fits_when: str = ""


class ScreenOut(Common):
    first_question: Row
    content: list[ContentRow] = Field(default_factory=list)
    buttons: list[ButtonRow] = Field(default_factory=list)
    states: list[StateRow] = Field(default_factory=list)
    filter_sort: list[Row] = Field(default_factory=list)
    components: list[OptionRow] = Field(default_factory=list)
    references: list[str] = Field(default_factory=list)  # Y numbers that were shown
    no_reference: str = ""
    rules: list[Row] = Field(default_factory=list)
    data: list[Row] = Field(default_factory=list)
    pictures: list[Row] = Field(default_factory=list)
    ways: list[WayRow] = Field(default_factory=list)
    way_notes: list[WayNote] = Field(default_factory=list)


class ZoneRow(W):
    name: str
    top: int = Field(ge=0, le=100)
    bottom: int = Field(ge=0, le=100)
    behaves: Literal["fixed", "scrolls", "floats"]
    above: str = ""


class PartRow(W):
    zone: str  # the name of its zone
    what: str
    place: str = ""
    width: int = Field(default=0, ge=0, le=100)
    height: int = Field(default=0, ge=0, le=100)
    shape: str = ""
    content: str = ""
    text_style: str = ""
    colour: str = ""
    tap: str = ""
    states: str = ""


class ColourRow(W):
    role: str
    colour: str


class LayoutRow(W):
    name: str
    idea: str
    fits_when: str = ""
    trade_off: str = ""
    zones: list[ZoneRow] = Field(default_factory=list)
    parts: list[PartRow] = Field(default_factory=list)
    after: list[str] = Field(default_factory=list)
    colours: list[ColourRow] = Field(default_factory=list)
    letters: str = ""
    density: str = ""
    states: list[str] = Field(default_factory=list)
    borrows: list[str] = Field(default_factory=list)  # Y and K numbers that were shown


class FinalScreenOut(ScreenOut):
    layouts: list[LayoutRow] = Field(default_factory=list)


ShortPart = Literal[
    "in_short", "first_question", "step", "content", "button", "state", "limit", "goes_wrong", "advice"
]  # fmt: skip


class ShortRow(Row):
    """One line of a short sheet. ``name`` is the part, the button or the state; ``more`` is what follows or the way out."""

    sheet: str  # the number of the sheet it belongs to
    part: ShortPart
    name: str = ""
    more: str = ""


class ShortGuessRow(GuessRow):
    sheet: str


class ShortOpenRow(OpenRow):
    sheet: str


class ShortOut(W):
    rows: list[ShortRow] = Field(default_factory=list)
    guesses: list[ShortGuessRow] = Field(default_factory=list)
    open_points: list[ShortOpenRow] = Field(default_factory=list)


class EntryRow(Row):
    """``text`` is one entry, word for word as a person would read it on the screen: real for "entry", made by us from the
    rules of the package for "sample"."""

    thing: str  # the number of the thing
    language: str  # a code that was shown
    part: Literal["entry", "sample", "longest", "hard_case", "word"]


class FigureRow(Row):
    """``text`` says what the figure counts."""

    thing: str
    low: str
    high: str = ""
    unit: str = ""


class ContentOut(W):
    rows: list[EntryRow] = Field(default_factory=list)
    figures: list[FigureRow] = Field(default_factory=list)


class HintHead(W):
    part: str  # the special part of the app, in a few words
    about: list[str] = Field(default_factory=list)  # package numbers that were shown
    runs_in: Literal["expo_go", "development_build", "not_sure"]
    runs_note: str = ""


class HintRow(Row):
    part: str  # as in the heads
    kind: Literal["offer", "problem"]


class HintsOut(W):
    hints: list[HintHead] = Field(default_factory=list)
    rows: list[HintRow] = Field(default_factory=list)


class AnswerRow(Row):
    number: str  # the number of the look-up


class LookUpOut(W):
    rows: list[AnswerRow] = Field(default_factory=list)
