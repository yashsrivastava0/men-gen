"""``rsch.book.look`` (route ``deep``): three to four complete directions for the look of the app, inside the user's frame."""

from __future__ import annotations

from typing import Any

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.sheet_answers import Row
from mde_research_agent.calls.book.writing import (
    TEMPLATES,
    FindIn,
    LayoutIn,
    W,
    blocks_of,
    rules_stamp,
)

CALL_ID = "rsch.book.look"
VERSION = 1


class FaceIn(W):
    kind: str  # sans, serif, display, handwriting, mono
    names: list[str]


class LookIn(W):
    app: str
    look: str  # the user's look, in words
    screens: str = ""  # what stands on our main screens
    palette: dict[str, str] = Field(default_factory=dict)  # role -> #RRGGBB
    colours_open: bool = False
    dark_refused: bool = False
    languages: list[str] = Field(default_factory=list)
    typefaces: list[FaceIn] = Field(default_factory=list)  # only these may be named
    cast: list[str] = Field(default_factory=list)
    finds: list[FindIn] = Field(default_factory=list)
    layouts: list[LayoutIn] = Field(default_factory=list)
    before: str = ""  # the first answer, when it had problems
    problems: list[str] = Field(default_factory=list)
    rules: str = Field(default_factory=rules_stamp)
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build_text(self) -> LookIn:
        ys = [f"{y.id} {y.app}, {y.screen} ({y.mark})\n{y.body}" for y in self.layouts]
        self.text = [
            *blocks_of("OUR APP", self.app.splitlines()),
            *blocks_of("THE LOOK THE USER CHOSE", self.look.splitlines()),
            *blocks_of("WHAT OUR MAIN SCREENS SHOW", self.screens.splitlines()),
            *blocks_of("THE APPS WE LOOKED AT", self.cast),
            *blocks_of("FINDS ABOUT LOOKS", [f.text() for f in self.finds]),
            *blocks_of("LAYOUT REFERENCES", ys),
            *blocks_of("YOUR FIRST ANSWER", self.before.splitlines()),
            *blocks_of("PROBLEMS code found in it", self.problems),
        ]
        return self


class PaletteOut(W):
    ground: str
    card: str
    text: str
    quiet_text: str
    main: str
    text_on_main: str
    second: str
    text_on_second: str
    line: str
    good: str
    warning: str


class FaceOut(W):
    family: str
    use: str
    why: str = ""


class DirectionOut(W):
    name: str
    idea: str
    fits: str
    light: PaletteOut
    dark: PaletteOut | None
    typefaces: list[FaceOut]
    shapes: str
    density: str
    pictures: str
    icons: str
    components: list[str]
    motion: list[str]
    moment: str
    borrows: list[str] = Field(default_factory=list)  # Y and K numbers that were shown
    keep_away: list[str] = Field(default_factory=list)


class LookOut(W):
    frame: str
    all_do: list[Row] = Field(default_factory=list)
    nobody_does: list[Row] = Field(default_factory=list)
    directions: list[DirectionOut] = Field(default_factory=list)


def from_finds(inp: LookIn) -> LookOut:
    """What was found about looks. A direction is a judgement: without a model there is none."""
    rows = [Row(text=f.fact, mark="found", finds=[f.id]) for f in inp.finds if f.kind == "design"]
    return LookOut(frame="", all_do=rows[:8])


_LIGHT = {
    "ground": "#FFFFFF",
    "card": "#F6F6F4",
    "text": "#1A1C1E",
    "quiet_text": "#54585C",
    "main": "#1E4E79",
    "text_on_main": "#FFFFFF",
    "second": "#E4E8EC",
    "text_on_second": "#1A1C1E",
    "line": "#D5D9DD",
    "good": "#1B6B3A",
    "warning": "#9C2F14",
}
_DARK = {
    "ground": "#121416",
    "card": "#1E2124",
    "text": "#F2F4F5",
    "quiet_text": "#B4BABF",
    "main": "#9CC4E8",
    "text_on_main": "#101214",
    "second": "#2C3136",
    "text_on_second": "#F2F4F5",
    "line": "#3A4046",
    "good": "#7FD19B",
    "warning": "#F2A08A",
}
_MOCK = (
    ("Board", "Every entry has a fixed place, and an empty place shows.", "square corners", "two columns"),
    ("Strip", "Every name is a strip that one can put somewhere else.", "strips with straight ends", "tight rows"),
    ("Page", "One entry at a time fills the whole width.", "softly rounded", "airy, one entry"),
)  # fmt: skip


def mock_look(inp: LookIn) -> LookOut:
    out = from_finds(inp)
    out.frame = "The style and the colours of the package."
    names = [n for kind in inp.typefaces for n in kind.names]
    for i, (name, idea, shapes, density) in enumerate(_MOCK):
        faces = [FaceOut(family=n, use=u) for n, u in zip(names[i : i + 2], ("headlines", "text"), strict=False)]  # fmt: skip
        out.directions.append(
            DirectionOut(
                name=name,
                idea=idea,
                fits="Keeps the colours and the style of the package.",
                light=PaletteOut.model_validate({**_LIGHT, **inp.palette}),
                dark=None if inp.dark_refused else PaletteOut.model_validate(_DARK),
                typefaces=faces,
                shapes=shapes,
                density=density,
                pictures="from the front, on a calm ground",
                icons="line, 2 points",
                components=[f"The entry as a {name.casefold()}"],
                motion=[f"The {name.casefold()} moves to its new place when something changed."],
                moment=f"The first time the {name.casefold()} moves by itself.",
                borrows=[y.id for y in inp.layouts][i : i + 1],
            )
        )
    return out


SPEC: ResearchCallSpec[LookIn, LookOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=VERSION,
        input_model=LookIn,
        output_model=LookOut,
        system_template="book_look.system.jinja",
        user_template="book_look.user.jinja",
        template_root=TEMPLATES,
        route="deep",
        reasoning_effort="medium",
        max_output_tokens=12000,
        mock_handler="mde_research_agent.calls.book.look:mock_look",
        untrusted_inputs=("text",),
        cacheable=True,
        repair=True,
        fallback="research.book.look_from_finds",
    ),
    timeout_s=600.0,
    fallback=from_finds,
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
