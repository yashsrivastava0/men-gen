"""What spec.book.screen_layouts is given and what it answers: flat tables, joined by ``screen`` and ``layout`` (A, B, C).
Code builds the layouts (``screen_layout_build.py``)."""

from __future__ import annotations

from typing import Annotated

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_core.book.screens import DrawnAs

Letter = Annotated[str, Field(description="A, B or C")]
Percent = Annotated[int, Field(description="0 to 100, of the height of the first view")]


class ScreenLayoutsIn(BookIn):
    order: str = ""  # which screens, main or ordinary, how many layouts each
    most: int = 0  # for code only: characters of text the whole answer may have
    screens: list[str] = []  # for code only
    counts: list[int] = []  # layouts per screen, in the order of ``screens``
    pieces: list[
        str
    ] = []  # everything that needs a place: one block per screen, "SCR-003.total | part | ..."
    moments: str = ""  # what can happen there, and what is said
    content: str = ""  # real content: examples of values
    forms: str = ""  # what the package suggests about the form
    character: str = ""
    looks: str = ""
    patterns: str = ""
    components: str = ""
    roles: str = ""
    touch: int = 48  # the least height of what is touched, in points
    research: str = ""  # layouts of other apps for such screens
    standing: str = ""  # second writing: the layouts as they stand
    questions: str = ""  # second writing: what is wrong with which layout
    asked: list[str] = []


class ScreenRow(BookOut):
    screen: str
    came_for: str = Field(description="what the person came for, and what the eye must find first")


class LayoutRow(BookOut):
    screen: str
    layout: Letter
    name: str
    idea: str = Field(description="one sentence; everything in the layout follows from it")
    recommended: bool = Field(description="true for one layout of each screen")
    takes_from: list[str] = Field(description="research numbers whose thought it uses: Y07; else empty")  # fmt: skip
    not_taken: str = Field(description="what was left out of them, and why; empty without research")
    leads: str = Field(description="what the eye meets first")
    grouping: str = Field(description="how the content is grouped")
    action_place: str = Field(description="where the main action stands")
    open_or_folded: str = Field(description="what is open at once, what opens on a touch")
    bar: str = Field(description="the bar at the head and the main places: there or not, what is in them")  # fmt: skip
    thumb: str = Field(description="what one thumb reaches")
    opens: str = Field(description="how the screen comes and goes")
    small_phone: str
    large_text: str
    good_when: str
    weak_when: str = Field(description="and which other layout is better then")
    remembered_for: str
    only_a_phone: str = Field(description="what only a phone app can do here; empty if the character does not pull that way")  # fmt: skip


class ZoneRow(BookOut):
    """From top to bottom; the first begins at 0, each begins where the last ended, the last ends at 100. What lies
    below the first view and comes with scrolling is a zone from 100 to 100."""

    screen: str
    layout: Letter
    name: str
    from_percent: Percent
    to_percent: Percent
    stays: bool = Field(description="true: it stays while the rest scrolls")


class PlaceRow(BookOut):
    """One thing in a zone, from top to bottom."""

    screen: str
    layout: Letter
    zone: str = Field(description="name of the zone")
    piece: str = Field(description="number of the part, input or button: SCR-003.total; empty for something that only looks")  # fmt: skip
    component: str = Field(description="a name of the component list; empty for plain words")
    place: str = Field(description="left; right-aligned at the edge; two columns; in the sentence")
    width_percent: int = Field(description="0 to 100 of the screen's width")
    height_points: int = Field(
        description="height of the whole piece as drawn, all its lines together, in points; of something one types into or touches the whole field, not its letters; 0 only for what is not touched"
    )
    text_role: str
    colour_role: str = Field(description="of the letters; of a button or a card its area")
    content: str = Field(
        description="the real words and values that stand there; empty for a picture: what it shows goes into place"
    )
    touch: str = Field(default="", description="what happens under the finger")
    drawn_as: DrawnAs = Field(default="", description="what it is to the eye, for the drawing: rows = entries of a list, sentence = part of a running sentence, tag = a small label")  # fmt: skip
    only_when: str = Field(default="", description="when it stands there at all, and instead of what; empty = always")  # fmt: skip


class MotionRow(BookOut):
    screen: str
    layout: Letter
    what: str
    why: str
    without_motion: str = Field(description="what stands there when motion is switched off")


class MomentRow(BookOut):
    screen: str
    layout: Letter
    moment: str = Field(description="loading, empty, very full, failed, not possible now, dark, a mode, a case of this screen")  # fmt: skip
    looks: str


class SameRow(BookOut):
    screen: str
    text: str = Field(description="what is the same in all layouts of the screen, with the numbers of the pieces")  # fmt: skip
    instead_of: str = Field(default="", description="second writing: the first words of the line this one replaces; empty for a new line")  # fmt: skip


class TouchRow(BookOut):
    """A small extra, free to ignore."""

    screen: str
    idea: str
    without: str = Field(description="what stands there when it is switched off or not possible")
    needs: str = Field(description="what it needs of the phone; or: nothing special")


class ComponentRow(BookOut):
    """A component the list does not have."""

    screen: str
    placeholder: str = Field(description="NEW-1, NEW-2 ...; write it wherever the component belongs")  # fmt: skip
    needs: str = Field(description="what it shows and does")
    why: str = Field(description="why none of the list fits")


class ClosedRow(BookOut):
    question: str = Field(description="Q1, Q2 ...")
    how: str


class ScreenLayoutsOut(BookOut):
    screens: list[ScreenRow] = []
    layouts: list[LayoutRow] = []
    zones: list[ZoneRow] = []
    places: list[PlaceRow] = []
    motions: list[MotionRow] = []
    moments: list[MomentRow] = []
    same_in_all: list[SameRow] = []
    touches: list[TouchRow] = []
    needs_names: list[ComponentRow] = []
    closed: list[ClosedRow] = Field(default=[], description="only when questions were given")
