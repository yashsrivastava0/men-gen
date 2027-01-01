"""What spec.book.look is given and what it answers."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.look_ideas.schema import Nearness
from mde_spec_agent.lanes.book.maker import BookIn, BookOut

ColourRole = Literal["ground", "card", "text", "main", "second", "button", "dark_ground"]
TextRole = Literal["display", "title", "heading", "body", "label", "small", "number"]
PartKey = Literal[
    "main_button",
    "second_button",
    "row",
    "card",
    "picture",
    "field",
    "choice",
    "bar",
    "message",
    "empty_state",
    "number",
]
# what the parts are called until the family of components has names for them
PART_NAMES: dict[str, str] = {
    "main_button": "MainButton",
    "second_button": "SecondButton",
    "row": "ItemRow",
    "card": "GroupCard",
    "picture": "ItemPicture",
    "field": "TextField",
    "choice": "ChoiceRow",
    "bar": "PlacesBar",
    "message": "MessageLine",
    "empty_state": "EmptyState",
    "number": "BigNumber",
}


class LookIn(BookIn):
    number: int = 1
    relation: Nearness = "inside"
    exact: bool = False  # the colours of the person's palette as they are
    tone: Literal["", "light", "dark"] = ""  # only when a rule of the person asks for it
    smallest: int = 0  # the smallest letters somebody asked for
    named: list[str] = Field(default_factory=list)  # roles whose colour the person named
    character: str = ""
    chosen: str = ""  # the lines about the look as the person knows them
    idea: str = ""
    advice: str = ""  # what the judge said when it kept the idea: also its small faults
    screens: str = ""  # the most important screen with what stands on it, and the others by name
    places: str = ""  # what the row at the foot leads to, for each person
    others: str = ""  # the ideas of the other looks of this app
    palette: str = ""  # the colours that go with the person's choice
    languages: str = ""
    letters: str = ""  # the typefaces to choose from
    stay_away: str = ""  # looks given out before that are near
    before: str = ""  # this look as it was written the first time
    questions: str = ""  # why it came back


class ColourRow(BookOut):
    set: Literal["first", "other"] = Field(description="first = the look; other = the second set to choose from")  # fmt: skip
    role: ColourRole = Field(description="button: the fill of the buttons, only when it is not main. dark_ground: the ground at night, for a look that is light by day")  # fmt: skip
    hex: str = Field(description="#RRGGBB as seen by day")
    used_for: str = Field(description="where it is used in this look and where never, in a few words")  # fmt: skip


class OwnColourRow(BookOut):
    name: str = Field(
        description="a word that says what it is for, for example the family it belongs to"
    )
    hex: str = Field(description="#RRGGBB as seen by day")
    used_for: str


class FontRow(BookOut):
    pair: Literal["first", "second"]
    role: TextRole
    family: str = Field(description="a name from the list exactly as it stands there, or: system")
    points: int
    weight: int
    line_height: float = Field(description="as a factor of the size, 1.0 to 1.8")
    note: str = Field(description="only what one must know to use it, for example numbers of one width; else empty")  # fmt: skip


class PairRow(BookOut):
    pair: Literal["first", "second"]
    name: str
    why: str = Field(description="what these letters bring to the idea, in one sentence")


class MotionRow(BookOut):
    what: str
    why: str
    how_fast: str = Field(description="like: 220 ms, spring — or 180 ms, linear; 40 to 600 ms")
    without_motion: str = Field(description="what happens instead when motion is switched off")


class PartRow(BookOut):
    part: PartKey
    looks: str = Field(description="its form in this look: ground, edge, letters, height in points, what stands where. A part this look has no use for: 'not used', and what does its job")  # fmt: skip
    states: str = Field(description="of touched, chosen, cannot be used now, waiting, missing only those this part can have: how one sees each; empty for a part that is not used")  # fmt: skip


class SpoilerRow(BookOut):
    would_spoil: str = Field(description="what somebody could easily do here that ruins exactly this look")  # fmt: skip
    better: str


class LookOut(BookOut):
    idea: str = Field(description="the idea in one sentence, sharpened; everything below follows from it")  # fmt: skip
    name: str
    first_sight: str = Field(
        description="the most important screen in this look, from top to bottom with its real content and the height of each "
        "piece in points; together they fit on a phone of 360 x 800 points or it says what scrolls"
    )
    colours: list[ColourRow] = Field(
        description="for each set: ground, text, main, second, and card when it is not white; code computes all other roles"
    )
    own_colours: list[OwnColourRow] = Field(
        default_factory=list,
        description="colours the idea cannot do without and no role holds, at most eight; mostly empty",
    )
    shares: str = Field(description="how much of a screen each colour takes, in percent")
    other_name: str = Field(description="the name of the other set of colours")
    pairs: list[PairRow] = Field(description="two pairs, the first is the one you recommend")
    fonts: list[FontRow] = Field(description="all seven roles for each pair")
    shapes: str
    corner_points: int = Field(description="the usual corner radius, 0 to 32")
    spacing: str = Field(description="distances between lines, groups and sections, in points, all different")  # fmt: skip
    spacing_points: int = Field(description="the usual distance from the edge of the screen, 12 to 32")  # fmt: skip
    depth: str = Field(description="how one sees what lies above what")
    icons: str
    pictures: str = Field(description="which pictures, how they are cut, and what stands there without one")  # fmt: skip
    touch_feedback: str
    sound: str = Field(description="which sound and when, or that there is none and why")
    motion: list[MotionRow] = Field(
        description="three: when something is done, when something comes in, the one moment only this look has"
    )
    parts: list[PartRow] = Field(description="one for each part")
    spoilers: list[SpoilerRow] = Field(description="exactly three")
