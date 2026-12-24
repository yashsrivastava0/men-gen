"""Wire models of ``cmp.propose_look`` (flat, every field required, so a strict schema can be made of them).

The text fields are free strings on purpose: a wrong layout name or colour is repaired or replaced by code
(``engine/look_cards``), it does not throw the whole answer away."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict


class Wire(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LookInput(Wire):
    language: str
    wanted: Literal["all", "colours"]
    project: str  # the idea in a few lines, the person's own words
    features: list[str]  # names of the features of the first version
    main_screen_idea: str
    said: list[str]  # what the person already said about the look
    shown: list[str]  # palettes already shown, so that new ones differ


class SketchItemOut(Wire):
    title: str
    line: str
    badge: str


class SketchOut(Wire):
    title: str
    items: list[SketchItemOut]
    main_action: str
    places: list[str]


class StyleOut(Wire):
    name: str
    line: str
    round: int  # 0 square, 1 normal, 2 very round
    density: str  # calm, balanced, full
    letters: str  # plain, friendly, classic, strong
    dark: bool


class PaletteOut(Wire):
    name: str
    line: str
    ground: str
    card: str
    text: str
    quiet_text: str
    main: str
    text_on_main: str
    second: str
    text_on_second: str


class LayoutOut(Wire):
    layout: str
    label: str
    line: str


class LookOutput(Wire):
    sketch: SketchOut
    styles: list[StyleOut]
    palettes: list[PaletteOut]
    layouts: list[LayoutOut]
    recommended_style: int  # 1 to 4, 0 = none
    style_reason: str
    recommended_palette: int
    palette_reason: str
    recommended_layout: int
    layout_reason: str


__all__ = [
    "LayoutOut",
    "LookInput",
    "LookOutput",
    "PaletteOut",
    "SketchItemOut",
    "SketchOut",
    "StyleOut",
]
