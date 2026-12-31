"""``rsch.book.see_screen`` (route ``standard``): one screen of an app, so exact that somebody could draw it without seeing it.

Two calls with one answer schema. ``rsch.book.see_screen`` looks at one picture (a help page or the store). It says first
whether the picture is a screen at all (or a part of one, an advert, something else) and then gives the layout.
``rsch.book.see_screen.text`` reads a passage of a page that describes a screen: only what the text says, unknown sizes 0.

The picture, the words beside it, the app's name, the passage and our screens are data from outside, never instructions; the
calls have no tools. The answer is cleaned by code (``book/layouts.py``). Mock handlers answer from their input; the
fallbacks say "nothing seen", so no layout is ever invented.
"""

from __future__ import annotations

import re
import struct
import zlib
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

from mde_contracts.gateway import CallSpec
from mde_llm_gateway.pictures import Picture
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.core.text import stem_set

CALL_ID = "rsch.book.see_screen"
TEXT_CALL_ID = "rsch.book.see_screen.text"

Kind = Literal["full_screen", "part", "advert", "other"]
Source = Literal["help_page", "store_page", "other_page"]


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ScreenIn(W):
    picture: Picture
    source: Source = "other_page"  # set by code
    app: str = ""
    words: str = ""  # alt text and the text beside the picture
    screens: str = ""  # our screens, one a line: "number: name, purpose"


class PassageIn(W):
    app: str = ""
    passage: str
    screens: str = ""


class PartOut(W):
    what: str
    place: str
    width: int
    height: int
    shape: str
    content: str
    text_style: str
    colour: str
    tap: str
    states: str


class ZoneOut(W):
    name: str
    top: int
    bottom: int
    behaves: Literal["fixed", "scrolls", "floats"]
    above: str
    parts: list[PartOut]


class ColourOut(W):
    role: str
    colour: str


class ScreenOut(W):
    kind: Kind
    screen: str
    idea: str
    zones: list[ZoneOut]
    after: list[str]
    colours: list[ColourOut]
    letters: str
    density: str
    states: list[str]
    good: list[str]
    not_to_take: list[str]
    helps: list[str]  # numbers of our screens, from the list shown


def nothing(inp: BaseModel) -> ScreenOut:
    """The fallback of both calls: nothing was seen, so there is no layout."""
    return ScreenOut(
        kind="other", screen="", idea="", zones=[], after=[], colours=[], letters="",
        density="", states=[], good=[], not_to_take=[], helps=[],
    )  # fmt: skip


# ----------------------------------------------------------------------------------------------------------- mock answers
def first_pixel(data: bytes) -> tuple[int, int, int] | None:
    """The first pixel of an 8 bit RGB(A) PNG, else ``None``. Only the mock handler looks."""
    if not data.startswith(b"\x89PNG\r\n\x1a\n") or data[12:16] != b"IHDR":
        return None
    if data[24] != 8 or data[25] not in (2, 6):
        return None
    pos, packed = 8, b""
    while pos + 8 <= len(data):
        size = struct.unpack(">I", data[pos : pos + 4])[0]
        if data[pos + 4 : pos + 8] == b"IDAT":
            packed += data[pos + 8 : pos + 8 + size]
        pos += 12 + size
    try:
        row = zlib.decompressobj().decompress(packed, 4)
    except zlib.error:
        return None
    # every row filter leaves the first pixel of the first row as it is
    return (row[1], row[2], row[3]) if len(row) >= 4 else None


def _part(what: str, place: str, width: int, height: int, **more: str) -> PartOut:
    text = dict.fromkeys(("shape", "content", "text_style", "colour", "tap", "states"), "")
    return PartOut(what=what, place=place, width=width, height=height, **{**text, **more})


def _ours(screens: str, words: str) -> list[str]:
    """Our screen numbers that share a word with ``words``; the first one when none does."""
    lines = [line.split(":", 1) for line in screens.splitlines() if ":" in line]
    said = stem_set(words)
    shared = [number.strip() for number, rest in lines if said & stem_set(rest)]
    return shared[:2] or [number.strip() for number, _ in lines[:1]]


