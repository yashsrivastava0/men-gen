"""One picture of a screen (or, without a picture, the words about one) turned into an exact layout.

Two calls, both on the standard route. ``see`` looks at ONE picture and says what it shows; ``describe`` reads finds about one
screen of one app and places only what the words place. Both treat page text as data. Neither fallback makes anything up:
without a model there is no layout from them.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_llm_gateway.pictures import Picture
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.core.text import stem_set
from mde_research_agent.domain.book import LayoutBody, Part, Touch, Zone

SEE_ID = "rsch.book.see_screen"
WORDS_ID = "rsch.book.describe_screen"
TEMPLATES = Path(__file__).parent / "templates"


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Ours(W):
    """A screen or feature of the app we build: its number and its name."""

    number: str
    name: str


class SeeIn(W):
    picture: Picture
    text: str  # what stands around the picture on its page: somebody else's words
    ours: list[Ours]


class SeeOut(LayoutBody):
    shows: Literal["screen", "part", "advert", "other"] = Field(
        description="screen = a whole screen of an app; part = a part of one; advert = made to sell, "
        "not a screen as a person sees it; other = anything else."
    )
    screen: str = Field(default="", description="Which screen of that app it is, in a few words.")
    helps: list[str] = Field(
        default_factory=list,
        description="Numbers of OUR screens and features this is a good example for, only from the list.",
    )


class WordsIn(W):
    ours: Ours
    text: str  # "K001: fact | quote" lines about one screen of one app


class WordsOut(LayoutBody):
    screen: str = Field(default="", description="Which screen of that app the text is about.")
    finds: list[str] = Field(
        default_factory=list, description="The numbers (K..) of the lines that were used."
    )


def no_sight(inp: SeeIn) -> SeeOut:
    return SeeOut(shows="other", in_short="", zones=[])


def no_words(inp: WordsIn) -> WordsOut:
    return WordsOut(in_short="", zones=[])


# ------------------------------------------------------------------------------------------------ mock handlers


def _alt(text: str) -> str:
    for line in text.splitlines():
        if line.startswith("Words for the picture:"):
            return line.partition(":")[2].strip()
    return ""


def _zone(name: str, top: int, bottom: int, *holds: tuple[str, str, str]) -> Zone:
    parts = [Part(what=w, place=p, content=c) for w, p, c in holds]
    return Zone(name=name, from_pct=top, to_pct=bottom, holds=parts)


def see_handle(inp: SeeIn) -> SeeOut:
    """Deterministic: the shape of the picture says what it is; the words for it say which screen."""
    p, alt = inp.picture, _alt(inp.text)
    if p.width > p.height:
        return SeeOut(shows="advert", screen=alt, in_short="", zones=[])
    wanted = stem_set(inp.text)
    scored = sorted(inp.ours, key=lambda o: -len(stem_set(o.name) & wanted))
    helps = [o.number for o in scored[:2] if stem_set(o.name) & wanted]
    helps = helps or [o.number for o in scored[:1]]
    named = alt or "a screen"
    return SeeOut(
        shows="screen" if p.height >= p.width * 3 // 2 else "part",
        screen=named[:80],
        helps=helps,
        in_short=f"A head line, a long middle part and one action at the bottom ({named}).",
        zones=[
            _zone("Head", 0, 14, ("head line", "top left", named[:60])),
            _zone("Middle", 14, 86, ("rows", "over the whole width, one under the other", "")),
            _zone("Action", 86, 100, ("wide button", "bottom, full width", "")),
        ],
        fixed="The head line and the button.",
        scrolls="The middle part, up and down.",
        touches=[Touch(on="the wide button", follows="the next step")],
        letters="The head line large and bold, the rows smaller.",
        density="Roomy.",
        not_to_take=["Their logo, their own icons and their texts."],
    )


_PLACES = (("top", "Top", 0, 20), ("bottom", "Bottom", 80, 100))


def words_handle(inp: WordsIn) -> WordsOut:
    """Deterministic: only lines that name a place become a zone, at that place."""
    zones: dict[str, list[tuple[str, str, str]]] = {}
    used: list[str] = []
    for line in inp.text.splitlines():
        number, _, rest = line.partition(": ")
        fact = rest.partition(" | ")[0].strip()
        low = fact.casefold()
        name = next((n for word, n, _, _ in _PLACES if word in low), "")
        if not name and any(word in low for word in ("left", "right", "below", "above", "list")):
            name = "Middle"
        if name and fact:
            zones.setdefault(name, []).append((fact[:120], name.casefold(), ""))
            used.append(number.strip())
    spans = {"Top": (0, 20), "Middle": (20, 80), "Bottom": (80, 100)}
    return WordsOut(
        screen=inp.ours.name,
        finds=used,
        in_short="Only what the words place is placed." if zones else "",
        zones=[_zone(n, *spans[n], *zones[n]) for n in spans if n in zones],
    )


SEE: ResearchCallSpec[SeeIn, SeeOut] = ResearchCallSpec(
    spec=CallSpec(
        id=SEE_ID,
        version=1,
        input_model=SeeIn,
        output_model=SeeOut,
        system_template="see_screen.system.jinja",
        user_template="see_screen.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=8000,
        mock_handler="mde_research_agent.calls.book.see_screen:see_handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.see_screen",
    ),
    timeout_s=120.0,
    fallback=no_sight,
)

DESCRIBE: ResearchCallSpec[WordsIn, WordsOut] = ResearchCallSpec(
    spec=CallSpec(
        id=WORDS_ID,
        version=1,
        input_model=WordsIn,
        output_model=WordsOut,
        system_template="see_screen.words.system.jinja",
        user_template="see_screen.words.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="low",
        max_output_tokens=6000,
        mock_handler="mde_research_agent.calls.book.see_screen:words_handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book.describe_screen",
    ),
    timeout_s=90.0,
    fallback=no_words,
)

SPECS: tuple[ResearchCallSpec[SeeIn, SeeOut] | ResearchCallSpec[WordsIn, WordsOut], ...] = (
    SEE,
    DESCRIBE,
)
