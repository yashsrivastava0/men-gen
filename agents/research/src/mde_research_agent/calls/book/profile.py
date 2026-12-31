"""``rsch.book.profile`` (route ``standard``): one app of the cast taken apart as a whole, from its finds, its store facts and
its reviews. The model names the numbers of the reviews that say a thing; code counts them."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, model_validator

from mde_contracts.gateway import CallSpec
from mde_research_agent.calls.base import ResearchCallSpec
from mde_research_agent.calls.book.sheet_answers import Row
from mde_research_agent.calls.book.writing import (
    TEMPLATES,
    FindIn,
    W,
    blocks_of,
    rules_stamp,
)

CALL_ID = "rsch.book.profile"
VERSION = 1
SECTIONS = ("menu", "screens", "main_path", "states", "look", "words", "limits")
Section = Literal["menu", "screens", "main_path", "states", "look", "words", "limits"]


class ReviewIn(W):
    number: int
    stars: int
    when: str = ""
    text: str


class ProfileIn(W):
    our_app: str
    app: str  # "X01 Name"
    facts: list[str] = Field(default_factory=list)  # kind, why it was chosen, platforms, rating
    finds: list[FindIn] = Field(default_factory=list)
    reviews: list[ReviewIn] = Field(default_factory=list)
    rules: str = Field(default_factory=rules_stamp)
    text: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _build_text(self) -> ProfileIn:
        reviews = [f"{r.number} | {r.stars} stars | {r.when} | {r.text}" for r in self.reviews]
        self.text = [
            *blocks_of("OUR APP", self.our_app.splitlines()),
            *blocks_of("THE APP TO TAKE APART", [self.app, *self.facts]),
            *blocks_of("FINDS", [f.text() for f in self.finds]),
            *blocks_of("REVIEWS: number | stars | day | words", reviews),
        ]
        return self


class SectionRow(Row):
    section: Section


class VoiceRow(W):
    side: Literal["praise", "hate"]
    text: str
    reviews: list[int] = Field(default_factory=list)  # numbers of the reviews that say it
    finds: list[str] = Field(default_factory=list)


class FeatureRow(W):
    name: str
    finds: list[str] = Field(default_factory=list)


class ProfileOut(W):
    in_short: Row
    rows: list[SectionRow] = Field(default_factory=list)
    voices: list[VoiceRow] = Field(default_factory=list)
    features: list[FeatureRow] = Field(default_factory=list)
    not_seen: list[str] = Field(default_factory=list)


_SECTION: dict[str, Section] = {
    "how": "main_path",
    "design": "look",
    "words": "words",
    "rule": "limits",
    "figure": "limits",
    "state": "states",
}


def from_finds(inp: ProfileIn) -> ProfileOut:
    """Only the finds, each in its place; no feature list, because naming a feature is a judgement."""
    rows, voices = [], []
    for f in inp.finds:
        if f.kind in ("praise", "wrong"):
            side: Literal["praise", "hate"] = "praise" if f.kind == "praise" else "hate"
            voices.append(VoiceRow(side=side, text=f.fact, finds=[f.id]))
        elif section := _SECTION.get(f.kind):
            rows.append(SectionRow(section=section, text=f.fact, mark="found", finds=[f.id]))
    return ProfileOut(in_short=Row(text="", mark="usual"), rows=rows, voices=voices)


def mock_profile(inp: ProfileIn) -> ProfileOut:
    out = from_finds(inp)
    if inp.finds:
        first = inp.finds[0]
        out.in_short = Row(text=f"In one sentence: {first.fact}", mark="found", finds=[first.id])
    good = [r.number for r in inp.reviews if r.stars >= 4]
    bad = [r.number for r in inp.reviews if r.stars <= 2]
    texts = {r.number: r.text for r in inp.reviews}
    if good:
        out.voices.append(VoiceRow(side="praise", text=texts[good[0]], reviews=good))
    if bad:
        out.voices.append(VoiceRow(side="hate", text=texts[bad[0]], reviews=bad))
    how = [f for f in inp.finds if f.kind in ("how", "rule")]
    out.features = [
        FeatureRow(name=" ".join(f.fact.split()[:6]).rstrip(".,;"), finds=[f.id]) for f in how
    ]
    return out


SPEC: ResearchCallSpec[ProfileIn, ProfileOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=VERSION,
        input_model=ProfileIn,
        output_model=ProfileOut,
        system_template="book_profile.system.jinja",
        user_template="book_profile.user.jinja",
        template_root=TEMPLATES,
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=12000,
        mock_handler="mde_research_agent.calls.book.profile:mock_profile",
        untrusted_inputs=("text",),
        cacheable=True,
        repair=True,
        fallback="research.book.profile_from_finds",
    ),
    timeout_s=600.0,
    fallback=from_finds,
)
SPECS: list[ResearchCallSpec[Any, Any]] = [SPEC]