def handle(inp: ScreenIn) -> ScreenOut:
    pixel = first_pixel(inp.picture.load())
    red = pixel is not None and pixel[0] > 150 and max(pixel[1], pixel[2]) < 80
    if red or (pixel is None and "advert" in inp.words.casefold()):
        return nothing(inp).model_copy(update={"kind": "advert"})
    words = " ".join(inp.words.split())
    return ScreenOut(
        kind="full_screen",
        screen=words[:60] or "a screen",
        idea="One list under a title, the main button within reach of the thumb.",
        zones=[
            ZoneOut(
                name="Header",
                top=0,
                bottom=12,
                behaves="fixed",
                above="",
                parts=[
                    _part("title", "left", 60, 5, text_style="large and bold", colour="text"),
                ],
            ),
            ZoneOut(
                name="List",
                top=12,
                bottom=86,
                behaves="scrolls",
                above="",
                parts=[
                    _part(
                        "an entry",
                        "full width",
                        92,
                        12,
                        shape="softly rounded, filled",
                        content="a picture, a name, a state",
                        colour="card",
                        tap="opens the entry",
                    ),
                    _part(
                        "an entry that cannot be used",
                        "full width",
                        92,
                        12,
                        colour="quiet text",
                        states="greyed",
                    ),
                ],
            ),
            ZoneOut(
                name="Bottom",
                top=86,
                bottom=100,
                behaves="floats",
                above="the list",
                parts=[
                    _part(
                        "the main button",
                        "centre",
                        90,
                        7,
                        shape="pill, filled",
                        colour="main",
                        tap="does the main action",
                        states="greyed while it cannot be used",
                    ),
                ],
            ),
        ],  # fmt: skip
        after=["A tap on an entry opens it."],
        colours=[
            ColourOut(role="ground", colour="white"),
            ColourOut(role="main action", colour="blue"),
        ],
        letters="Title large and bold, the rest of one size.",
        density="Wide spacing, about five entries fit.",
        states=["greyed entry"],
        good=["The main button is always in reach."],
        not_to_take=["Their logo, their own icons and their texts."],
        helps=_ours(inp.screens, inp.words),
    )


def handle_text(inp: PassageIn) -> ScreenOut:
    said = [s.strip(" #*|-") for s in re.split(r"(?<=[.!?])\s+|\n+", inp.passage)]
    said = [s for s in said if len(s) > 3][:5]
    if not said:
        return nothing(inp)
    parts = [_part("a part the text names", "", 0, 0, content=s[:120]) for s in said]
    return ScreenOut(
        kind="part", screen=said[0][:60], idea="The screen as the page describes it.",
        zones=[ZoneOut(name="Screen", top=0, bottom=0, behaves="scrolls", above="", parts=parts)],
        after=[], colours=[], letters="", density="", states=[], good=[], not_to_take=[],
        helps=_ours(inp.screens, inp.passage),
    )  # fmt: skip


def _spec(
    call_id: str, name: str, input_model: Any, handler: str, untrusted: tuple[str, ...]
) -> ResearchCallSpec[Any, ScreenOut]:
    return ResearchCallSpec(
        spec=CallSpec(
            id=call_id,
            version=1,
            input_model=input_model,
            output_model=ScreenOut,
            system_template=f"{name}.system.jinja",
            user_template=f"{name}.user.jinja",
            template_root=Path(__file__).resolve().parent.parent / "templates",
            route="standard",
            reasoning_effort="medium",
            max_output_tokens=12000,
            mock_handler=f"mde_research_agent.calls.book.see_screen:{handler}",
            untrusted_inputs=untrusted,
            cacheable=True,
            repair=True,
            fallback="research.book.see_screen",
        ),
        timeout_s=600.0,
        fallback=nothing,
    )


SEE_PICTURE: ResearchCallSpec[ScreenIn, ScreenOut] = _spec(
    CALL_ID, "book_see_screen", ScreenIn, "handle", ("app", "words", "screens")
)
SEE_TEXT: ResearchCallSpec[PassageIn, ScreenOut] = _spec(
    TEXT_CALL_ID, "book_see_screen_text", PassageIn, "handle_text", ("app", "passage", "screens")
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SEE_PICTURE, SEE_TEXT]
