"""Wire models of ``cmp.propose_look`` (prompt 14, 3.3): styles, palettes and ways to build the main screen for THIS app,
all drawn on the user's own main screen. Flat lists; code checks the contrast (``engine/look_colours``)."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_compass.domain.cards import LookPartName
from mde_compass.domain.common import Strict


class LookInput(Strict):
    language: str = "en"
    project_card: str
    features: list[str] = Field(default_factory=list)  # "FTR/first: name", the first version
    niche: str = ""
    said_about_look: list[str] = Field(
        default_factory=list
    )  # the user's sentences about the look, verbatim
    parts: list[LookPartName] = Field(default_factory=list)  # which questions are still needed
    layouts: list[str] = Field(default_factory=list)  # "key: what it is", from catalog/look.yaml
    avoid: list[str] = Field(default_factory=list)  # palettes already shown: names and main colours
    options: int = 4
    issues: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)  # what the person wrote, verbatim
    answers: list[str] = Field(default_factory=list)  # "question -> answer" about how the app works


class SketchOut(Strict):
    title: str = ""
    items: list[str] = Field(default_factory=list)
    details: list[str] = Field(default_factory=list)
    action: str = ""
    places: list[str] = Field(default_factory=list)


class LookQuestion(Strict):
    part: LookPartName
    question: str
    why: str = ""


class StyleRow(Strict):
    name: str
    sentence: str = ""
    why_it_fits: str = ""
    round: Literal[0, 1, 2] = 1
    density: Literal["calm", "balanced", "full"] = "balanced"
    dark: bool = False
    recommended: bool = False


class PaletteRow(Strict):
    name: str
    sentence: str = ""
    ground: str = ""
    card: str = ""
    text: str = ""
    quiet_text: str = ""
    main: str = ""
    text_on_main: str = ""
    second: str = ""
    text_on_second: str = ""
    recommended: bool = False
    why_it_fits: str = ""  # only for the recommended one


class MainScreenRow(Strict):
    name: str
    sentence: str = ""
    layout: str  # one of the given layout keys
    recommended: bool = False
    why_it_fits: str = ""  # only for the recommended one


class LookOutput(Strict):
    sketch: SketchOut = Field(default_factory=SketchOut)
    questions: list[LookQuestion] = Field(default_factory=list)
    styles: list[StyleRow] = Field(default_factory=list)
    palettes: list[PaletteRow] = Field(default_factory=list)
    main_screens: list[MainScreenRow] = Field(default_factory=list)
