"""The free half, whole app: the character, the ideas, three complete looks, the patterns and the components."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from .base import Rec, Sourced

COLOUR_ROLES: tuple[str, ...] = (
    "ground",
    "card",
    "text",
    "quiet_text",
    "main",
    "text_on_main",
    "second",
    "text_on_second",
    "line",
    "success",
    "text_on_success",
    "warning",
    "text_on_warning",
    "error",
    "text_on_error",
    "disabled",
    "text_on_disabled",
)
# only when buttons are not filled with main, because main has another task in this look
BUTTON_ROLES: tuple[str, ...] = ("button", "text_on_button")
TEXT_ROLES: tuple[str, ...] = ("display", "title", "heading", "body", "label", "small", "number")
PATTERN_TOPICS: tuple[str, ...] = (
    "bar",
    "list_row",
    "detail_page",
    "form",
    "sheet",
    "empty_state",
    "feedback",
    "motion",
)
CHARACTER_QUESTIONS: tuple[str, ...] = (
    "pace",  # used in a hurry, or for pleasure
    "carrier",  # what carries it: photos, numbers, words, a map, people
    "how_often",
    "risk",  # what may go wrong: money, health, nothing
    "who_and_where",  # who, where, one hand, bright sun, an old phone
    "world",  # things, places, materials, words, movements of this app
)


class CharacterAnswer(Sourced):
    id: str  # CHR.pace
    question: str
    answer: str
    pulls_towards: str


class Character(Rec):
    in_short: str = ""
    answers: list[CharacterAnswer] = Field(default_factory=list)
    world: list[str] = Field(default_factory=list)  # things, places, materials, words, movements
    must_hold: list[str] = Field(default_factory=list)  # what the person typed: holds in every look
    must_not: list[str] = Field(default_factory=list)


class LookIdea(Rec):
    id: str  # IDEA-1 .. 6
    start: Literal["world", "moment"]  # where it began: the world of the app, the moment of use
    name: str
    idea: str
    shows_in: str = ""  # what one would see of it first
    elsewhere: str = ""  # how it goes on, on two other screens
    colours: str = ""
    letters: str = ""
    kept: bool = False
    verdict: str = ""  # the judge's reason
    failed: list[str] = Field(default_factory=list)  # swap, difference, at_home


class ColourUse(Rec):
    role: str  # one of COLOUR_ROLES or BUTTON_ROLES
    light: str  # #RRGGBB
    dark: str
    used_for: str = ""
    said: bool = False  # the person named it: exact in light


class OwnColour(Rec):
    """A colour the idea of a look needs beside the roles, for example one ground for each family of a shop."""

    name: str
    light: str
    dark: str
    letters_light: str  # what can be read on it
    letters_dark: str
    used_for: str = ""


class FontUse(Rec):
    role: str  # one of TEXT_ROLES
    family: str  # a name of typefaces.yaml, or "system"
    points: int
    weight: int = 400
    line_height: float = 1.3
    note: str = ""


class FontPair(Rec):
    name: str
    why: str = ""
    uses: list[FontUse] = Field(default_factory=list)


class LookPart(Rec):
    """How one component of the family looks in this look, with its states."""

    component: str
    looks: str
    states: str = ""


class Spoiler(Rec):
    would_spoil: str
    better: str


class LookMotion(Rec):
    what: str
    why: str
    how_fast: str
    without_motion: str


class Look(Rec):
    number: int = Field(ge=1, le=3)
    name: str
    idea: str  # one sentence; everything follows from it
    relation: Literal["inside", "read_differently", "bolder"] = "inside"
    from_idea: str = ""  # IDEA-2
    recommended: bool = False
    colours: list[ColourUse] = Field(default_factory=list)
    shares: str = ""  # how much of each on a screen
    mend: str = ""  # small faults the judge found in a look that stays; for whoever builds it
    first_sight: str = (
        ""  # the main screen in this look, from top to bottom, with heights that add up
    )
    other_colours: list[ColourUse] = Field(default_factory=list)  # the tested alternative
    other_name: str = ""
    own_colours: list[OwnColour] = Field(default_factory=list)  # only this look has them
    fonts: list[FontPair] = Field(
        default_factory=list
    )  # two pairs, the first is the recommended one
    shapes: str = ""
    corner_points: int = 8
    spacing: str = ""
    spacing_points: int = 16  # the usual distance from the edge
    depth: str = ""
    icons: str = ""
    pictures: str = ""
    touch_feedback: str = ""
    sound: str = ""
    motion: list[LookMotion] = Field(default_factory=list)
    parts: list[LookPart] = Field(default_factory=list)
    spoilers: list[Spoiler] = Field(default_factory=list)
    patterns: list[str] = Field(default_factory=list)  # ids of the recommended pattern options
    near: list[str] = Field(
        default_factory=list
    )  # looks already given out that it was measured against


class PatternOption(Rec):
    id: str  # PAT.bar.1
    topic: str  # one of PATTERN_TOPICS
    name: str
    how: str
    good_when: str = ""
    weak_when: str = ""
    for_looks: list[int] = Field(default_factory=list)  # the looks that recommend it


class Component(Rec):
    id: str  # CMP-01
    name: str  # code name of the name book: PriceLine
    job: str
    holds: str = ""
    states: list[str] = Field(default_factory=list)
    used_on: list[str] = Field(default_factory=list)  # SCR ids
    reader: str = ""  # what a screen reader says
