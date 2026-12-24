"""The look: what all do, what nobody does, three or four complete directions.

A direction is flat here: its words, its two palettes and its typefaces are lists of their own that carry its letter. Code puts
them together, works out every contrast and takes licence and scripts of a typeface from its own table (``book/look.py``).
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.wire import MARK, RESTS, FindRow, R
from mde_research_agent.domain.book import Mark

COLOUR = "As #RRGGBB."
LETTER = "The letter of the direction: a, b, c or d."


class FaceRow(R):
    family: str
    scripts: list[str]


class LayoutLook(R):
    """What a layout reference says about the look."""

    id: str
    app: str
    text: str


class LookIn(R):
    about: str
    frame: str  # the user's style, colours, what to avoid
    fixed: dict[str, str] = Field(default_factory=dict)  # colour roles the user decided
    dark: bool = True  # may there be a dark look?
    most: int = 4
    least: int = 3
    scripts: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)  # what the look has to carry
    finds: list[FindRow] = Field(default_factory=list)
    apps: list[str] = Field(default_factory=list)  # the look lines of the app profiles
    layouts: list[LayoutLook] = Field(default_factory=list)
    faces: list[FaceRow] = Field(default_factory=list)
    text: str = ""

    @model_validator(mode="after")
    def _build_text(self) -> LookIn:
        out = ["OUR APP", self.about, "", "THE FRAME THE USER CHOSE", self.frame or "(none)"]
        if self.fixed:
            out += [
                "",
                "COLOURS THAT ARE FIXED: use these codes for these roles in every light palette",
            ]
            out += [f"{role}: {code}" for role, code in self.fixed.items()]
        out += ["", f"SCRIPTS THE LETTERS MUST HAVE: {', '.join(self.scripts)}"]
        out += ["", "SCREENS THE LOOK HAS TO CARRY", *self.screens]
        out += ["", "FINDS ABOUT LOOKS", *(line for f in self.finds for line in f.lines())]
        out += ["", "THE LOOK OF THE APPS", *self.apps]
        out += [
            "",
            "FROM THE LAYOUT REFERENCES",
            *(f"{y.id} | {y.app} | {y.text}" for y in self.layouts),
        ]
        out += [
            "",
            "TYPEFACES YOU MAY CHOOSE FROM (free, checked)",
            "; ".join(f.family for f in self.faces),
        ]
        self.text = "\n".join(out)
        return self


class LookLine(R):
    part: Literal["all_do", "nobody_does"]
    rests_on: list[str] = Field(default_factory=list, description=RESTS)
    mark: Mark = Field(description=MARK)
    text: str = Field(description="One thing, said exactly.")


class DirectionRec(R):
    direction: str = Field(description=LETTER)
    name: str = Field(description="One or two words.")
    text: str = Field(description="The idea in one sentence: what this app feels like, and why.")
    rests_on: list[str] = Field(
        default_factory=list, description="What it learns from: K.., Y.., X.. or our own numbers."
    )
    shapes: str = Field(description="Corners, lines, shadows, with sizes.")
    density: str = Field(description="How much stands on one screen, space between things.")
    pictures: str = Field(
        description="Which pictures, how cut, on what ground, what replaces a missing one."
    )
    icons: str = Field(description="Line or filled, thickness, where a word stands beside them.")
    components: str = Field(
        description="How rows, cards, buttons, fields, labels and the bar look."
    )
    motion: str = Field(
        description="What moves, how long, and what happens when motion is switched off."
    )
    moment: str = Field(description="The one thing a person will remember.")
    keeps: str = Field(description="How it keeps to the style and colours the user chose.")


class PaletteRec(R):
    direction: str = Field(description=LETTER)
    theme: Literal["light", "dark"]
    ground: str = Field(description=COLOUR)
    card: str = Field(description=COLOUR)
    text: str = Field(description=COLOUR)
    quiet_text: str = Field(description=COLOUR)
    main: str = Field(description="The colour of the main button. " + COLOUR)
    text_on_main: str = Field(description=COLOUR)
    second: str = Field(description=COLOUR)
    text_on_second: str = Field(description=COLOUR)
    line: str = Field(description=COLOUR)
    good: str = Field(description="For words like “sent”, on a card. " + COLOUR)
    warning: str = Field(description="For words like “not sent”, on a card. " + COLOUR)


class FaceRec(R):
    direction: str = Field(description=LETTER)
    family: str = Field(description="Exactly as in the list.")
    use: str = Field(
        description="What it is for, with sizes and weights: headlines, text, figures."
    )


class LookOut(R):
    lines: list[LookLine] = Field(default_factory=list)
    directions: list[DirectionRec] = Field(default_factory=list)
    palettes: list[PaletteRec] = Field(default_factory=list)
    typefaces: list[FaceRec] = Field(default_factory=list)


def nothing(inp: LookIn) -> LookOut:
    return LookOut()


CALM = PaletteRec(
    direction="",
    theme="light",
    ground="#F7F7F5",
    card="#FFFFFF",
    text="#1E2329",
    quiet_text="#5B646E",
    main="#2B5C8A",
    text_on_main="#FFFFFF",
    second="#DDE6EE",
    text_on_second="#1E2329",
    line="#D5D9DD",
    good="#2C6B3F",
    warning="#9A3412",
)
NIGHT = CALM.model_copy(
    update={
        "theme": "dark",
        "ground": "#14181D",
        "card": "#1E242B",
        "text": "#F1F3F5",
        "quiet_text": "#A9B2BC",
        "main": "#8FBCE6",
        "text_on_main": "#10151A",
        "second": "#2C3640",
        "text_on_second": "#F1F3F5",
        "line": "#38424D",
        "good": "#8FD3A4",
        "warning": "#F2B08A",
    }
)
SHAPES = (
    ("a", "Quiet", "flat, light corners of 6, thin lines, no shadow", "balanced"),
    ("b", "Bold", "square corners, thick lines, large headlines", "airy"),
    ("c", "Soft", "round corners of 16, soft shadow, no lines", "close"),
)


def handle(inp: LookIn) -> LookOut:
    """Offline: three calm directions inside the frame, and one line on what several apps share."""
    out = LookOut()
    rests = [f.id for f in inp.finds][:2] or [y.id for y in inp.layouts][:2]
    for find in inp.finds[:1]:
        out.lines.append(LookLine(part="all_do", rests_on=[find.id], mark="found", text=find.fact))
    first = inp.screens[0].partition(":")[0] if inp.screens else "the app"
    for n, (letter, name, shapes, density) in enumerate(SHAPES):
        out.directions.append(
            DirectionRec(
                direction=letter,
                name=name,
                text=f"{name} letters and shapes carry {first}.",
                rests_on=rests or ["LOOK"],
                shapes=shapes,
                density=density,
                pictures="Real photos on a plain ground.",
                icons="Line icons beside a word.",
                components="Rows with a label at the right edge; one filled button on each screen.",
                motion="A row fades in, 150 ms; without motion it is simply there.",
                moment="The first thing on the screen answers the first question.",
                keeps=inp.frame.splitlines()[0] if inp.frame else "",
            )
        )
        out.palettes.append(CALM.model_copy(update={"direction": letter, **inp.fixed}))
        if inp.dark:
            out.palettes.append(NIGHT.model_copy(update={"direction": letter}))
        if inp.faces:
            face = inp.faces[n % len(inp.faces)]
            out.typefaces.append(FaceRec(direction=letter, family=face.family, use="Everything"))
    return out


SPEC: ResearchCallSpec[LookIn, LookOut] = ResearchCallSpec(
    spec=CallSpec(
        id="rsch.book.look",
        version=1,
        input_model=LookIn,
        output_model=LookOut,
        system_template="look.system.jinja",
        user_template="look.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="deep",
        reasoning_effort="medium",
        max_output_tokens=14_000,
        mock_handler="mde_research_agent.calls.book.look:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.look",
    ),
    timeout_s=240.0,
    fallback=nothing,
)
SPECS = [SPEC]
